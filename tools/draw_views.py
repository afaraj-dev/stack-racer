"""Draws four views (top, side, front, back) of a model as one sheet for views_to_slices.py.

Rebuild the images (needs Pillow and NumPy):
  python3 tools/draw_views.py car views.png
  python3 tools/views_to_slices.py views.png car.png --order reading --top-nose down --dark-thresh 0 --colours 0 --slices 13
  python3 tools/draw_views.py cottage views.png
  python3 tools/views_to_slices.py views.png cottage.png --order reading --top-nose down --dark-thresh 0 --colours 0 --slices 30
"""
import sys
from PIL import Image


def view(w, h, colour):
    im = Image.new("RGBA", (w, h))
    for y in range(h):
        for x in range(w):
            if c := colour(x, y):
                im.putpixel((x, y), (*c, 255))
    return im


def car():
    L, W, H = 34, 16, 13
    RED, DEEP, CREAM = (225, 60, 55), (165, 38, 46), (250, 245, 235)
    GLASS, SHINE = (62, 84, 112), (135, 195, 225)
    TYRE, RIM, DARK = (38, 38, 48), (190, 195, 205), (50, 48, 60)
    LAMP, TAIL = (255, 240, 160), (255, 120, 50)

    def side(x, row):  # nose on the left
        z = H - 1 - row
        for wheel in (7, 26):
            d = ((x - wheel) ** 2 + (z - 3) ** 2) ** 0.5
            if d < 3.6:
                return RIM if d < 1.8 else TYRE
        if z >= 8:
            if x >= 30:  # rear wing on a post
                return DARK if z == 10 or (z < 10 and x in (31, 32)) else None
            if not z + 2 <= x <= 35 - z:
                return None
            if z == 12 or x in (18, 19):
                return RED
            return SHINE if x - z in (4, 5) else GLASS
        if z < 2 or (x == 0 and z not in (3, 4, 5)) or (x < 3 and z == 7) or (x == 33 and z == 2):
            return None
        if z == 2:
            return DARK
        if x < 3 and z in (5, 6):
            return LAMP
        if x > 31 and z in (5, 6):
            return TAIL
        if x in (13, 22) or z == 3:
            return DEEP
        return CREAM if z == 6 and x in (20, 21) else RED

    def top(x, row):  # nose at the bottom
        s, edge = L - 1 - row, min(x, W - 1 - x)
        if (s in (0, L - 1) and edge < 2) or (s == 1 and edge < 1):
            return None
        if s >= 30 and edge >= 2:
            return DARK
        if (10 <= s <= 13 or 24 <= s <= 27) and edge >= 3:
            return SHINE if s == 11 else GLASS
        if s < 3 and 1 <= edge <= 3:
            return LAMP
        if s in (5, 7) and edge == 3:
            return DARK  # bonnet vents
        return CREAM if edge in (5, 6) else RED

    def end(lights, front):
        def colour(x, row):
            z, edge = H - 1 - row, min(x, W - 1 - x)
            if z < 2:
                return TYRE if edge < 3 else None
            if z >= 8:
                if edge < (3 if z == 12 else 2):
                    return None
                if not front and z == 10:
                    return DARK
                return RED if z == 12 or edge == 2 else GLASS
            if z == 2:
                return RIM if not front and edge == 3 else DARK
            if z in (5, 6) and 1 <= edge <= 3:
                return lights
            if z in (3, 4) and edge >= 4:
                return DARK if front or edge < 6 else CREAM  # grille / number plate
            return CREAM if edge in (5, 6) else RED
        return colour

    return [view(W, L, top), view(L, H, side), view(W, H, end(LAMP, True)), view(W, H, end(TAIL, False))]


def cottage():
    L, W, H = 26, 30, 30
    WALL, WOOD, STONE = (240, 226, 196), (122, 82, 58), (145, 143, 150)
    TILE, TILE2, RIDGE = (190, 88, 64), (164, 72, 56), (214, 116, 84)
    GLASS, DOOR = (120, 185, 215), (96, 60, 46)

    def wall(z):
        return STONE if z < 2 else WOOD if z in (2, 11) else WALL

    def tile(z, along):  # staggered shingles
        return TILE2 if z % 3 == 0 or (along + z // 3 * 2) % 5 == 0 else TILE

    def side(x, row):  # door end on the left
        z = H - 1 - row
        if z > 25:
            return STONE if 16 <= x <= 19 else None  # chimney
        if z > 11:
            return RIDGE if z == 25 else tile(z, x)
        if not 1 <= x <= L - 2:
            return None
        if 5 <= z <= 9 and (5 <= x <= 9 or 16 <= x <= 20):
            return GLASS if 6 <= z <= 8 and x not in (5, 9) else WOOD
        return WOOD if x in (1, L - 2, 12) and z > 1 else wall(z)

    def top(x, row):
        s, edge = L - 1 - row, min(x, W - 1 - x)
        if 16 <= s <= 19 and edge >= 13:
            return DOOR if s in (17, 18) and edge == 14 else STONE
        return RIDGE if edge == 14 else tile(edge + 11, s)

    def end(front):
        def colour(x, row):
            z, edge = H - 1 - row, min(x, W - 1 - x)
            if z > 25:
                return STONE if edge >= 13 else None
            if z > 11:
                if edge < z - 11:
                    return None
                if edge < z - 9:
                    return TILE
                return GLASS if 14 <= z <= 17 and edge >= 13 else WALL
            if edge < 2:
                return None
            if front and edge >= 12 and z < 9:
                return DOOR
            if 5 <= z <= 9 and 5 <= edge <= 9:
                return GLASS if 6 <= z <= 8 and edge not in (5, 9) else WOOD
            return WOOD if edge == 2 and z > 1 else wall(z)
        return colour

    return [view(W, L, top), view(L, H, side), view(W, H, end(True)), view(W, H, end(False))]


views = {"car": car, "cottage": cottage}[sys.argv[1]]()
sheet = Image.new("RGBA", (sum(v.width + 12 for v in views) + 12, max(v.height for v in views) + 24))
x = 12
for v in views:
    sheet.paste(v, (x, 12))
    x += v.width + 12
sheet.save(sys.argv[2])
