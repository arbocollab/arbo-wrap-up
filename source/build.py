"""Builds ../tessr-wrapup.js from tessr-wrapup.src.js and the SVG pictures.

Run:  python build.py
"""
import pathlib
import re

here = pathlib.Path(__file__).resolve().parent


def svg(name):
    text = (here / name).read_text(encoding="utf-8")
    text = re.sub(r"<metadata>.*?</metadata>", "", text, flags=re.S)
    text = re.sub(r'\s+xmlns:c2pa="[^"]*"', "", text)
    if name == "mark-yellow.svg":
        # The file also fills the eyes and T in yellow, which hides the face. Keep only the cut-out shape.
        text = re.sub(r'<path[^>]*fill-rule="nonzero"[^>]*>\s*</path>', "", text)
    text = re.sub(r">\s+<", "><", text.strip())
    return text.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ")


src = (here / "tessr-wrapup.src.js").read_text(encoding="utf-8")


def logo():
    text = (here / "tessr-logo.svg").read_text(encoding="utf-8")
    text = re.sub(r"<title>.*?</title>", "", text, flags=re.S)
    text = text.replace("<svg ", '<svg class="logo" role="img" aria-label="TESSR" ', 1)
    text = re.sub(r'(<rect[^>]*?) fill="#fff"', r'\1 class="lg-face"', text)  # the face behind the mark
    text = text.replace('fill="#f7991c"', 'class="lg-mark"')
    text = text.replace('fill="#fff"', 'fill="currentColor"')  # the letters
    assert text.count('class="lg-face"') == 1 and text.count('class="lg-mark"') == 1
    return text.replace("'", "\\'")


src = src.replace("/*@LOGO@*/", logo())
for key, file in [("ILLU_COVER", "success.svg"), ("ILLU_TIP", "processing.svg"), ("MARK", "mark-yellow.svg")]:
    marker = "/*@" + key + "@*/"
    assert src.count(marker) == 1, key
    src = src.replace(marker, svg(file))

out = here.parent / "tessr-wrapup.js"
out.write_text(src, encoding="utf-8", newline="\n")
print("wrote", out, len(src), "bytes")
