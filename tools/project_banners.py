# Draws the LegalMind and QubotTalent project banners (1100x500): white explainer figures in the same
# soft palette as the JAX attention diagram, each showing how its project works.
#   LegalMind: a rank-fusion chart. Provisions flow from the BM25 and dense rankings into the fused RRF list.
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

# ---------------- LegalMind: two rankings fused with reciprocal rank fusion ----------------
img, d = canvas("LegalMind: two rankers, one fused answer",
                "Hybrid retrieval over the Canada Business Corporations Act, with every citation checked.")
COLOR = {"s. 122(1)": PEACH, "s. 122(2)": BLUE, "s. 120(1)": LAVENDER, "s. 124(1)": SAGE, "s. 241(2)": CORAL, "s. 105(1)": LIGHT}
NOTE = {"s. 122(1)": "duty of care", "s. 122(2)": "duty to comply", "s. 120(1)": "disclosure of interest",
        "s. 124(1)": "indemnification", "s. 241(2)": "oppression remedy"}
bm25 = ["s. 122(2)", "s. 122(1)", "s. 120(1)", "s. 124(1)", "s. 105(1)"]
dense = ["s. 122(1)", "s. 120(1)", "s. 122(2)", "s. 241(2)", "s. 124(1)"]
rrf = {}
for ranking in (bm25, dense):                # reciprocal rank fusion, k = 60
    for r, p in enumerate(ranking, 1):
        rrf[p] = rrf.get(p, 0) + 1 / (60 + r)
fused = sorted(rrf, key=rrf.get, reverse=True)[:5]

# the example question
qw = 470
d.rounded_rectangle(P(550 - qw / 2, 80, 550 + qw / 2, 114), 17 * S, fill=(255, 246, 230), outline=(226, 205, 168), width=S)
say(d, (550, 97), "“What duties do directors owe the corporation?”", 14, INK)

TOP, STEP, CH = 176, 46, 32                  # first row, row spacing, chip height
LX, MX, RX = 150, 550, 950                   # BM25 column, fused column, dense column
CW, FW = 110, 230                            # side chip width, fused chip width
say(d, (LX, 140), "BM25", 15, INK, True); say(d, (LX, 158), "keyword ranking", 12, GRAY)
say(d, (RX, 140), "dense", 15, INK, True); say(d, (RX, 158), "embedding ranking", 12, GRAY)
say(d, (MX, 140), "fused (RRF)", 15, INK, True); say(d, (MX, 158), "score = Σ 1 / (k + rank)", 12, GRAY)
row_y = lambda i: TOP + i * STEP + CH / 2

for i, p in enumerate(bm25):                 # flows: BM25 -> fused, dense -> fused
    if p in fused: bezier(d, (LX + CW / 2, row_y(i)), (MX - FW / 2, row_y(fused.index(p))), mix(COLOR[p], 0.15))
for i, p in enumerate(dense):
    if p in fused: bezier(d, (RX - CW / 2, row_y(i)), (MX + FW / 2, row_y(fused.index(p))), mix(COLOR[p], 0.15))

def chip(cx, i, p, w, wide=False):
    y = TOP + i * STEP
    c = COLOR[p]
    d.rounded_rectangle(P(cx - w / 2, y, cx + w / 2, y + CH), 9 * S, fill=mix(c, 0.55), outline=c, width=2 * S)
    if wide:
        say(d, (cx - w / 2 + 14, y + CH / 2), f"{i + 1}", 13, GRAY, True, "lm")
        say(d, (cx - w / 2 + 34, y + CH / 2), p, 13.5, INK, True, "lm")
        say(d, (cx + w / 2 - 12, y + CH / 2), NOTE[p], 12, GRAY, False, "rm")
    else:
        say(d, (cx, y + CH / 2), p, 13.5, INK if p in fused else GRAY, True)

for i, p in enumerate(bm25): chip(LX, i, p, CW)
for i, p in enumerate(dense): chip(RX, i, p, CW)
for i, p in enumerate(fused): chip(MX, i, p, FW, wide=True)
say(d, (LX, TOP + 5 * STEP + 2), "lowest fused score: dropped", 11.5, GRAY)

# the answer, built from the top fused provisions
arrow(d, (MX, TOP + 5 * STEP - 8), (MX, 418))
d.rounded_rectangle(P(MX - 270, 420, MX + 270, 452), 16 * S, fill=(236, 246, 239), outline=SAGE, width=2 * S)
s1, s2, ok = "answer cites s. 122(1)(a) and (b)", "every citation was retrieved", (52, 96, 66)
w1, w2 = (d.textlength(t, font=font(13, True)) / S for t in (s1, s2))
x = MX - (w1 + 44 + w2) / 2
say(d, (x, 436), s1, 13, ok, True, "lm")
d.line(P(x + w1 + 18, 436, x + w1 + 23, 441, x + w1 + 33, 430), fill=ok, width=int(2.5 * S), joint="curve")   # a drawn check mark
say(d, (x + w1 + 44, 436), s2, 13, ok, True, "lm")
say(d, (W / 2, 482), "On the labelled evaluation set, hybrid retrieval raised hit@3 from 0.65 to 0.96 and MRR from 0.61 to 0.82.", 12.5, GRAY)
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
