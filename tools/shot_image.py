"""Convert a screenshot PNG to a JPEG within the kit cap (1280x480, <=256 KiB).

Usage: python3 tools/shot_image.py <input.png> <output.jpg>
Only resizes and re-encodes — never edits or composites the image.
"""
import sys
from PIL import Image

MAX_BYTES = 262144
MAX_LONG = 1280
MIN_SHORT = 480


def main() -> None:
    src, dst = sys.argv[1], sys.argv[2]
    img = Image.open(src).convert("RGB")
    if img.width > MAX_LONG or img.height > MAX_LONG:
        img.thumbnail((MAX_LONG, MAX_LONG), Image.LANCZOS)
    if min(img.size) < MIN_SHORT:
        scale = MIN_SHORT / min(img.size)
        img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    quality = 88
    while quality >= 30:
        img.save(dst, "JPEG", quality=quality, optimize=True)
        with open(dst, "rb") as fh:
            size = len(fh.read())
        if size <= MAX_BYTES:
            print(f"[shot_image] {dst}: {img.width}x{img.height}, {size} bytes, quality {quality}")
            return
        quality -= 8
    raise SystemExit(f"[shot_image] cannot fit {dst} under {MAX_BYTES} bytes")


if __name__ == "__main__":
    main()
