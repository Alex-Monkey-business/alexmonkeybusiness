"""The painted front page's portrait (`/lab/maleri`): Alex's drawing, which
comes with its own transparency, cropped square round the head and with the
sweater fading out at the bottom so the figure has no lower edge on the
sheet's ink.

  python3 tools/make-portrait-cut.py tools/portrait/alex-tegning-kilde.webp public/assets/about/alex-tegning.webp
"""
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255
alpha = a[..., 3]
H, W = alpha.shape
ys, xs = np.where(alpha > 0.5)
cx = (xs.min() + xs.max()) // 2
top = max(0, ys.min() - 12)
side = H - top
x0 = max(0, cx - side // 2)
o = a[top:top + side, x0:x0 + side].copy()
yy = np.linspace(0, 1, side)[:, None]
o[..., 3] *= 1 - np.clip((yy - 0.8) / 0.2, 0, 1) ** 1.2
Image.fromarray((o * 255).astype(np.uint8), 'RGBA').save(out, quality=92, method=6)
print(o.shape)
