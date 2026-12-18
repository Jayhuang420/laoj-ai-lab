"""產生官網預設分享縮圖（og:image）。

用法：python scripts/generate-og-image.py [--preview 輸出路徑.jpg]
  不加參數：寫入 public/og-image.jpg（各平台實際抓的檔）與 public/og-image.png（舊網址相容）
  --preview：只輸出到指定路徑，不動 public/，改版時先看圖用

需要：pip install playwright pillow；本機已安裝 Edge 或 Chrome；字型 Noto Sans CJK TC。
版面在 scripts/generate-og-image.html。以 2 倍解析度截圖再縮回 1200x630，字邊比較乾淨。
"""
import io
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / "scripts" / "generate-og-image.html"
W, H = 1200, 630


def render() -> tuple[Image.Image, dict]:
    with sync_playwright() as p:
        browser, last = None, None
        for channel in ("msedge", "chrome"):
            try:
                browser = p.chromium.launch(channel=channel)
                break
            except Exception as e:  # 這個瀏覽器沒裝就試下一個
                last = e
        if browser is None:
            raise SystemExit(f"找不到可用的 Edge 或 Chrome：{last}")
        page = browser.new_page(viewport={"width": W, "height": H}, device_scale_factor=2)
        page.goto(HTML.as_uri(), wait_until="networkidle")
        page.evaluate("() => document.fonts.ready.then(() => true)")
        info = page.evaluate(
            """() => {
              const r = s => { const b = document.querySelector(s).getBoundingClientRect();
                               return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
              const img = document.querySelector('.bg');
              return { imgOk: img.complete && img.naturalWidth > 0,
                       notoBlack: document.fonts.check('900 150px "Noto Sans CJK TC"'),
                       line1: r('h1 span:nth-child(1)'), line2: r('h1 .hl'), sub: r('.sub'),
                       copy: r('.copy'), brand: r('.brand'),
                       overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight };
            }"""
        )
        png = page.screenshot(type="png")
        browser.close()
    im = Image.open(io.BytesIO(png)).convert("RGB").resize((W, H), Image.LANCZOS)
    return im, info


def main() -> None:
    im, info = render()
    print("版面量測：", info)
    if not info["imgOk"]:
        raise SystemExit("背景圖沒有載入，先確認 public/images/events/ai-singer-manager-wide.webp 存在")
    if "--preview" in sys.argv:
        out = Path(sys.argv[sys.argv.index("--preview") + 1])
        im.save(out, quality=90)
        print("預覽圖：", out)
        return
    jpg = ROOT / "public" / "og-image.jpg"
    png = ROOT / "public" / "og-image.png"
    im.save(jpg, quality=88, optimize=True, progressive=True)
    # 舊網址 /og-image.png 仍可能被已快取舊資料的平台抓到，換成同一張圖（256 色壓小）
    im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(png, optimize=True)
    for f in (jpg, png):
        print(f"{f.name}: {f.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
