#!/usr/bin/env python3
"""Lấy ảnh từ một thư mục, sắp xếp theo ngày chụp, thu nhỏ vào photos/pNN.jpg
và cập nhật danh sách PHOTOS trong parts/memories.js.

Cách dùng:  python3 photos.py ~/Downloads/Ava [tên-file-ảnh-đứng-đầu]
Sau đó chạy: python3 build.py

Ảnh không có ngày chụp (ảnh chụp màn hình, ảnh lưu lại) xếp ở cuối.
Cần Pillow (pip install pillow) và lệnh `sips` của macOS.
"""
import json, os, re, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'photos')
JS = os.path.join(ROOT, 'parts', 'memories.js')


def capture_date(path):
    try:
        ex = Image.open(path).getexif()
        d = ex.get_ifd(0x8769).get(36867) or ex.get(306)
        if d:
            return d.replace(':', '-', 2)
    except Exception:
        pass
    return None


def main():
    src = os.path.expanduser(sys.argv[1])
    first = sys.argv[2] if len(sys.argv) > 2 else None
    files = [f for f in sorted(os.listdir(src))
             if not f.startswith('.') and f.lower().endswith(('.jpg', '.jpeg', '.png', '.heic'))]
    dated = [((capture_date(os.path.join(src, f)) or '9999'), f) for f in files]
    dated.sort()
    if first:
        dated.sort(key=lambda r: not r[1].startswith(first))
    for old in os.listdir(OUT):
        if re.fullmatch(r'p\d+\.jpg', old):
            os.remove(os.path.join(OUT, old))
    items = []
    for i, (_, f) in enumerate(dated):
        dst = os.path.join(OUT, f'p{i:02d}.jpg')
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '1200',
                        os.path.join(src, f), '--out', dst], check=True, capture_output=True)
        w, h = Image.open(dst).size
        items.append(f"  {{ src: 'photos/p{i:02d}.jpg', ar: {round(w / h, 3)}, caption: '' }},")
    js = open(JS, encoding='utf-8').read()
    js = re.sub(r'const PHOTOS = \[.*?\n\];\n', 'const PHOTOS = [\n' + '\n'.join(items) + '\n];\n', js, flags=re.S)
    open(JS, 'w', encoding='utf-8').write(js)
    print(f'{len(items)} ảnh -> photos/, đã cập nhật parts/memories.js')


if __name__ == '__main__':
    main()
