"""The painted front page's portrait (`/lab/maleri`): the cut-out photograph
laid in three flat tones the way the mountain is — the shade's ink, the lit
rock's ochre, and the paper itself for the light — with the light coming
from the right, so half the face stays in shade. Not a likeness to study:
a face half seen.

  python3 tools/make-portrait-paint.py public/assets/about/alex.png public/assets/about/alex-maleri.webp 1.0

The last number is how far the left side falls into shade (0 none, 1 all).
"""
import sys, numpy as np
from PIL import Image, ImageFilter
src, out, side = sys.argv[1], sys.argv[2], float(sys.argv[3])
im = Image.open(src).convert('RGBA').resize((1024,1024), Image.LANCZOS)
a = np.asarray(im).astype(np.float32)/255
L = (a[...,0]*0.3+a[...,1]*0.55+a[...,2]*0.15)
A = a[...,3]
# light from the right: the left side falls into shade
x = np.linspace(0,1,1024)[None,:]
ramp = np.clip((x-0.36)/0.34,0,1); ramp = ramp*ramp*(3-2*ramp)
L = L*(1-side + side*ramp)
L = np.asarray(Image.fromarray((L*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3.2))).astype(np.float32)/255
# brush wobble on the thresholds
rng = np.random.default_rng(7)
n = rng.random((40,40)).astype(np.float32)
n = np.asarray(Image.fromarray((n*255).astype(np.uint8)).resize((1024,1024), Image.BICUBIC)).astype(np.float32)/255-0.5
v = L + n*0.05
ink=np.array([22,19,43]); mid=np.array([196,138,74]); paper=np.array([241,232,216])
rgb = np.where((v<0.30)[...,None], ink, np.where((v<0.52)[...,None], mid, paper))
Ab = np.asarray(Image.fromarray((A*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)/255
alpha = np.clip((Ab-0.5)*8+0.5,0,1)
o = np.dstack([rgb, alpha*255]).astype(np.uint8)
Image.fromarray(o, 'RGBA').save(out, quality=92, method=6)
