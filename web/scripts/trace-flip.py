"""Turn poses traced from film into the motion in src/scripts/backflip.ts.

The film changes speed, so its clock is useless. In the air a body keeps its
angular momentum: the spin only quickens as he folds and slows as he opens.
Time the poses by that, and run one smooth curve through flight and landing.

Run from web/:  python3 scripts/trace-flip.py   (needs numpy)
"""
import re
import numpy as np

# Degrees turned from standing, the way the flip goes. The bend runs from hip
# to neck, positive arching back. Head and arms are measured from the torso.
FILM = '''
 torso bend nod thigh shin ski cross near fore pole far fore pole
   76   16   6    88   40  45    6  -14   4    2  -8    5    0
   90   22   8   100   44  50    8  -19  -5   -3 -10    0    0
  114   26  12   122   52  58   11  -20  -8    5  -5    8   30
  135   26  16   143   68  73   13  -28 -10   14  12   24   72
  153   20  20   162   82  87   13  -36  -6   24  20   30  112
  167    8  24   182   94 103   11  -44   4   37  25   30  145
  180   -4  26   202  112 123    9  -48  24   51  29   29  166
  195  -14  26   226  138 149    6  -48  46   70  34   33  182
  208  -20  25   252  165 177    4  -42  64   96  38   39  196
  229  -24  24   282  192 203    3  -28  74  130  40   44  214
  248  -25  22   308  215 225    3   -8  79  165  42   47  236
  262  -25  20   328  240 249    3   20  78  203  46   52  262
  273  -24  18   343  262 270    3   38  68  232  46   54  290
  289  -22  14   356  288 294    3   32  48  254  47   60  318
  310  -16   9   366  318 325    3    8  24  274  51   70  348
  331  -12   5   380  345 355    3  -24   0  290  58   86  376
'''
# After touchdown he comes upright and stays there. How his legs take the
# landing is not in this curve: it is far too quick for it. See `land`.
SNOW = {
    1.2: [330, -14, 6, 384, 345, 356, 3, -36, -4, 292, 62, 90, 384],
    1.28: [331, -14, 6, 385, 345, 356, 3, -40, -6, 292, 62, 91, 386],
    1.36: [332, -14, 6, 385, 345, 356, 3, -42, -6, 292, 62, 92, 386],
    1.50: [332, -14, 6, 385, 345, 356, 3, -42, -6, 292, 62, 92, 386],
}
STEPS, LAST = 12, 18  # Control poses per flight, and the last one needed.

film = np.array([[float(v) for v in row.split()] for row in FILM.strip().splitlines()[1:]])
snow_at, snow = np.array(list(SNOW)), np.array(list(SNOW.values()), float)


def basis(u, order=0):
    x = np.asarray(u) * STEPS
    i = np.clip(np.floor(x).astype(int), 0, LAST - 1)
    s = x - i
    w = ([(1 - s) ** 3, 3 * s**3 - 6 * s**2 + 4, -3 * s**3 + 3 * s**2 + 3 * s + 1, s**3] if order == 0 else
         [-3 * (1 - s) ** 2, 9 * s**2 - 12 * s, -9 * s**2 + 6 * s + 3, 3 * s**2])
    m = np.zeros((len(x), LAST + 3))
    for k in range(4):
        m[np.arange(len(x)), i + k] = np.array(w[k]) / 6 * (STEPS if order else 1)
    return m


def fit(at):
    # Hold the last pose harder: the skis must be flat when they meet the snow.
    hold = np.ones(len(film))
    hold[-1] = 2.5
    a = np.vstack([basis(at) * hold[:, None], basis(snow_at)])
    b = np.vstack([film * hold[:, None], snow])
    # A little stiffness irons out the error in tracing by eye.
    d = np.diff(np.eye(LAST + 3), 3, axis=0) * .15
    return np.linalg.lstsq(np.vstack([a, d]), np.vstack([b, np.zeros((len(d), b.shape[1]))]), rcond=None)[0]


def momentum(pose, rate):
    torso, thigh, shin, ski = np.radians(pose[[0, 3, 4, 5]])
    w = np.radians(rate[[0, 3, 4, 5]])
    down = lambda q: np.array([-np.sin(q), np.cos(q)])
    turn = lambda q: np.array([-np.cos(q), -np.sin(q)])
    mass = np.array([.52, .2, .12, .16])
    p = np.array([down(torso) * -62, down(thigh) * 44, down(thigh) * 88 + down(shin) * 44, down(thigh) * 88 + down(shin) * 95])
    v = np.array([turn(torso) * -62 * w[0], turn(thigh) * 44 * w[1], turn(thigh) * 88 * w[1] + turn(shin) * 44 * w[2],
                  turn(thigh) * 88 * w[1] + turn(shin) * 95 * w[2]])
    p, v = p - mass @ p, v - mass @ v
    return mass @ (p[:, 0] * v[:, 1] - p[:, 1] * v[:, 0]) + mass @ (np.array([45, 26, 26, 115]) ** 2 * w)


at = np.linspace(0, 1, len(film))
grid = np.linspace(0, 1, 201)
for _ in range(60):
    c = fit(at)
    spin = np.array([momentum(p, r) for p, r in zip(basis(grid) @ c, basis(grid, 1) @ c)])
    clock = np.concatenate([[0], np.cumsum(np.maximum(spin, spin.mean() * .3)[1:])])
    at = at + .5 * (np.interp(at, grid, clock / clock[-1]) - at)
    at[0], at[-1] = 0, 1

if __name__ == '__main__':
    c = fit(at)
    print('spin, lowest to highest over its mean:', (spin / spin.mean()).min().round(2), (spin / spin.mean()).max().round(2))
    print('furthest from the film, degrees:', np.abs(basis(at) @ c - film).max(0).round(1))
    rows = ',\n'.join('  [' + ', '.join(str(int(round(v))) for v in row) + ']' for row in c)
    path = 'src/scripts/backflip.ts'
    source = open(path).read()
    done = re.sub(r'(const motion = \[\n).*?(\n\];)', lambda m: m[1] + rows + ',' + m[2], source, flags=re.S)
    open(path, 'w').write(done)
