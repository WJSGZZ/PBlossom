# 生成「添加到主屏幕」用的图标：uv run --with pillow --with numpy python3 scripts/render-icons.py（在 web/ 下运行）
# 按 assets/logo.svg 的几何形状直接算每个像素里橙、灰、白各占多少面积再混色（超采样），边缘和交界都按真实覆盖率过渡

import numpy as np
from PIL import Image
ORANGE = np.array([218, 119, 86.]); GREY = np.array([177, 173, 161.]); WHITE = np.array([255, 255, 255.])
def render(n, ss=16):
    m = n * ss
    # logo 单位 → 像素：与 App 图标同一位置（1024 图上 10→224、190→800）
    k = n / 1024 * 3.2; off = n / 1024 * 192
    c = (np.arange(m) + 0.5) / ss
    X, Y = np.meshgrid((c - off) / k, (c - off) / k)
    inC = lambda cx, cy: (X - cx) ** 2 + (Y - cy) ** 2 <= 45 ** 2
    sq = (X >= 10) & (X <= 145) & (Y >= 10) & (Y <= 145)
    sq &= ~((X < 55) & (Y < 55) & ~inC(55, 55))
    grey = inC(145, 145)
    orange = (sq | inC(145, 55) | inC(55, 145)) & ~grey
    pool = lambda a: a.reshape(n, ss, n, ss).mean(axis=(1, 3))
    o, g = pool(orange.astype(np.float32)), pool(grey.astype(np.float32))
    img = o[..., None] * ORANGE + g[..., None] * GREY + (1 - o - g)[..., None] * WHITE
    return Image.fromarray(np.clip(img + 0.5, 0, 255).astype('uint8'))
for n in (180, 192, 512):
    render(n, 16 if n < 400 else 8).save(f'assets/icon-{n}.png', optimize=True)
