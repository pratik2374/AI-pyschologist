"""Figures for the IEEE paper, drawn at their printed size.

Run:  python make_figures.py   (writes fig*.pdf for LaTeX and fig*.png for previews)

IEEE two-column layout: one column = 3.5 in, full width = 7.16 in. Text is set at
6.5-8 pt *at printed size*, fonts are embedded as TrueType (PDF eXpress rejects Type 3),
and the palette stays readable in grayscale.
"""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch

matplotlib.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 7,
    "pdf.fonttype": 42,
    "ps.fonttype": 42,
})

OUT = Path(__file__).parent
INK = "#222222"
MUTED = "#555555"
FILL = {
    "client": "#E6EEF6",
    "server": "#EEF3EA",
    "safety": "#F7E6E1",
    "store": "#F4EEDF",
    "external": "#ECE9F3",
    "plain": "#FFFFFF",
    "group": "#F7F7F7",
}


def canvas(width, height):
    fig = plt.figure(figsize=(width, height))
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, width)
    ax.set_ylim(0, height)
    ax.axis("off")
    return fig, ax


def box(ax, x, y, w, h, title, sub=None, kind="plain", bold=True, size=7, dashed=False, align="center"):
    ax.add_patch(FancyBboxPatch(
        (x, y), w, h, boxstyle="round,pad=0,rounding_size=0.04",
        linewidth=0.7, edgecolor=INK, facecolor=FILL[kind], linestyle="--" if dashed else "-"))
    tx = x + w / 2 if align == "center" else x + 0.06
    if sub:
        ax.text(tx, y + h * 0.64, title, ha=align, va="center", fontsize=size,
                fontweight="bold" if bold else "normal", color=INK)
        ax.text(tx, y + h * 0.30, sub, ha=align, va="center", fontsize=size - 1, color=MUTED, linespacing=1.15)
    else:
        ax.text(tx, y + h / 2, title, ha=align, va="center", fontsize=size,
                fontweight="bold" if bold else "normal", color=INK, linespacing=1.15)


def group(ax, x, y, w, h, label):
    ax.add_patch(FancyBboxPatch(
        (x, y), w, h, boxstyle="round,pad=0,rounding_size=0.05",
        linewidth=0.6, edgecolor="#888888", facecolor=FILL["group"], linestyle=(0, (3, 2))))
    ax.text(x + 0.07, y + h - 0.07, label, ha="left", va="top", fontsize=7, fontweight="bold", color=INK)


def arrow(ax, start, end, label=None, both=False, offset=(0, 0.07), dashed=False, rad=0.0):
    ax.add_patch(FancyArrowPatch(
        start, end, arrowstyle="<|-|>" if both else "-|>", mutation_scale=6,
        linewidth=0.7, color=INK, linestyle="--" if dashed else "-",
        connectionstyle=f"arc3,rad={rad}", shrinkA=0, shrinkB=0))
    if label:
        mx, my = (start[0] + end[0]) / 2 + offset[0], (start[1] + end[1]) / 2 + offset[1]
        ax.text(mx, my, label, ha="center", va="bottom", fontsize=6, color=MUTED,
                bbox=dict(facecolor="white", edgecolor="none", pad=0.6))


def save(fig, name):
    fig.savefig(OUT / f"{name}.pdf")
    fig.savefig(OUT / f"{name}.png", dpi=300)
    plt.close(fig)


# ── Fig. 1: system architecture (full width) ───────────────────────────────────
def fig_architecture():
    W, H = 7.16, 2.75
    fig, ax = canvas(W, H)

    group(ax, 0.05, 0.10, 1.55, 2.55, "Browser")
    box(ax, 0.15, 1.45, 1.35, 0.85, "Next.js client", "chat, profile, reflections,\nconsent, Get help now", "client")
    box(ax, 0.15, 0.25, 1.35, 0.85, "Device store", "IndexedDB, AES-256-GCM,\nnon-extractable key\n(private mode only)", "client")
    arrow(ax, (0.825, 1.45), (0.825, 1.10), both=True)

    group(ax, 1.95, 0.10, 3.30, 2.55, "API server (Node.js, Express)")
    box(ax, 2.05, 1.78, 1.00, 0.55, "Auth & consent", "JWT cookie,\nconsent version", "server")
    box(ax, 3.15, 1.78, 1.00, 0.55, "Crisis layer", "screen, classifier,\nlevel policy", "safety")
    box(ax, 4.25, 1.78, 0.90, 0.55, "Prompt\nassembler", None, "server")
    box(ax, 2.05, 1.03, 1.55, 0.55, "Memory", "recent window, chapters,\nprofile, weekly summary", "server")
    box(ax, 3.70, 1.03, 1.45, 0.55, "Vault", "per-user key, AES-256-GCM,\nowner-bound, fail closed", "store")
    box(ax, 2.05, 0.25, 3.10, 0.58, "Background workers",
        "observer (every 3rd message or flagged turn) · chapter compression ·\nprofile synthesis · weekly reflections (hourly catch-up)", "server")
    arrow(ax, (3.05, 2.055), (3.15, 2.055))
    arrow(ax, (4.15, 2.055), (4.25, 2.055))
    arrow(ax, (3.10, 1.58), (4.50, 1.78), rad=-0.0)

    group(ax, 5.60, 0.10, 1.51, 2.55, "External services")
    box(ax, 5.70, 1.78, 1.31, 0.55, "OpenAI API", "main model: replies\nfast model: classifier, notes", "external")
    box(ax, 5.70, 1.03, 1.31, 0.55, "MongoDB Atlas", "sealed text; levels,\nscores, dates in clear", "store")
    box(ax, 5.70, 0.25, 1.31, 0.58, "Resend email", "OTP, reset link,\nnotice-only reflection mail", "external")

    arrow(ax, (1.50, 1.95), (2.05, 2.055), "HTTPS / SSE", both=True)
    arrow(ax, (5.15, 2.055), (5.70, 2.055), both=True)
    arrow(ax, (5.15, 1.305), (5.70, 1.305), both=True)
    arrow(ax, (5.15, 0.54), (5.70, 0.54))
    save(fig, "fig1_architecture")


# ── Fig. 2: one message, end to end (full width) ───────────────────────────────
def fig_pipeline():
    W, H = 7.16, 2.45
    fig, ax = canvas(W, H)
    y, h, w = 1.30, 0.80, 0.98
    xs = [0.05, 1.07, 2.09, 3.11, 4.13, 5.15, 6.17]
    steps = [
        ("1  Auth &\nconsent", "403 if consent\nis out of date", "server"),
        ("2  Lexical\nscreen", "English, Hinglish,\nDevanagari, means", "safety"),
        ("3  Risk\nclassifier", "fast model, last 6\nmsgs, 3 s, fail-safe", "safety"),
        ("4  Level\npolicy", "rules map signals\nto levels 0-4", "safety"),
        ("5  Prompt\nassembly", "safety note\nappended last", "server"),
        ("6  Streamed\nreply", "main model,\nServer-Sent Events", "external"),
        ("7  Store", "Mode A: sealed\nMode B: device only", "store"),
    ]
    for x, (title, sub, kind) in zip(xs, steps):
        box(ax, x, y, w, h, title, sub, kind, size=7)
    for a, b in zip(xs, xs[1:]):
        arrow(ax, (a + w, y + h / 2), (b, y + h / 2))

    ax.text(2.08, y + h + 0.05, "step 3 runs on a screen hit or any turn within a 6 h episode;\notherwise the level is 0 and the turn goes to step 5",
            ha="center", va="bottom", fontsize=6, color=MUTED)

    box(ax, 3.11, 0.18, 1.98, 0.62, "UI notice to the client",
        "level 2-3 or helper mode: quiet helpline chip\nlevel 4: banner + ask-first trusted person", "safety", size=7)
    arrow(ax, (3.60, y), (3.60, 0.80))
    box(ax, 5.40, 0.18, 1.75, 0.62, "After the stream closes",
        "observer: every 3rd msg or level > 0\ncompression: > 40 unsummarised", "server", size=7)
    arrow(ax, (6.66, y), (6.66, 0.80))
    box(ax, 0.05, 0.18, 2.85, 0.62, "Invariants at every level",
        "the conversation is never ended, locked or replaced;\nno method or means information is ever given", "plain", size=7, dashed=True)
    save(fig, "fig2_pipeline")


# ── Fig. 3: memory and prompt layout (one column) ─────────────────────────────
def fig_memory():
    W, H = 3.5, 3.05
    fig, ax = canvas(W, H)
    rows = [
        ("Static prefix (cached)", "CORE · CULTURE · EXAMPLES · SAFETY (≈ 2.2k tokens)", "server"),
        ("Long-term profile", "rebuilt from the 10 latest observations", "store"),
        ("Chapter summaries (≤ 8)", "oldest 20 messages folded when > 40 wait", "store"),
        ("Weekly summary", "2-3 sentences from the last reflection", "store"),
        ("Situational note", "new session after a gap or a crisis", "plain"),
        ("Reminder (1 line)", "answer first · ≤ 1 question · plain words", "plain"),
        ("Per-turn safety note", "only when the turn is flagged; always last", "safety"),
    ]
    x, w, h, gap = 0.05, 2.05, 0.36, 0.05
    top = H - 0.08
    for i, (title, sub, kind) in enumerate(rows):
        yy = top - (i + 1) * h - i * gap
        box(ax, x, yy, w, h, title, sub, kind, size=6.5)
    ax.text(x + w / 2, 0.06, "system prompt, in order", ha="center", va="bottom", fontsize=6.5, color=MUTED, style="italic")

    box(ax, 2.30, 1.55, 1.15, 1.35, "Recent window", "≤ 60 messages,\nverbatim,\nsent as chat\nturns after\nthe system\nprompt", "client", size=6.5)
    box(ax, 2.30, 0.35, 1.15, 0.95, "Archived only\nafter the\nchapter is saved", None, "plain", bold=False, size=6.5)
    arrow(ax, (2.875, 1.55), (2.875, 1.30))
    save(fig, "fig3_memory")


# ── Fig. 4: storage modes (full width) ─────────────────────────────────────────
def fig_storage():
    W, H = 7.16, 2.30
    fig, ax = canvas(W, H)

    group(ax, 0.05, 0.08, 3.45, 2.15, "Mode A: continuous thread (server remembers)")
    box(ax, 0.15, 1.35, 0.95, 0.58, "Browser", "plain text\nover TLS", "client")
    box(ax, 1.30, 1.35, 1.05, 0.58, "Vault", "unwraps the\nuser key in RAM", "store")
    box(ax, 2.55, 1.35, 0.85, 0.58, "MongoDB", "v1 ciphertext,\nAAD = user id", "store")
    arrow(ax, (1.10, 1.64), (1.30, 1.64), both=True)
    arrow(ax, (2.35, 1.64), (2.55, 1.64), both=True)
    box(ax, 0.15, 0.20, 3.25, 0.95, "Sealed: messages, chapters, profile text, observations,\ncrisis notes, reflections, trusted person",
        "Clear: levels, scores, dates (needed for queries)\nMaster key (env) wraps each user key · no plaintext fallback",
        "plain", bold=False, size=6.5)

    group(ax, 3.66, 0.08, 3.45, 2.15, "Mode B: private (device remembers)")
    box(ax, 3.76, 1.35, 1.10, 0.58, "Browser", "history sealed in\nIndexedDB", "client")
    box(ax, 5.06, 1.35, 1.00, 0.58, "API server", "uses context in\nRAM only", "server")
    box(ax, 6.26, 1.35, 0.75, 0.58, "MongoDB", "level, type,\ntime only", "store")
    arrow(ax, (4.86, 1.75), (5.06, 1.75))
    ax.text(4.96, 1.30, "recent turns sent with each request", ha="center", va="top", fontsize=6, color=MUTED)
    arrow(ax, (5.06, 1.50), (4.86, 1.50))
    arrow(ax, (6.06, 1.64), (6.26, 1.64))
    box(ax, 3.76, 0.20, 3.25, 0.95, "Server keeps no message content and no profile",
        "Chapter summaries: POST /chat/summarize, returned, not stored\nBackup file: PBKDF2-SHA256 (600k) + AES-GCM\nTrusted person kept on the device",
        "plain", bold=False, size=6.5)
    save(fig, "fig4_storage")


if __name__ == "__main__":
    fig_architecture()
    fig_pipeline()
    fig_memory()
    fig_storage()
    print("figures written to", OUT)
