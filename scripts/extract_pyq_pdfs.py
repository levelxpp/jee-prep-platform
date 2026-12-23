"""Cuts each question out of the PYQ PDFs as a PNG and pairs it with the answer key.
Output: pyq-import/<book>/<n>.png and pyq-import/questions.json"""
import json, os, re, subprocess, sys
import pdfplumber
from PIL import Image

UP = "/mnt/user-data/uploads/"
OUT = "pyq-import"
SCALE = 3.0  # render scale (216 dpi)

BOOKS = {
    "mole": dict(pdf=UP + "6359d01f-Mole_Concept_113_Hardest_PYQs.pdf", chapter="Mole concept", kind="image",
                 pages=range(1, 11), key_page=11),
    "atom": dict(pdf=UP + "81148704-Structure_of_Atom_Hardest_PYQs.pdf", chapter="Atomic structure", kind="image",
                 pages=range(1, 9), key_page=8),
    "solutions": dict(pdf=UP + "c092f623-Solutions_103_PYQs_with_NCERT_Notes.pdf", chapter="Solutions", kind="text",
                      pages=range(0, 6), key_page=5),
}


def render(pdf, page_index, cache={}):
    k = (pdf, page_index)
    if k not in cache:
        base = f"/tmp/pyqrender/{os.path.basename(pdf)}-{page_index}"
        os.makedirs("/tmp/pyqrender", exist_ok=True)
        subprocess.run(["pdftoppm", "-f", str(page_index + 1), "-l", str(page_index + 1), "-r", str(int(72 * SCALE)),
                        "-png", "-singlefile", pdf, base], check=True)
        cache[k] = Image.open(base + ".png").convert("RGB")
    return cache[k]


def lines_of(words):
    lines = []
    for w in sorted(words, key=lambda w: w["top"]):
        if lines and abs(lines[-1][0]["top"] - w["top"]) <= 4:
            lines[-1].append(w)
        else:
            lines.append([w])
    return [sorted(v, key=lambda w: w["x0"]) for v in lines]


def crop_save(pdf, pi, box, path, page_w):
    img = render(pdf, pi)
    x0, top, x1, bottom = box
    im = img.crop((int(x0 * SCALE), int(top * SCALE), int(x1 * SCALE), int(bottom * SCALE)))
    # trim white margins
    bg = Image.new("RGB", im.size, (255, 255, 255))
    from PIL import ImageChops
    diff = ImageChops.difference(im, bg).convert("L").point(lambda p: 255 if p > 20 else 0)
    bb = diff.getbbox()
    if bb:
        im = im.crop((max(0, bb[0] - 12), max(0, bb[1] - 12), min(im.width, bb[2] + 12), min(im.height, bb[3] + 12)))
    im.save(path)


def extract(name, b):
    out = []
    os.makedirs(f"{OUT}/{name}", exist_ok=True)
    with pdfplumber.open(b["pdf"]) as pdf:
        for pi in b["pages"]:
            page = pdf.pages[pi]
            W, H = page.width, page.height
            words = page.extract_words(keep_blank_chars=False)
            mid = W / 2
            for col in (0, 1):
                cw = [w for w in words if (w["x0"] < mid) == (col == 0) and w["top"] < H - 30]
                if not cw:
                    continue
                # column's left edge: where question numbers sit (most common x of bare numbers at line starts)
                starts = [round(ln[0]["x0"]) for ln in lines_of(cw) if re.fullmatch(r"\d{1,3}", ln[0]["text"])]
                left = max(set(starts), key=starts.count) - 3 if starts else min(w["x0"] for w in cw)
                lines = lines_of(cw)
                markers, bounds = [], []
                for ln in lines:
                    first = ln[0]
                    t = first["text"]
                    if left + 10 < first["x0"] <= left + 18 and re.fullmatch(r"\d{1,3}\.", t):
                        bounds.append(first["top"])  # indented category header
                        continue
                    if first["x0"] > left + 10:
                        continue
                    nxt = ln[1]["text"] if len(ln) > 1 else ""
                    if re.fullmatch(r"\d{1,3}", t):
                        if b["kind"] == "image" and not (nxt.startswith("JEE") or nxt.startswith("★")):
                            bounds.append(first["top"]); continue
                        markers.append((int(t), first["top"], "★" in " ".join(w["text"] for w in ln[:3])))
                    elif re.fullmatch(r"\d{1,3}\.", t) or t in ("Answer", "High", "Medium", "Low") or t.startswith("■"):
                        bounds.append(first["top"])
                ans = [bt for bt, ln in zip(bounds, bounds) if False]
                # the answer-key table (spans both columns) ends the questions on that page
                answer_top = min([ln[0]["top"] for ln in lines_of(words)
                                  if ln[0]["text"] == "Answer" and len(ln) > 1 and ln[1]["text"] == "key" and ln[0]["top"] > 150] or [H])
                markers = [m for m in markers if m[1] < answer_top]
                # ★ can sit on the line below the number (text PDF)
                star_tops = [w["top"] for w in cw if w["text"] == "★" and w["x0"] <= left + 10]
                imgs = [i for i in page.images if (i["x0"] < mid) == (col == 0)]
                col_x0 = 0 if col == 0 else mid - 4
                col_x1 = mid + 2 if col == 0 else W
                for k, (n, top, star) in enumerate(markers):
                    nexts = [m[1] for m in markers if m[1] > top] + [bt for bt in bounds if bt > top + 2] + [H - 30]
                    end = min(nexts)
                    star = star or any(top - 2 <= s <= top + 22 for s in star_tops)
                    if b["kind"] == "image":
                        mine = [i for i in imgs if top - 5 <= i["top"] < end]
                        if not mine:
                            continue
                        bottom = max(i["bottom"] for i in mine)
                        # keep a note under the image ("Option D ... made by me ...")
                        notes = [w for ln in lines_of([w for w in cw if bottom <= w["top"] < min(end - 8, bottom + 40)])
                                 if "option" in " ".join(x["text"] for x in ln).lower() for w in ln]
                        if notes:
                            bottom = max(w["bottom"] for w in notes)
                        box = (col_x0, top - 3, col_x1, bottom + 4)
                    else:
                        box = (col_x0, top - 3, col_x1, end - 2)
                    path = f"{OUT}/{name}/{n}.png"
                    crop_save(b["pdf"], pi, box, path, W)
                    out.append(dict(book=name, n=n, star=star, image=path, chapter=b["chapter"], page=pi + 1))
    return out


def keys(name, b):
    text = subprocess.run(["pdftotext", "-layout", "-f", str(b["key_page"] + 1), "-l", str(b["key_page"] + 1), b["pdf"], "-"],
                          capture_output=True, text=True).stdout
    text = text[text.index("Answer key"):]
    k = {}
    if name == "solutions":
        rows = [ln for ln in text.splitlines()[1:] if ln.strip()]
        for i in range(0, len(rows) - 1, 2):
            nums, vals = rows[i].split(), rows[i + 1].split()
            if not all(x.isdigit() for x in nums):
                break
            for a, v in zip(nums, vals):
                k[int(a)] = v
    else:
        for m in re.finditer(r"(?m)(?:^|\s)(\d{1,3})\s+(.+?)(?=\s{2,}\d{1,3}\s|\s*$)", text):
            k.setdefault(int(m.group(1)), m.group(2).strip())
    return k


allq = []
for name, b in BOOKS.items():
    qs = extract(name, b)
    kk = keys(name, b)
    for q in qs:
        q["key"] = kk.get(q["n"])
    allq += qs
    print(name, "questions cut:", len(qs), "keys:", len(kk), "missing numbers:",
          sorted(set(range(1, max(kk) + 1)) - {q["n"] for q in qs})[:30])
json.dump(allq, open(f"{OUT}/questions.json", "w"), indent=1)
