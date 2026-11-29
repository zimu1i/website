# Draws the LegalMind and QubotTalent project banners (1100x500): white explainer figures in the same
# soft palette as the JAX attention diagram, each showing how its project works.
#   LegalMind: an example question, the ranked provisions with BM25 and dense scores, and the cited answer.
#   QubotTalent: 2,922 dots, one per profile, before and after scoring, with the 15% human-review sample marked.
# Numbers in captions come from the project write-ups; the example query's ranks are illustrative.
# Usage: python3 tools/project_banners.py      (needs Pillow; uses macOS Arial)
import os, random
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, S = 1100, 500, 3                      # draw at 3x, then scale down for smooth curves
INK, GRAY, LIGHT, TEAL, WHITE = (31, 41, 51), (95, 107, 122), (205, 209, 217), (63, 122, 120), (255, 255, 255)
PEACH, CORAL, BLUE, LAVENDER, SAGE = (246, 182, 122), (233, 138, 126), (143, 179, 221), (179, 154, 208), (150, 200, 160)
FONTS = "/System/Library/Fonts/Supplemental/"

def font(size, bold=False):
    return ImageFont.truetype(FONTS + ("Arial Bold.ttf" if bold else "Arial.ttf"), int(size * S))

P = lambda *v: [x * S for x in v]

def canvas(title, subtitle):
    img = Image.new("RGB", (W * S, H * S), WHITE)
    d = ImageDraw.Draw(img)
    d.text((W / 2 * S, 32 * S), title, font=font(19, True), fill=INK, anchor="mm")
    d.text((W / 2 * S, 57 * S), subtitle, font=font(13.5), fill=GRAY, anchor="mm")
    return img, d

def say(d, xy, s, size=13, color=INK, bold=False, anchor="mm"):
    d.text((xy[0] * S, xy[1] * S), s, font=font(size, bold), fill=color, anchor=anchor)

def mix(c, t):                               # tint a color toward white
    return tuple(round(v + (255 - v) * t) for v in c)

def bezier(d, a, b, color, width=3):
    (x0, y0), (x1, y1) = a, b
    mx = (x0 + x1) / 2
    pts = []
    for i in range(41):
        t = i / 40
        x = (1 - t) ** 3 * x0 + 3 * (1 - t) ** 2 * t * mx + 3 * (1 - t) * t * t * mx + t ** 3 * x1
        y = (1 - t) ** 3 * y0 + 3 * (1 - t) ** 2 * t * y0 + 3 * (1 - t) * t * t * y1 + t ** 3 * y1
        pts += [x * S, y * S]
    d.line(pts, fill=color, width=int(width * S), joint="curve")

def arrow(d, a, b, color=TEAL):
    d.line(P(*a, *b), fill=color, width=int(2 * S))
    (x0, y0), (x1, y1) = a, b
    n = max(1e-6, ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5); ux, uy = (x1 - x0) / n, (y1 - y0) / n
    d.polygon(P(x1, y1, x1 - 10 * ux - 5 * uy, y1 - 10 * uy + 5 * ux, x1 - 10 * ux + 5 * uy, y1 - 10 * uy - 5 * ux), fill=color)

def save(img, name):
    img.resize((W, H), Image.LANCZOS).save(os.path.join(ROOT, "assets", "projects", name))
    print("saved", name)

# ---------------- LegalMind: a question, hybrid retrieval, and a cited answer ----------------
img, d = canvas("LegalMind: hybrid retrieval with checked citations",
                "Question answering over the Canada Business Corporations Act, built without a RAG framework.")
OK_GREEN, BROWN = (52, 96, 66), (172, 127, 85)
PANEL_FILL, PANEL_LINE = (250, 250, 252), (226, 229, 235)

def check(x, y, color=OK_GREEN):             # a drawn check mark (Arial has no ✓)
    d.line(P(x, y, x + 5, y + 5, x + 15, y - 6), fill=color, width=int(2.5 * S), joint="curve")

def cite(x, y, t, size=13):                  # a citation chip, returns its width
    tw = d.textlength(t, font=font(size, True)) / S
    d.rounded_rectangle(P(x, y - size * 0.95, x + tw + 16, y + size * 0.95), 7 * S, fill=mix(PEACH, 0.55), outline=PEACH, width=int(1.5 * S))
    say(d, (x + 8, y), t, size, INK, True, "lm")
    return tw + 16

# the question
d.rounded_rectangle(P(330, 80, 770, 112), 16 * S, fill=(255, 246, 230), outline=(226, 205, 168), width=S)
say(d, (550, 96), "“What duties do directors owe the corporation?”", 14, INK)
arrow(d, (430, 113), (300, 138)); arrow(d, (670, 113), (800, 138))

# hybrid retrieval
L0, L1, T0, T1 = 40, 545, 140, 412
d.rounded_rectangle(P(L0, T0, L1, T1), 14 * S, fill=PANEL_FILL, outline=PANEL_LINE, width=int(1.5 * S))
say(d, (L0 + 22, T0 + 26), "hybrid retrieval", 15, INK, True, "lm")
say(d, (L1 - 22, T0 + 26), "BM25 + dense → RRF", 12, GRAY, False, "rm")
rows = [("s. 122(1)", "Duty of care of directors", 0.92, 0.88),
        ("s. 122(2)", "Duty to comply", 0.71, 0.64),
        ("s. 120(1)", "Disclosure of interest", 0.48, 0.57)]
for i, (c, note, bm, dn) in enumerate(rows):
    y = T0 + 72 + i * 70
    say(d, (L0 + 26, y), str(i + 1), 14, GRAY, True)
    cite(L0 + 44, y, c)
    say(d, (L0 + 150, y), note, 14, INK, False, "lm")
    for j, (v, col, lab) in enumerate(((bm, BLUE, "bm25"), (dn, LAVENDER, "dense"))):
        by = y + 22 + j * 12
        d.rounded_rectangle(P(L0 + 150, by, L0 + 150 + 270, by + 6), 3 * S, fill=(234, 236, 241))
        d.rounded_rectangle(P(L0 + 150, by, L0 + 150 + 270 * v, by + 6), 3 * S, fill=col)
        say(d, (L0 + 430, by + 3), lab, 10.5, GRAY, False, "lm")

# hand-off to the generator
arrow(d, (L1 + 6, (T0 + T1) / 2), (588, (T0 + T1) / 2))
say(d, (566, (T0 + T1) / 2 - 16), "top 3", 11, TEAL, True)

# the answer
R0, R1 = 592, 1060
d.rounded_rectangle(P(R0, T0, R1, T1), 14 * S, fill=(246, 250, 247), outline=SAGE, width=int(1.5 * S))
say(d, (R0 + 22, T0 + 26), "answer", 15, INK, True, "lm")
for i, ln in enumerate(("Directors must act honestly and in good faith",
                        "with a view to the best interests of the",
                        "corporation, and use the care, diligence and",
                        "skill of a reasonably prudent person.")):
    say(d, (R0 + 22, T0 + 64 + i * 26), ln, 15, INK, False, "lm")
x = R0 + 22
x += cite(x, T0 + 186, "s. 122(1)(a)") + 10
cite(x, T0 + 186, "s. 122(1)(b)")
check(R0 + 24, T0 + 230)
say(d, (R0 + 48, T0 + 228), "every citation was retrieved", 14, OK_GREEN, True, "lm")

# results
x = 40
for label, before, after in (("hit@3", "0.65", "0.96"), ("MRR", "0.61", "0.82")):
    say(d, (x, 452), label + "  ", 15, GRAY, False, "lm"); x += d.textlength(label + "  ", font=font(15)) / S
    say(d, (x, 452), before + "  →  ", 15, GRAY, False, "lm"); x += d.textlength(before + "  →  ", font=font(15)) / S
    say(d, (x, 452), after, 15, BROWN, True, "lm"); x += d.textlength(after, font=font(15, True)) / S + 40
say(d, (1060, 452), "1,125 provisions indexed", 15, GRAY, False, "rm")
save(img, "legal-mind-rag.png")

# ---------------- QubotTalent: 2,922 profiles, scored and sorted, with a human-review sample ----------------
img, d = canvas("QubotTalent: 2,922 profiles per run",
                "An AI recruiting pipeline that replaced a manual workflow taking 7 hours a day.")
N, COLS, PITCH, R = 2922, 74, 6.2, 2.25
ROWS = -(-N // COLS)
FW_, FH_ = COLS * PITCH, ROWS * PITCH
LX0, RX0, Y0 = 30, 1100 - 30 - (COLS * PITCH), 112

def ramp(t):                                 # score 0..1 -> coral, peach, sage
    a, b, u = (CORAL, PEACH, t * 2) if t < 0.5 else (PEACH, SAGE, (t - 0.5) * 2)
    return tuple(round(a[k] + (b[k] - a[k]) * u) for k in range(3))

def dot(x, y, c, r=R):
    d.ellipse(P(x - r, y - r, x + r, y + r), fill=c)

rng = random.Random(7)
for i in range(N):                           # before: unscored, in arrival order
    dot(LX0 + (i % COLS + 0.5) * PITCH, Y0 + (i // COLS + 0.5) * PITCH, LIGHT)
sampled = set(rng.sample(range(N), round(N * 0.15)))
for i in range(N):                           # after: scored and sorted, best matches top-left
    t = 1 - i / (N - 1)
    x, y = RX0 + (i % COLS + 0.5) * PITCH, Y0 + (i // COLS + 0.5) * PITCH
    dot(x, y, TEAL if i in sampled else ramp(t), R + (0.25 if i in sampled else 0))

# shortlist bracket along the top rows
sy1 = Y0 + 5 * PITCH
d.line(P(RX0 - 5, Y0 - 9, RX0 - 9, Y0 - 9, RX0 - 9, sy1, RX0 - 5, sy1), fill=(88, 140, 98), width=int(2 * S))
say(d, (RX0 + 2, Y0 - 10), "shortlist: the top matches", 12.5, (60, 110, 72), True, "lm")

# the step between the two fields
cx = (LX0 + FW_ + RX0) / 2
arrow(d, (LX0 + FW_ + 14, Y0 + FH_ / 2), (RX0 - 18, Y0 + FH_ / 2))
say(d, (cx, Y0 + FH_ / 2 - 18), "parse + score", 13, TEAL, True)

say(d, (LX0 + FW_ / 2, Y0 + FH_ + 24), "every profile collected in a run", 14, INK, True)
say(d, (LX0 + FW_ / 2, Y0 + FH_ + 44), "one dot per profile", 12.5, GRAY)
say(d, (RX0 + FW_ / 2, Y0 + FH_ + 24), "scored and ranked", 14, INK, True)
lx = RX0 + 8
for c, lab in ((SAGE, "strong"), (CORAL, "weak"), (TEAL, "15% sampled for human review")):
    dot(lx, Y0 + FH_ + 44, c, 4.5)
    say(d, (lx + 9, Y0 + FH_ + 44), lab, 12.5, GRAY, False, "lm")
    lx += d.textlength(lab, font=font(12.5)) / S + 30
say(d, (W / 2, 482), "Owned end to end, from scoping with stakeholders to shipping, with a live evaluation loop on real outputs.", 12.5, GRAY)
save(img, "qubottalent.png")
