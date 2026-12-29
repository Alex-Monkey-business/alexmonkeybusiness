# Packs a sheet of pictures into the small film that src/scripts/film.ts lays out again.
# pip install numpy pillow, and ffmpeg with libvpx. Run from web/:
#   python3 scripts/pack-film.py dj-small 23
# A dancer is shown larger than she is and gets 23, in both sizes. The DJ gets 23 in
# the small one and 26 in the large, and dj-record 22 and 26. Pack again whenever a
# sheet changes, and count up the ?v= in afterski.ts.
import json, math, os, struct, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

name, quality = sys.argv[1], sys.argv[2]
folder = 'public/assets/fri/'
sheet = Image.open(f'{folder}{name}.webp').convert('RGBA')
W, H = sheet.size


def whole(x, y, w, h):
    """All the pixels a picture touches."""
    left, top = max(0, math.floor(x + 1e-6)), max(0, math.floor(y + 1e-6))
    return left, top, min(W, math.ceil(x + w - 1e-6)) - left, min(H, math.ceil(y + h - 1e-6)) - top


def layout():
    """For each picture in time: pieces of the sheet, and where they lie in the film."""
    if name.startswith('dj'):
        w, h, count, across = W / 12, 251 * W / 12 / 335, 72 if 'record' in name else 180, 12
    elif name.startswith('dancers'):
        w, h, count, across = W / 9, H / 6, 54, 9
    else:
        move = json.load(open('src/data/dance.json'))[name.split('-')[1]]
        k, z, start = W / move['width'], move['scale'] * W / move['width'], 0
        pictures = [[] for _ in range(max(map(len, move['cells'])))]
        # Side by side, each standing where she stands.
        for cells in move['cells']:
            left, top, wide = min(c[4] for c in cells) * z, min(c[5] for c in cells) * z, 0
            for picture, (x, y, w, h, dx, dy) in zip(pictures, cells):
                piece = whole(x * k, y * k, w * k, h * k)
                at = round(dx * z - left)
                picture.append((*piece, start + at, round(dy * z - top)))
                wide = max(wide, at + piece[2])
            start += wide + 8
        return pictures
    return [[(*whole(i % across * w, i // across * h, w, h), 0, 0)] for i in range(count)]


def blur(a, radius):
    return np.asarray(Image.fromarray(a.clip(0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(radius))).astype('f4')


def fill(picture):
    """His colours run on past his edge, so the film leaves no line there."""
    a = np.asarray(picture).astype('f4')
    solid = a[..., 3:] / 255
    out, left = a[..., :3] * (solid > .02), solid <= .02
    for radius in (3, 10, 40):
        near = blur(solid[..., 0] * 255, radius)[..., None] / 255
        colour = np.stack([blur((a[..., :3] * solid)[..., i], radius) for i in range(3)], -1)
        hit = left & (near > .03)
        out = np.where(hit, colour / np.maximum(near, .03), out)
        left = left & ~hit
    return np.where(left, 60, out).clip(0, 255).astype('u1')


pictures = layout()
w = -(-max(p[4] + p[2] for f in pictures for p in f) // 8) * 8
h = -(-max(p[5] + p[3] for f in pictures for p in f) // 8) * 8
raw = b''
for picture in pictures:
    one = Image.new('RGBA', (w, h))
    for x, y, a, b, left, top in picture:
        one.paste(sheet.crop((x, y, x + a, y + b)), (left, top))
    raw += np.vstack([fill(one), np.repeat(np.asarray(one)[..., 3:], 3, 2)]).tobytes()

film = subprocess.run([
    'ffmpeg', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h * 2}', '-r', '24', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-pix_fmt', 'yuv420p',
    '-c:v', 'libvpx-vp9', '-crf', quality, '-b:v', '0', '-deadline', 'good', '-cpu-used', '1',
    '-lag-in-frames', '25', '-auto-alt-ref', '1', '-g', '999', '-threads', '1', '-f', 'ivf', '-',
], input=raw, stdout=subprocess.PIPE, check=True).stdout
packets, at = [], 32
while at < len(film):
    size, = struct.unpack('<I', film[at:at + 4])
    packets.append(film[at + 12:at + 12 + size])
    at += 12 + size
assert len(packets) == len(pictures)
head = json.dumps({'width': W, 'height': H, 'across': w, 'down': h, 'sizes': [len(p) for p in packets], 'pieces': pictures}, separators=(',', ':')).encode()
with open(f'{folder}{name}.film', 'wb') as out:
    out.write(struct.pack('<I', len(head)) + head + b''.join(packets))
print(name, os.path.getsize(f'{folder}{name}.film') // 1024, 'KB, was', os.path.getsize(f'{folder}{name}.webp') // 1024)
