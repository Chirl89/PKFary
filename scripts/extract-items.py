# -*- coding: utf-8 -*-
"""
scripts/extract-items.py

Extrae los 24 iconos pixel-art (24×24 PNG con transparencia real) de los objetos
de la Tienda del Safari desde `Pokemon ChirlGold.nds` (`a/0/1/8`, NCGR + NCLR)
hacia `public/items/<id>.png`.

- Los 15 objetos clásicos (ID <= 536) resuelven `(icon, pal)` desde la tabla
  `sItemArchiveIDs` de `arm9` (`0x10019C`, 1-indexada).
- Los 9 objetos añadidos por HG-Engine (ID >= 537) siguen el orden secuencial
  exacto `icon = 807 + (item_id - 537) * 2`, `pal = icon + 1`.
"""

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
OUT_DIR = Path("public/items")

ARM9_ITEM_ARCHIVE_TABLE_BASE = 0x10019C
HG_ENGINE_NEW_ITEM_FIRST_ID = 537
HG_ENGINE_NEW_ITEM_FIRST_NCGR = 807

# Mapeo exacto BreedingZoneItemId -> Item ID en Pokemon ChirlGold.nds
ITEM_ROM_IDS: list[tuple[str, int]] = [
    # Evolutivos (19)
    ("piedra_fuego", 82),
    ("piedra_agua", 84),
    ("piedra_hoja", 85),
    ("piedra_trueno", 83),
    ("piedra_lunar", 81),
    ("piedra_solar", 80),
    ("piedra_dia", 107),
    ("piedra_noche", 108),
    ("piedra_hielo", 622),
    ("piedra_alba", 109),
    ("cordon_union", 647),
    ("roca_del_rey", 221),
    ("revestimiento_metalico", 233),
    ("mineral_negro", 626),
    ("manzana_acida", 654),
    ("manzana_dulce", 653),
    ("manzana_melosa", 793),
    ("armadura_auspiciosa", 658),
    ("armadura_maldita", 665),
    # Especiales (5)
    ("piedra_eterna", 229),
    ("huevo_suerte", 231),
    ("campana_alivio", 218),
    ("amuleto_oval", 743),
    ("lazo_destino", 280),
]


def decode_nclr(data: bytes) -> list[tuple[int, int, int, int]]:
    pos = data.find(b"TTLP")
    if pos < 0:
        raise ValueError("NCLR sin bloque TTLP")
    pal_off = struct.unpack_from("<I", data, pos + 20)[0]
    start = pos + 8 + pal_off
    colors: list[tuple[int, int, int, int]] = []
    for i in range(16):
        val = struct.unpack_from("<H", data, start + i * 2)[0]
        if i == 0:
            colors.append((0, 0, 0, 0))
        else:
            r = ((val >> 0) & 0x1F) * 255 // 31
            g = ((val >> 5) & 0x1F) * 255 // 31
            b = ((val >> 10) & 0x1F) * 255 // 31
            colors.append((r, g, b, 255))
    return colors


def decode_ncgr(data: bytes, palette: list[tuple[int, int, int, int]]) -> Image.Image:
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
    return img.crop((0, 0, 24, 24))


def resolve_icon_indices(arm9: bytes, item_id: int) -> tuple[int, int]:
    if item_id < HG_ENGINE_NEW_ITEM_FIRST_ID:
        _, icon_idx, pal_idx, _ = struct.unpack_from(
            "<HHHH", arm9, ARM9_ITEM_ARCHIVE_TABLE_BASE + (item_id - 1) * 8
        )
        return icon_idx, pal_idx
    icon_idx = HG_ENGINE_NEW_ITEM_FIRST_NCGR + (item_id - HG_ENGINE_NEW_ITEM_FIRST_ID) * 2
    return icon_idx, icon_idx + 1


def main() -> None:
    rom_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(DEFAULT_ROM_PATH)
    if not rom_path.exists():
        raise FileNotFoundError(f"No se encontró la ROM de ChirlGold: {rom_path}")

    rom = ndspy.rom.NintendoDSRom.fromFile(str(rom_path))
    narc = ndspy.narc.NARC(rom.getFileByName("a/0/1/8"))
    arm9 = rom.arm9

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    total_bytes = 0

    for slug, item_id in ITEM_ROM_IDS:
        icon_idx, pal_idx = resolve_icon_indices(arm9, item_id)
        ncgr_data = narc.files[icon_idx]
        nclr_data = narc.files[pal_idx]
        if ncgr_data[:4] != b"RGCN" or nclr_data[:4] != b"RLCN":
            raise ValueError(
                f"Índices inválidos para {slug} (id={item_id}): icon={icon_idx} ({ncgr_data[:4]}), pal={pal_idx} ({nclr_data[:4]})"
            )
        palette = decode_nclr(nclr_data)
        img = decode_ncgr(ncgr_data, palette)
        out_path = OUT_DIR / f"{slug}.png"
        img.save(out_path, optimize=True)
        size = out_path.stat().st_size
        total_bytes += size
        print(f"OK {slug:<24} | id={item_id:<3} | a/0/1/8[{icon_idx},{pal_idx}] | {size} B")

    print(
        f"\nListo: {len(ITEM_ROM_IDS)} sprites 24x24 pixel-art extraídos en {OUT_DIR} ({total_bytes / 1024:.1f} KB en total)."
    )


if __name__ == "__main__":
    main()
