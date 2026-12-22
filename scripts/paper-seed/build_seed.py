"""Builds the importable JSON for JEE Advanced 2023 Paper 1 from the transcribed questions.

Output: app/src/data/papers/jee-advanced-2023-paper-1.json (loaded by Admin -> Import paper).
"""
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
from maths import MATHS
from physics import PHYSICS
from chemistry import CHEMISTRY

IMG = "/questions/jee-adv-2023-p1/"
SECTIONS = [
    (1, "multiple", "One or more correct", 4, 2, True,
     "Each question has four options, **one or more** of which are correct. **+4** if all correct options are chosen; **+3** if all four are correct "
     "and only three are chosen; **+2** if three or more are correct and only two (both correct) are chosen; **+1** if two or more are correct and only "
     "one (correct) option is chosen; **0** if unanswered; **−2** otherwise."),
    (2, "single", "Single correct", 3, 1, False, "Exactly **one** option is correct. **+3** if correct, **0** if unanswered, **−1** otherwise."),
    (3, "integer", "Integer answer", 4, 0, False, "The answer is a **non-negative integer**. **+4** if correct, **0** otherwise."),
    (4, "single", "Matching lists", 3, 1, False,
     "Each set has one multiple choice question with exactly **one** correct option. **+3** if correct, **0** if unanswered, **−1** otherwise."),
]

def section_of(n):
    return 1 if n <= 3 else 2 if n <= 7 else 3 if n <= 13 else 4

INSTRUCTIONS = ("**Duration:** 3 hours · **Questions:** 51 (17 each in Mathematics, Physics and Chemistry) · **Maximum marks:** 180\n\n"
                "Each subject has four sections: one or more correct (+4, partial marking, −2), single correct (+3, −1), "
                "non-negative integer (+4, no negative) and matching lists (+3, −1).\n\n"
                "Your answers are saved as you go. The timer is kept by the server and the paper is submitted automatically when time runs out.")

def build():
    paper = {
        "exam": {"slug": "jee-advanced", "name": "JEE Advanced", "icon": "🎯",
                 "description": "Past papers and mocks with the JEE Advanced marking scheme, including partial marking."},
        "contest": {"slug": "jee-advanced-2023-paper-1", "title": "JEE Advanced 2023 · Paper 1", "contest_number": 1,
                    "description": "The official JEE Advanced 2023 Paper 1 (4 June 2023), with figures, final answer key and solution notes.",
                    "instructions": INSTRUCTIONS, "duration_minutes": 180, "is_published": True},
        "sections": [],
        "questions": [],
    }
    order = 0
    for subject, qs in (("Mathematics", MATHS), ("Physics", PHYSICS), ("Chemistry", CHEMISTRY)):
        for (sn, typ, label, pos, neg, partial, instr) in SECTIONS:
            order += 1
            paper["sections"].append({"key": f"{subject}-{sn}", "name": f"{subject} · Section {sn}: {label}", "subject": subject,
                                      "section_order": order, "instructions": instr})
        for item in qs:
            sn = section_of(item["n"])
            _, typ, _, pos, neg, partial, _ = SECTIONS[sn - 1]
            assert item["type"] == typ, (subject, item["n"])
            entry = {
                "section_key": f"{subject}-{sn}", "question_number": item["n"], "subject": subject,
                "chapter": item["chapter"], "topic": item["topic"], "difficulty": item["difficulty"],
                "question_type": typ, "text": item["text"],
                "image_url": IMG + item["figure"] + ".png" if item.get("figure") else "",
                "positive_marks": pos, "negative_marks": neg, "partial_marking": partial,
                "source": f"JEE Advanced 2023 Paper 1, Q{item['n']}", "tags": ["jee-advanced", "2023", "paper-1"],
                "visibility": "public", "solution_text": item["solution"],
            }
            if typ in ("single", "multiple"):
                figs = item.get("option_figures", {})
                entry["options"] = [{"label": l, "text": t, "image_url": IMG + figs[l] + ".png" if l in figs else ""}
                                    for l, t in item["options"].items()]
                assert set(item["key"]) <= set(item["options"]) and item["key"]
                if typ == "single":
                    assert len(item["key"]) == 1
                entry["correct_labels"] = sorted(item["key"])
            else:
                vals = item["key"]
                if len(vals) == 1:
                    entry["answer_min"] = entry["answer_max"] = vals[0]
                else:
                    entry["accepted_values"] = vals
            paper["questions"].append(entry)
    assert len(paper["questions"]) == 51
    return paper

if __name__ == "__main__":
    paper = build()
    out = os.path.join(os.path.dirname(__file__), "..", "..", "src", "data", "papers", "jee-advanced-2023-paper-1.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w") as f:
        json.dump(paper, f, ensure_ascii=False, indent=1)
    print(len(paper["questions"]), "questions ->", os.path.relpath(out), os.path.getsize(out), "bytes")
