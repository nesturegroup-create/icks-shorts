"""
Remove white background from character sheets, save as transparent PNG.
Also crop to character bounds.
"""
import os
import sys
from PIL import Image

sys.path.insert(0, r'D:\pytools\venv\Lib\site-packages')

SRC_DIR = r"D:\ricks-shorts\assets\characters\gaul_warrior"
OUT_DIR = r"D:\ricks-shorts\assets\characters\gaul_warrior\transparent"
os.makedirs(OUT_DIR, exist_ok=True)

def alpha_from_white(im, tol=10):
    """Treat near-white pixels as transparent."""
    im = im.convert("RGBA")
    data = im.getdata()
    new_data = []
    for r, g, b, a in data:
        if r > 240 and g > 240 and b > 240:
            new_data.append((255, 255, 255, 0))
        elif r > 220 and g > 220 and b > 220:
            # soft edge
            alpha = max(0, 255 - int((r + g + b) / 3 - 200) * 7)
            new_data.append((r, g, b, alpha))
        else:
            new_data.append((r, g, b, 255))
    im.putdata(new_data)
    return im

def crop_to_content(im):
    """Crop to bounding box of non-transparent pixels."""
    bbox = im.getbbox()
    if bbox:
        # Add small padding
        pad = 8
        x0, y0, x1, y1 = bbox
        x0 = max(0, x0 - pad)
        y0 = max(0, y0 - pad)
        x1 = min(im.width, x1 + pad)
        y1 = min(im.height, y1 + pad)
        return im.crop((x0, y0, x1, y1))
    return im

for f in os.listdir(SRC_DIR):
    if f.lower().endswith(".png"):
        src = os.path.join(SRC_DIR, f)
        im = Image.open(src)
        print(f"Processing {f}: {im.size}")
        out = alpha_from_white(im)
        out = crop_to_content(out)
        out_path = os.path.join(OUT_DIR, f)
        out.save(out_path, "PNG")
        print(f"  saved {out_path}: {out.size}")

print("\nDone. Transparent PNGs in:", OUT_DIR)
