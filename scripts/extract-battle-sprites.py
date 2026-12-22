# -*- coding: utf-8 -*-
"""
scripts/extract-battle-sprites.py

Extrae las hojas de sprites frontales de combate (160×80 PNG = 2 frames de 80×80,
normal y shiny) de las 1.052 especies activas de PKFary desde `Pokemon ChirlGold.nds`
(`a/0/0/4` pokegra, NCGR 4bpp con desencriptado LCG Gen 4 + NCLR) hacia:
  - `public/battle/<id>.png`
  - `public/battle/shiny/<id>.png`

Además extrae el sprite oficial pixel-art `24×24` de la Safari Ball desde `a/0/1/8`
(ítem #5 en `arm9` `0x10019C`) hacia `public/battle/safari_ball.png`.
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
OUT_NORMAL_DIR = Path("public/battle")
OUT_SHINY_DIR = Path("public/battle/shiny")
SAFARI_BALL_OUT = Path("public/battle/safari_ball.png")

ARM9_ITEM_ARCHIVE_TABLE_BASE = 0x10019C
SAFARI_BALL_ITEM_ID = 5

# Mapeo exacto de las 27 formas regionales (rawId en species.json -> slot de especie en a/0/0/4)
# Validado contra `HeartGold-Generations/forms_list.txt` y la ROM `Pokemon ChirlGold.nds`.
REGIONAL_POKEGRA_SLOTS: dict[str, int] = {
    "26_alola": 1128,   # Raichu de Alola
    "27_alola": 1129,   # Sandshrew de Alola
    "28_alola": 1130,   # Sandslash de Alola
    "37_alola": 1131,   # Vulpix de Alola
    "38_alola": 1132,   # Ninetales de Alola
    "58_hisui": 1326,   # Growlithe de Hisui
    "59_hisui": 1327,   # Arcanine de Hisui
    "74_alola": 1137,   # Geodude de Alola
    "75_alola": 1138,   # Graveler de Alola
    "76_alola": 1139,   # Golem de Alola
    "79_galar": 1159,   # Slowpoke de Galar
    "100_hisui": 1328,  # Voltorb de Hisui
    "101_hisui": 1329,  # Electrode de Hisui
    "103_alola": 1142,  # Exeggutor de Alola
    "105_alola": 1143,  # Marowak de Alola
    "110_galar": 1162,  # Weezing de Galar
    "157_hisui": 1330,  # Typhlosion de Hisui
    "211_hisui": 1331,  # Qwilfish de Hisui
    "503_hisui": 1333,  # Samurott de Hisui
    "549_hisui": 1334,  # Lilligant de Hisui
    "550_hisui": 1198,  # Basculin (Raya Blanca)
    "570_hisui": 1335,  # Zorua de Hisui
    "571_hisui": 1336,  # Zoroark de Hisui
    "628_hisui": 1337,  # Braviary de Hisui
    "705_hisui": 1338,  # Sliggoo de Hisui
    "706_hisui": 1339,  # Goodra de Hisui
    "724_hisui": 1341,  # Decidueye de Hisui
}


def decode_nclr(data: bytes) -> list[tuple[int, int, int, int]]:
    pos = data.find(b"TTLP")
    if pos < 0:
        raise ValueError("NCLR sin bloque TTLP")
    pal_off = struct.unpack_from("<I", data, pos + 20)[0]
    start = pos + 8 + pal_off
    colors: list[tuple[int, int, int, int]] = []
    for i in range(16):
        off = start + i * 2
        if i == 0:
            colors.append((0, 0, 0, 0))
        elif off + 2 > len(data):
            colors.append((0, 0, 0, 255))
        else:
            val = struct.unpack_from("<H", data, off)[0]
            r = ((val >> 0) & 0x1F) * 255 // 31
            g = ((val >> 5) & 0x1F) * 255 // 31
            b = ((val >> 10) & 0x1F) * 255 // 31
            colors.append((r, g, b, 255))
    return colors


def decode_pokegra_ncgr(
    data: bytes, palette: list[tuple[int, int, int, int]]
) -> Image.Image:
    """Decodifica un NCGR 4bpp lineal (160×80) encriptado con LCG Gen 4 en a/0/0/4."""
    pos = data.find(b"RAHC")
    if pos < 0:
        raise ValueError("NCGR sin bloque RAHC")
    tiles_y, tiles_x = struct.unpack_from("<HH", data, pos + 8)
    data_off = struct.unpack_from("<I", data, pos + 28)[0]
    w, h = tiles_x * 8, tiles_y * 8
    byte_len = (w * h) // 2
    word_count = byte_len // 2
    start = pos + 8 + data_off

    words = list(struct.unpack_from(f"<{word_count}H", data, start))
    seed = words[0]
    for i in range(word_count):
        words[i] ^= seed
        seed = (seed * 0x41C64E6D + 0x6073) & 0xFFFF

    decrypted = struct.pack(f"<{word_count}H", *words)

    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    idx = 0
    for y in range(h):
        for x in range(0, w, 2):
            byte = decrypted[idx]
            idx += 1
            px[x, y] = palette[byte & 0x0F]
            px[x + 1, y] = palette[(byte >> 4) & 0x0F]
    return img


def decode_item_ncgr(
    data: bytes, palette: list[tuple[int, int, int, int]]
) -> Image.Image:
    pos = data.find(b"RAHC")
    if pos < 0:
        raise ValueError("NCGR sin bloque RAHC")
    tiles_y, tiles_x = struct.unpack_from("<HH", data, pos + 8)
    data_off = struct.unpack_from("<I", data, pos + 28)[0]
    start = pos + 8 + data_off
    if tiles_y == 0xFFFF or tiles_x == 0xFFFF:
        tiles_y, tiles_x = 4, 4
    w, h = tiles_x * 8, tiles_y * 8
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    idx = start
    for ty in range(tiles_y):
        for tx in range(tiles_x):
            for py in range(8):
                for px_i in range(0, 8, 2):
                    byte = data[idx]
                    idx += 1
                    px[tx * 8 + px_i, ty * 8 + py] = palette[byte & 0x0F]
                    px[tx * 8 + px_i + 1, ty * 8 + py] = palette[(byte >> 4) & 0x0F]
    return img


def extract_safari_ball(rom: ndspy.rom.NintendoDSRom) -> None:
    items_narc = ndspy.narc.NARC(rom.getFileByName("a/0/1/8"))
    off = ARM9_ITEM_ARCHIVE_TABLE_BASE + (SAFARI_BALL_ITEM_ID - 1) * 8
    _, icon_idx, pal_idx, _ = struct.unpack_from("<HHHH", rom.arm9, off)
    pal = decode_nclr(items_narc.files[pal_idx])
    img = decode_item_ncgr(items_narc.files[icon_idx], pal).crop((0, 0, 24, 24))
    img.save(SAFARI_BALL_OUT, format="PNG", optimize=True)


def main() -> int:
    rom_path = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_ROM_PATH
    if not os.path.isfile(rom_path):
        print(f"ERROR: No se encontró la ROM en {rom_path}", file=sys.stderr)
        return 1

    species_list = json.loads(SPECIES_JSON_PATH.read_text(encoding="utf-8"))
    rom = ndspy.rom.NintendoDSRom.fromFile(rom_path)
    pokegra = ndspy.narc.NARC(rom.getFileByName("a/0/0/4"))

    OUT_NORMAL_DIR.mkdir(parents=True, exist_ok=True)
    OUT_SHINY_DIR.mkdir(parents=True, exist_ok=True)

    extract_safari_ball(rom)

    extracted = 0
    total_bytes = SAFARI_BALL_OUT.stat().st_size

    for sp in species_list:
        sp_id = int(sp["id"])
        raw_id = str(sp["rawId"])

        if raw_id in REGIONAL_POKEGRA_SLOTS:
            slot = REGIONAL_POKEGRA_SLOTS[raw_id]
        else:
            slot = sp_id

        base = slot * 6
        if base + 5 >= len(pokegra.files):
            raise RuntimeError(
                f"Slot fuera de rango para especie #{sp_id} ({sp['name']}): slot={slot}"
            )

        front_male = pokegra.files[base + 3]
        front_female = pokegra.files[base + 2]
        front_ncgr = (
            front_male
            if len(front_male) > 0 and b"RAHC" in front_male
            else front_female
        )
        if len(front_ncgr) == 0 or b"RAHC" not in front_ncgr:
            raise RuntimeError(
                f"Sin sprite frontal NCGR para #{sp_id} ({sp['name']}, slot={slot})"
            )

        pal_normal = decode_nclr(pokegra.files[base + 4])
        pal_shiny = decode_nclr(pokegra.files[base + 5])

        img_normal = decode_pokegra_ncgr(front_ncgr, pal_normal)
        img_shiny = decode_pokegra_ncgr(front_ncgr, pal_shiny)

        if img_normal.size != (160, 80) or img_shiny.size != (160, 80):
            raise RuntimeError(
                f"Dimensiones inesperadas para #{sp_id} ({sp['name']}): {img_normal.size}"
            )

        out_n = OUT_NORMAL_DIR / f"{sp_id}.png"
        out_s = OUT_SHINY_DIR / f"{sp_id}.png"
        img_normal.save(out_n, format="PNG", optimize=True)
        img_shiny.save(out_s, format="PNG", optimize=True)
        total_bytes += out_n.stat().st_size + out_s.stat().st_size
        extracted += 1

    print(
        f"OK: {extracted}/{len(species_list)} sprites de combate (normal+shiny) + Safari Ball extraídos "
        f"({total_bytes / (1024 * 1024):.2f} MB totales)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
