"""Paint the desk skier from the first skier: orange suit, charcoal skis.

Same brushwork, grain and light as the original; only the pigments change.
Run from web/:  python3 scripts/paint-rider.py   (needs pillow and numpy)
"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

SRC, OUT = 'public/assets/fri/skier.webp', 'public/assets/fri/rider.webp'
art = Image.open(SRC).convert('RGBA')
px = np.asarray(art).astype(float)
rgb, alpha = px[..., :3], px[..., 3]
light = rgb @ [.299, .587, .114]
hi, lo = rgb.max(-1), rgb.min(-1)
sat = (hi - lo) / np.maximum(hi, 1)
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]


def ramp(value, stops):
    at = [s[0] for s in stops]
    return np.stack([np.interp(value, at, [s[1][i] for s in stops]) for i in range(3)], -1)


def region(points, soft=2):
    m = Image.new('L', art.size, 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(soft))) / 255.


def smooth(x, a, z):
    t = np.clip((x - a) / (z - a), 0, 1)
    return t * t * (3 - 2 * t)


# Everything on the ski side of the top edge, in the 1536 x 1024 source.
skis = region([(0, 1024), (0, 850), (300, 832), (519, 722), (760, 598), (966, 476), (1005, 451),
               (1080, 402), (1172, 331), (1250, 180), (1536, 60), (1536, 1024)], 1.5)
trousers = region([(545, 722), (524, 695), (506, 660), (477, 632), (440, 580), (451, 537), (472, 469),
                   (482, 415), (531, 390), (570, 340), (667, 322), (722, 306), (803, 296), (829, 330),
                   (900, 318), (960, 350), (980, 441), (966, 478), (760, 600)], 2)

suit = [(0, (24, 8, 14)), (40, (92, 24, 8)), (95, (176, 52, 10)), (150, (232, 76, 16)),
        (195, (255, 112, 34)), (255, (255, 190, 120))]
steel = [(0, (16, 17, 26)), (90, (42, 45, 54)), (120, (66, 69, 76)), (150, (92, 94, 98)), (255, (190, 186, 176))]

out = rgb.copy()


def lay(colour, mask):
    global out
    out = out * (1 - mask[..., None]) + colour * mask[..., None]


warm = smooth(sat, .38, .62) * (r > b + 25) * smooth(r, 45, 80)
red = (g < r * .52)
lay(ramp(light * 1.02, suit), warm * ~red * (1 - skis))                    # the yellow shell
lay(ramp(light * 1.32, suit), warm * red * (1 - skis))                     # the wool hat
lay(ramp(light, steel), warm * skis)                                       # the bases
yoke = region([(480, 215), (560, 120), (650, 118), (760, 185), (850, 292), (980, 262), (1010, 300),
               (900, 350), (800, 330), (640, 300)], 3)
olive = smooth(g - b, 5, 12) * smooth(g + 14 - r, 0, 10)
green = np.maximum(smooth(g - np.maximum(r, b), 1, 12), yoke * np.maximum(smooth(g - r, 3, 9), olive)) * (1 - skis)
lay(ramp(np.clip(light * 1.15 + 38, 0, 255), suit), green)                 # the yoke
cloth = trousers * (1 - skis) * smooth(130 - light, 0, 25)
lay(ramp(np.clip((light - 14) * 1.55 + 8, 0, 255), suit), cloth)           # the trousers

Image.fromarray(np.dstack([np.clip(out, 0, 255), alpha]).astype('uint8'), 'RGBA').save(OUT, quality=88, method=6)
small = Image.open(OUT)
small.resize((384, 256), Image.LANCZOS).save('public/assets/fri/preview/rider.webp', quality=60, method=6)
