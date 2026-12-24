#!/usr/bin/env python3
"""Ghép các phần trong parts/ thành index.html duy nhất."""
from pathlib import Path

root = Path(__file__).parent
p = root / "parts"

def read(name):
    f = p / name
    return f.read_text(encoding="utf-8") if f.exists() else f"/* missing {name} */"

core = read("core.html")
order = ["scene", "letter", "gift", "memories", "extras"]
css = "\n".join(f"/* ===== {n} ===== */\n" + read(f"{n}.css") for n in order)
js = "\n".join(f"/* ===== {n} ===== */\n;(() => {{\n" + read(f"{n}.js") + "\n})();" for n in order)
out = (core
       .replace("<!--@SCENE_HTML-->", read("scene.html"))
       .replace("<!--@STAGES_HTML-->", read("letter.html") + "\n" + read("gift.html") + "\n" + read("memories.html"))
       .replace("/*@CSS*/", css)
       .replace("/*@JS*/", js))
(root / "index.html").write_text(out, encoding="utf-8")
print("built index.html", len(out), "bytes")
