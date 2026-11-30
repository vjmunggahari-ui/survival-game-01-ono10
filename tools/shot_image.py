#!/usr/bin/env python3
"""Check (and optionally re-encode) Lantern Tide dossier screenshots.

Usage:
  shot_image.py check <file>...     report format, size, bytes, sha256, PASS/FAIL
  shot_image.py shrink <file>       re-encode JPEG down in quality until <= 256 KiB

Caps: long side <= 1280, short side >= 480, each file <= 262144 bytes, JPEG or PNG.
"""
import hashlib
import sys

MAX_BYTES = 262144
LONG_MAX = 1280
SHORT_MIN = 480

try:
    from PIL import Image
except ImportError:
    print("PIL (Pillow) is not installed; cannot inspect images", file=sys.stderr)
    sys.exit(2)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def check(path):
    with Image.open(path) as im:
        fmt = im.format
        w, h = im.size
    import os
    size = os.path.getsize(path)
    problems = []
    if fmt not in ("JPEG", "PNG"):
        problems.append("format %s not JPEG/PNG" % fmt)
    if max(w, h) > LONG_MAX:
        problems.append("long side %d > %d" % (max(w, h), LONG_MAX))
    if min(w, h) < SHORT_MIN:
        problems.append("short side %d < %d" % (min(w, h), SHORT_MIN))
    if size > MAX_BYTES:
        problems.append("%d bytes > %d" % (size, MAX_BYTES))
    verdict = "PASS" if not problems else "FAIL: " + "; ".join(problems)
    print("%s: %s %dx%d %d bytes sha256 %s — %s" % (path, fmt, w, h, size, sha256(path), verdict))
    return not problems


def shrink(path, start_quality=85):
    with Image.open(path) as im:
        rgb = im.convert("RGB")
        quality = start_quality
        while quality >= 35:
            rgb.save(path, "JPEG", quality=quality, optimize=True)
            import os
            if os.path.getsize(path) <= MAX_BYTES:
                print("%s: re-encoded at quality %d" % (path, quality))
                return check(path)
            quality -= 10
    print("%s: still over %d bytes at quality 35" % (path, MAX_BYTES))
    return False


def main(argv):
    if len(argv) < 3 or argv[1] not in ("check", "shrink"):
        print(__doc__)
        return 2
    ok = True
    for path in argv[2:]:
        if argv[1] == "check":
            ok = check(path) and ok
        else:
            ok = shrink(path) and ok
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
