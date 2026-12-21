# -*- coding: utf-8 -*-
"""
scripts/extract-followers.py

Extrae las hojas de sprites de Pokémon acompañantes (overworld SoulSilver/ChirlGold)
desde `Pokemon ChirlGold.nds` (`a/0/2/8`, Overlay 131 y `a/0/8/1` BTX0/TEX0)
hacia `public/followers/<id>.png` (normal) y `public/followers/shiny/<id>.png` (shiny),
generando también `src/data/followerMeta.json` con las dimensiones de frame de cada especie.

Cada PNG es una tira horizontal de 8 frames (4 direcciones × 2 pasos) con
transparencia real (índice de paleta 0) y compresión PNG optimizada.
"""

import json
import os
import struct
import sys
from pathlib import Path

import ndspy.narc
import ndspy.rom
from PIL import Image

DEFAULT_ROM_PATH = os.environ.get(
    "CHIRLGOLD_ROM_PATH",
    r"C:\Users\EM2025007512\source\repos\Chirl89\HeartGold-Generations\Pokemon ChirlGold.nds",
)
SPECIES_JSON_PATH = Path("src/data/species.json")
OUT_NORMAL_DIR = Path("public/followers")
OUT_SHINY_DIR = Path("public/followers/shiny")
META_OUT_PATH = Path("src/data/followerMeta.json")

# En Overlay 131 de HGSS/ChirlGold, la tabla secuencial de seguidores Pokémon
# (sprite_id, a081_fid, flags) comienza en 0x248A (Bulbasaur, f10[1] = 0 -> a/0/8/1[297])
# y termina en 0x4356 (Pecharunt, f10[1075] = 1313 -> a/0/8/1[1547]).
# Indexar directamente por posición (0x248A + f10[species] * 6) evita el salto
# de 56 sprite_ids de NPCs/Pokéathlon que existe a mitad de tabla.
OV131_FOLLOWER_TABLE_START = 0x248A
OV131_FOLLOWER_TABLE_END = 0x4356

# Compensación para formas regionales cuyo rawId usa el Dex Nacional anterior al salto NDS (+50)
REGIONAL_BASE_ID_OVERRIDES = {
    "503_hisui": 553,  # Samurott en ChirlGold es #553
}


def bgr555_to_rgba(val: int, transparent: bool = False) -> tuple[int, int, int, int]:
    if transparent:
        return (0, 0, 0, 0)
    r = ((val >> 0) & 0x1F) * 255 // 31
    g = ((val >> 5) & 0x1F) * 255 // 31
    b = ((val >> 10) & 0x1F) * 255 // 31
    return (r, g, b, 255)


def parse_nitro_dict(buf: bytes, base: int) -> list[tuple[str, bytes]]:
    num = buf[base + 1]
    ofs_entry = struct.unpack_from("<H", buf, base + 6)[0]
    entry_base = base + ofs_entry
    entry_size = struct.unpack_from("<H", buf, entry_base)[0]
    names_base = entry_base + 4 + num * entry_size
    out: list[tuple[str, bytes]] = []
    for i in range(num):
        raw_entry = buf[
            entry_base + 4 + i * entry_size : entry_base + 4 + (i + 1) * entry_size
        ]
        name = (
            buf[names_base + i * 16 : names_base + (i + 1) * 16]
            .split(b"\x00")[0]
            .decode("ascii", "replace")
        )
        out.append((name, raw_entry))
    return out


def decode_btx0_sheets(btx_bytes: bytes) -> tuple[Image.Image, Image.Image, int, int] | None:
    if len(btx_bytes) < 20 or btx_bytes[:4] != b"BTX0":
        return None
    tex_off = struct.unpack_from("<I", btx_bytes, 16)[0]
    if btx_bytes[tex_off : tex_off + 4] != b"TEX0":
        return None

    tex_info_off = tex_off + struct.unpack_from("<H", btx_bytes, tex_off + 0x0E)[0]
    tex_data_off = tex_off + struct.unpack_from("<I", btx_bytes, tex_off + 0x14)[0]
    pal_info_off = tex_off + struct.unpack_from("<H", btx_bytes, tex_off + 0x34)[0]
    pal_data_off = tex_off + struct.unpack_from("<I", btx_bytes, tex_off + 0x38)[0]

    texs = parse_nitro_dict(btx_bytes, tex_info_off)
    pals = parse_nitro_dict(btx_bytes, pal_info_off)
    if not texs or not pals:
        return None

    # Ordenar texturas de forma estable (tsure_poke.1, .10, .11, ..., .16)
    def tex_sort_key(item: tuple[str, bytes]) -> tuple[int, str]:
        name = item[0]
        if "." in name:
            suffix = name.rsplit(".", 1)[1]
            if suffix.isdigit():
                return (int(suffix), name)
        return (999, name)

    texs.sort(key=tex_sort_key)

    # Extraer paletas normal (0) y shiny (1, o normal si solo hubiera 1)
    pal_list: list[list[tuple[int, int, int, int]]] = []
    for _, raw in pals[:2]:
        poff = (struct.unpack_from("<H", raw, 0)[0] & 0x1FFF) * 8
        colors: list[tuple[int, int, int, int]] = []
        for ci in range(16):
            cval = struct.unpack_from("<H", btx_bytes, pal_data_off + poff + ci * 2)[0]
            colors.append(bgr555_to_rgba(cval, transparent=(ci == 0)))
        pal_list.append(colors)

    normal_pal = pal_list[0]
    shiny_pal = pal_list[1] if len(pal_list) > 1 else pal_list[0]

    # Decodificar cada frame (4bpp formato 3 o 8bpp formato 4)
    first_param = struct.unpack_from("<I", texs[0][1], 0)[0]
    frame_w = 8 << ((first_param >> 20) & 7)
    frame_h = 8 << ((first_param >> 23) & 7)
    frame_count = len(texs)

    sheet_normal = Image.new("RGBA", (frame_w * frame_count, frame_h), (0, 0, 0, 0))
    sheet_shiny = Image.new("RGBA", (frame_w * frame_count, frame_h), (0, 0, 0, 0))

    px_normal = sheet_normal.load()
    px_shiny = sheet_shiny.load()

    for idx, (_, raw) in enumerate(texs):
        param = struct.unpack_from("<I", raw, 0)[0]
        vram_off = (param & 0xFFFF) * 8
        w = 8 << ((param >> 20) & 7)
        h = 8 << ((param >> 23) & 7)
        fmt = (param >> 26) & 7
        base_x = idx * frame_w

        if fmt == 3:  # 16-color (4bpp)
            byte_off = tex_data_off + vram_off
            for y in range(min(h, frame_h)):
                row_start = byte_off + (y * w) // 2
                for x in range(min(w, frame_w)):
                    bval = btx_bytes[row_start + (x // 2)]
                    ci = (bval & 0x0F) if (x & 1) == 0 else ((bval >> 4) & 0x0F)
                    if ci != 0:
                        px_normal[base_x + x, y] = normal_pal[ci]
                        px_shiny[base_x + x, y] = shiny_pal[ci]
        elif fmt == 4:  # 256-color (8bpp)
            byte_off = tex_data_off + vram_off
            for y in range(min(h, frame_h)):
                row_start = byte_off + y * w
                for x in range(min(w, frame_w)):
                    ci = btx_bytes[row_start + x]
                    if ci != 0 and ci < len(normal_pal):
                        px_normal[base_x + x, y] = normal_pal[ci]
                        px_shiny[base_x + x, y] = shiny_pal[ci]

    return sheet_normal, sheet_shiny, frame_w, frame_h


def main() -> None:
    if not os.path.exists(DEFAULT_ROM_PATH):
        print(f"ERROR: No se encontró la ROM de ChirlGold en {DEFAULT_ROM_PATH}", file=sys.stderr)
        sys.exit(1)

    with open(SPECIES_JSON_PATH, "r", encoding="utf-8") as f:
        species_list = json.load(f)

    rom = ndspy.rom.NintendoDSRom.fromFile(DEFAULT_ROM_PATH)
    a028 = ndspy.narc.NARC(rom.getFileByName("a/0/2/8"))
    a081 = ndspy.narc.NARC(rom.getFileByName("a/0/8/1"))
    ovs = rom.loadArm9Overlays()
    d131 = ovs[131].data

    f10 = a028.files[10]
    f9 = a028.files[9]
    max_entries = len(f10) // 2

    follower_fids: list[int] = []
    for off in range(OV131_FOLLOWER_TABLE_START, OV131_FOLLOWER_TABLE_END, 6):
        _, fid, _ = struct.unpack_from("<HHH", d131, off)
        follower_fids.append(fid)

    OUT_NORMAL_DIR.mkdir(parents=True, exist_ok=True)
    OUT_SHINY_DIR.mkdir(parents=True, exist_ok=True)

    # Guardamos solo metadatos no estándar (ej. frameWidth != 32 o missing) para mantener el JSON diminuto
    large_ids: list[int] = []
    missing_ids: list[int] = []
    extracted = 0
    regional_own_sprite = 0
    regional_fallback_base = 0

    for sp in species_list:
        sid = int(sp["id"])
        raw_id = str(sp["rawId"])
        is_regional = bool(sp["isRegionalForm"])

        a081_fid: int | None = None

        if not is_regional:
            if sid < max_entries:
                val = struct.unpack_from("<H", f10, sid * 2)[0]
                if val < len(follower_fids):
                    a081_fid = follower_fids[val]
        else:
            base_num = REGIONAL_BASE_ID_OVERRIDES.get(raw_id, int(raw_id.split("_")[0]))
            if base_num < max_entries:
                val = struct.unpack_from("<H", f10, base_num * 2)[0]
                form_count = f9[base_num] if base_num < len(f9) else 0
                if form_count >= 1 and (val + 1) < len(follower_fids):
                    a081_fid = follower_fids[val + 1]
                    regional_own_sprite += 1
                elif val < len(follower_fids):
                    a081_fid = follower_fids[val]
                    regional_fallback_base += 1

        if a081_fid is None or a081_fid >= len(a081.files):
            missing_ids.append(sid)
            continue

        decoded = decode_btx0_sheets(a081.files[a081_fid])
        if decoded is None:
            missing_ids.append(sid)
            continue

        sheet_normal, sheet_shiny, frame_w, frame_h = decoded
        # Guardar como PNG optimizado (paleta adaptativa con transparencia o RGBA compacto)
        sheet_normal.save(OUT_NORMAL_DIR / f"{sid}.png", format="PNG", optimize=True)
        sheet_shiny.save(OUT_SHINY_DIR / f"{sid}.png", format="PNG", optimize=True)
        extracted += 1
        if frame_w != 32 or frame_h != 32:
            large_ids.append(sid)

    meta = {
        "defaultFrameSize": 32,
        "largeFrameSize": 64,
        "largeIds": sorted(large_ids),
        "missingIds": sorted(missing_ids),
    }
    META_OUT_PATH.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    total_bytes = sum(p.stat().st_size for p in OUT_NORMAL_DIR.rglob("*.png"))
    print(f"Extracted {extracted}/{len(species_list)} follower sprite pairs.")
    print(f"  - Regional with own form sprite: {regional_own_sprite}")
    print(f"  - Regional using base form sprite: {regional_fallback_base}")
    print(f"  - Large (64x64) sprites: {len(large_ids)}")
    print(f"  - Missing: {len(missing_ids)} {missing_ids[:10]}")
    print(f"  - Total PNG size on disk: {total_bytes / (1024 * 1024):.2f} MB")


if __name__ == "__main__":
    main()
