"""Builds ../tessr-wrapup.js from tessr-wrapup.src.js, sound.src.js, the TESSR logo and the Teo pictures in teo/.

Run:  python build.py
"""
import base64
import pathlib
import re

here = pathlib.Path(__file__).resolve().parent


def teo():
    kinds = {".svg": "image/svg+xml", ".png": "image/png"}
    out = {}
    for f in sorted((here / "teo").iterdir()):
        out[f.stem] = "data:" + kinds[f.suffix] + ";base64," + base64.b64encode(f.read_bytes()).decode("ascii")
    return "{\n" + ",\n".join("    " + k + ": '" + v + "'" for k, v in out.items()) + "\n  }"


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
marker = "/*@TEO@*/{}"
assert src.count(marker) == 1
src = src.replace(marker, teo())
sound = "/*@SOUND@*/\n"
assert src.count(sound) == 1
src = src.replace(sound, (here / "sound.src.js").read_text(encoding="utf-8"))

out = here.parent / "tessr-wrapup.js"
out.write_text(src, encoding="utf-8", newline="\n")
print("wrote", out, len(src), "bytes")
