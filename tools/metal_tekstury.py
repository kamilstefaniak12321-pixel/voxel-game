"""Tekstury metalu meteorytowego (1.51.0, docs/metal.md).

Rysowane tutaj (16 x 16):
  - bloomery_side, bloomery_top, bloomery_bottom - dymarka: komin z gliny
    z otworem u dołu i wylotem na górze,
  - bloomery_side_lit, bloomery_top_lit - to samo, gdy płonie (żar),
  - meteoric_iron - kęs metalu (ikona),
  - axe_meteoric, pickaxe_meteoric, shovel_meteoric, knife_meteoric -
    ikony narzędzi: sylwetka kamiennego narzędzia gry, głowica w barwie
    metalu z wzorem jak na przeciętym meteorycie.

Kafelki trafiają do arkusza w wolne miejsca atlasu
(tools/niskie_tekstury.py).

Uruchomienie: python3 tools/metal_tekstury.py [podglad.png]
"""
import json
import random
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from niskie_tekstury import install  # noqa: E402
from atlasy import ROOT, MANIFEST  # noqa: E402

CLAY = [(150, 112, 84), (164, 124, 94), (176, 136, 104), (138, 102, 76), (124, 90, 66)]
SOOT = [(40, 34, 32), (56, 46, 42), (74, 60, 52)]
HOLE = (16, 12, 12)
EMBER = [(255, 226, 120), (255, 170, 60), (236, 104, 34), (170, 54, 22)]
METAL = [(58, 62, 72), (78, 84, 96), (104, 112, 126), (136, 146, 160), (176, 186, 198)]


def region(name):
    data = json.loads(MANIFEST.read_text(encoding='utf-8'))
    r = data['regions'][name]
    with Image.open(ROOT / 'assets/textures' / data['sheets'][r['sheet']]['file']) as sheet:
        return sheet.convert('RGBA').crop((r['x'], r['y'], r['x'] + 16, r['y'] + 16))


def clay_wall(seed):
    rng = random.Random(seed)
    image = Image.new('RGBA', (16, 16))
    for y in range(16):
        # Wałki gliny: poziome pasy co 4 piksele, na łączeniu ciemniej.
        band = 4 if y % 4 == 3 else rng.choice([0, 1, 1, 2])
        for x in range(16):
            tone = band if band == 4 else max(0, min(3, band + rng.choice([-1, 0, 0, 0, 1])))
            image.putpixel((x, y), CLAY[tone] + (255,))
    return image


def bloomery_side(lit):
    rng = random.Random(5101)
    image = clay_wall(5100)
    # Okopcenie u góry (i mocniejsze, gdy płonie).
    for x in range(16):
        for y in range(3 if lit else 2):
            if rng.random() < (0.8 if y == 0 else 0.45):
                image.putpixel((x, y), SOOT[min(2, y + rng.choice([0, 1]))] + (255,))
    # Otwór u dołu: łuk 6 x 5.
    for y in range(10, 16):
        for x in range(5, 11):
            if y == 10 and x in (5, 10):
                continue
            edge = x in (5, 10) or y == 10 or (y == 11 and x in (6, 9))
            if not lit:
                image.putpixel((x, y), (SOOT[0] if edge else HOLE) + (255,))
            else:
                depth = (15 - y) + abs(x - 7.5) * 0.9
                tone = 0 if depth < 1.6 else 1 if depth < 3 else 2 if depth < 4.4 else 3
                image.putpixel((x, y), EMBER[min(3, tone + (1 if rng.random() < 0.2 else 0))] + (255,))
    if lit:
        # Poświata na glinie wokół otworu.
        for (x, y) in [(4, 13), (4, 14), (4, 15), (11, 13), (11, 14), (11, 15), (6, 9), (7, 9), (8, 9), (9, 9)]:
            r, g, b, a = image.getpixel((x, y))
            image.putpixel((x, y), (min(255, r + 50), min(255, g + 14), b, 255))
    else:
        for x in range(4, 12):
            if rng.random() < 0.5:
                image.putpixel((x, 9), SOOT[2] + (255,))
    return image


def bloomery_top(lit):
    rng = random.Random(5102)
    image = clay_wall(5103)
    for y in range(16):
        for x in range(16):
            d = max(abs(x - 7.5), abs(y - 7.5))
            if d < 3:
                tone = EMBER[min(3, int(d + rng.random()))] if lit else HOLE
                image.putpixel((x, y), tone + (255,))
            elif d < 4.5:
                image.putpixel((x, y), SOOT[rng.choice([0, 1, 1])] + (255,))
            elif d < 5.5 and rng.random() < 0.5:
                image.putpixel((x, y), SOOT[2] + (255,))
    return image


def metal_tile():
    """Przekrój meteorytu żelaznego: skośne pasma w dwóch kierunkach."""
    rng = random.Random(5104)
    image = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            tone = 2
            if (x + y) % 5 == 0:
                tone = 4
            elif (x - y) % 7 == 0:
                tone = 3
            elif (x + 2 * y) % 6 == 0:
                tone = 1
            if rng.random() < 0.12:
                tone = max(0, tone - 1)
            image.putpixel((x, y), METAL[tone] + (255,))
    return image


def metal_tool(name, material):
    """Te same zasady co rendering/StoneToolTextures.js: szara głowica
    narzędzia bierze barwę materiału, drewniany trzonek zostaje."""
    source = region(name)
    result = source.copy()
    for y in range(16):
        for x in range(16):
            r, g, b, a = source.getpixel((x, y))
            if not a or r > g + 3 or g > b + 3 or max(r, g, b) - min(r, g, b) > 18:
                continue
            luminance = (r * .2126 + g * .7152 + b * .0722) / 255
            shade = .34 + luminance * 1.22
            m = material.getpixel(((x * 3 + y) % 16, (y * 3 + x) % 16))
            result.putpixel((x, y), tuple(min(255, round(c * shade)) for c in m[:3]) + (a,))
    return result


def ingot():
    rng = random.Random(5105)
    image = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    # Nieforemny kęs (gąbczasta łupka żelaza): bryła z jasną górą.
    rows = {5: (6, 10), 6: (4, 12), 7: (3, 13), 8: (2, 13), 9: (2, 14), 10: (2, 14), 11: (3, 13), 12: (4, 12), 13: (6, 10)}
    for y, (a, b) in rows.items():
        for x in range(a, b + 1):
            edge = x in (a, b) or y in (5, 13)
            tone = 0 if edge else 4 if y <= 7 and (x + y) % 4 == 0 else 3 if y <= 8 else 2 if y <= 10 else 1
            if not edge and rng.random() < 0.18:
                tone = max(1, tone - 1)
            image.putpixel((x, y), METAL[tone] + (255,))
    # Pory po żużlu i ciepły odblask.
    for (x, y) in [(6, 9), (10, 10), (8, 11), (11, 8)]:
        image.putpixel((x, y), (34, 34, 40, 255))
    for (x, y) in [(5, 7), (7, 6), (9, 6)]:
        image.putpixel((x, y), (214, 222, 232, 255))
    return image


def textures():
    material = metal_tile()
    images = {
        'bloomery_side': bloomery_side(False),
        'bloomery_side_lit': bloomery_side(True),
        'bloomery_top': bloomery_top(False),
        'bloomery_top_lit': bloomery_top(True),
        'bloomery_bottom': clay_wall(5106),
        'meteoric_iron': ingot(),
    }
    for tool in ('axe', 'pickaxe', 'shovel', 'knife'):
        images[f'{tool}_meteoric'] = metal_tool(tool, material)
    return images


def main():
    images = textures()
    install(images)
    if len(sys.argv) > 1:
        sheet = Image.new('RGBA', (16 * len(images) * 8, 16 * 8), (96, 130, 80, 255))
        for index, image in enumerate(images.values()):
            big = image.resize((128, 128), Image.NEAREST)
            sheet.paste(big, (index * 128, 0), big)
        sheet.save(sys.argv[1])
    print(f'Zapisano {len(images)} kafelków.')


if __name__ == '__main__':
    main()
