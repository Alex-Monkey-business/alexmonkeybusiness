"""Finds how everything moves from each picture of the freerider to the next, for
src/scripts/drift.ts: python3 scripts/trace-drift.py [folder for a look at the result]

Writes public/assets/fri/freerider-ways.webp. Each pair has two fields side by side, there
and back, CELL pixels a side with STEP of the sheet's pixels to each. Red and green are how
far, across and down. Needs numpy, Pillow and opencv."""
import json, sys
import cv2
import numpy as np
from PIL import Image

STEP, CELL, REACH, ACROSS = 10, 60, 60, 8
film = json.load(open('src/data/freerider.json'))
sheet = np.asarray(Image.open('public/assets/fri/freerider.webp').convert('RGBA')).astype(np.float32)
hero, k = film['hero'], sheet.shape[1] / film['wide']
unit = hero[0][3] / hero[0][7]  # the sheet's pixels to one on the mountain
SIZE = STEP * CELL

def lay(cell, left, top):
    """The picture where it belongs, with straight alpha put to use."""
    _, x, y, w, h, X, Y, W, H = cell
    dx, dy = (X - left) * unit, (Y - top) * unit
    out = cv2.warpAffine(sheet[round(y * k):round((y + h) * k), round(x * k):round((x + w) * k)] * 1.0,
                         np.float32([[1 / k, 0, dx], [0, 1 / k, dy]]), (SIZE, SIZE), flags=cv2.INTER_AREA)
    a = out[..., 3:] / 255
    return np.concatenate([out[..., :3] * a, out[..., 3:]], -1)

def flow(a, b):
    grey = lambda p: np.clip((p[..., :3] + (1 - p[..., 3:] / 255) * [70, 150, 110]) @ [.3, .59, .11], 0, 255).astype(np.uint8)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(0); dis.setVariationalRefinementAlpha(12); dis.setVariationalRefinementIterations(10)
    return dis.calc(grey(a), grey(b), None)

def small(field):
    f = cv2.resize(cv2.GaussianBlur(field, (0, 0), STEP * .4), (CELL, CELL), interpolation=cv2.INTER_AREA)
    return np.clip(f, -REACH, REACH)

def pull(p, field, t):
    """The picture, with everything `t` of the way along `field`, as the shader does it."""
    f = cv2.resize(field, (SIZE, SIZE), interpolation=cv2.INTER_LINEAR)
    yy, xx = np.mgrid[:SIZE, :SIZE].astype(np.float32)
    x, y = xx, yy
    for _ in range(3):
        v = cv2.remap(f, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        x, y = xx - t * v[..., 0], yy - t * v[..., 1]
    return cv2.remap(p, x, y, cv2.INTER_LINEAR)

pairs = len(hero) - 1
out = np.full((-(-pairs // ACROSS) * CELL, ACROSS * 2 * CELL, 3), 128, np.uint8)
for i in range(pairs):
    a, b = hero[i], hero[i + 1]
    left, top = min(a[5], b[5]) - 2, min(a[6], b[6]) - 2
    A, B = lay(a, left, top), lay(b, left, top)
    fields = [small(flow(A, B)), small(flow(B, A))]
    for n, f in enumerate(fields):
        x, y = (i % ACROSS * 2 + n) * CELL, i // ACROSS * CELL
        out[y:y + CELL, x:x + CELL, :2] = np.round(f / REACH * 127 + 128)
    if len(sys.argv) > 1 and i % 7 == 3:
        mid = pull(A, fields[0], .5) * .5 + pull(B, fields[1], .5) * .5
        row = [p[..., :3] + (1 - p[..., 3:] / 255) * [70, 150, 110] for p in (A, mid, B)]
        Image.fromarray(np.clip(np.hstack(row), 0, 255).astype(np.uint8)).save(f'{sys.argv[1]}/{i:03}.png')
Image.fromarray(out).save('public/assets/fri/freerider-ways.webp', lossless=True, method=6)
print(out.shape, max(max(h[3], h[4]) for h in hero), unit)
