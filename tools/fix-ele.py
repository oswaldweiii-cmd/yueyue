# 步道點的高度跟地形差超過 80 公尺，就改用地形高度（build-trails.mjs 之後跑一次）。用法：python3 tools/fix-ele.py
import json, math, os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = R + '/tiles/dem/1'; F = R + '/trails.json'; Z = 11; c = {}
def dem(la, lo):
    n = 2 ** Z; x = (lo + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n; k = (int(x), int(y))
    if k not in c:
        f = f'{D}/{Z}/{k[0]}/{k[1]}.webp'; c[k] = Image.open(f).convert('RGB') if os.path.exists(f) else None
    im = c[k]
    if im is None: return None
    W = im.size[0]; r, g, b = im.getpixel((min(W - 1, int((x - k[0]) * W)), min(W - 1, int((y - k[1]) * W)))); return -10000 + (r * 65536 + g * 256 + b) * .1
raw = open(F, encoding='utf8').read(); t = json.loads(raw); N = t['nodes']; f = 1e-5 if t['v'] >= 2 else 1; n = 0
for i in range(0, len(N), 3):
    e = dem(N[i] * f, N[i + 1] * f)
    if e is not None and (N[i + 2] is None or abs(N[i + 2] - e) > 80): N[i + 2] = round(e); n += 1
open(F, 'w', encoding='utf8').write(json.dumps(t, ensure_ascii=False, separators=(',', ':'))); print('改了', n, '點，共', len(N) // 3)
