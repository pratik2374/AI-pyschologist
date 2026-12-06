"""
Figure 2: Dr. Aria Message Processing Pipeline & Longitudinal Memory Flow
Publication-grade IEEE diagram with clean layout, exact metrics, and zero overlaps.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch

matplotlib.rcParams['font.family'] = 'DejaVu Sans'
matplotlib.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Helvetica']

fig, ax = plt.subplots(figsize=(13.5, 10.5), dpi=300)
ax.set_xlim(0, 13.5)
ax.set_ylim(0, 10.5)
ax.axis('off')
fig.patch.set_facecolor('#FDFDFD')

C_USER   = '#1565C0'   # Blue
C_SERVER = '#2E7D32'   # Green
C_AI     = '#6A1B9A'   # Purple
C_ASYNC  = '#E65100'   # Orange
C_DB     = '#BF360C'   # Rust / Red
C_SAFE   = '#C62828'   # Crisis safety layer
C_HEAD   = '#212121'   # Dark Neutral
C_SUB    = '#424242'   # Slate
C_GRAY   = '#546E7A'

def step_box(ax, x, y, w, h, num, title, detail='', color='#2196F3'):
    rect = FancyBboxPatch((x, y), w, h,
                          boxstyle="round,pad=0.08",
                          linewidth=1.4, edgecolor=color,
                          facecolor=color, alpha=0.08)
    ax.add_patch(rect)
    rect_b = FancyBboxPatch((x, y), w, h,
                            boxstyle="round,pad=0.08",
                            linewidth=1.4, edgecolor=color,
                            facecolor='none')
    ax.add_patch(rect_b)

    circle = plt.Circle((x + 0.32, y + h/2), 0.22, color=color, zorder=5)
    ax.add_patch(circle)
    ax.text(x + 0.32, y + h/2, str(num), ha='center', va='center',
            fontsize=9.5, fontweight='bold', color='white', zorder=6)
    
    if detail:
        ax.text(x + 0.72, y + h/2 + 0.12, title, va='center',
                fontsize=9.2, fontweight='bold', color=color)
        ax.text(x + 0.72, y + h/2 - 0.15, detail, va='center',
                fontsize=7.5, color=C_SUB, style='italic')
    else:
        ax.text(x + 0.72, y + h/2, title, va='center',
                fontsize=9.2, fontweight='bold', color=color)

def side_box(ax, x, y, w, h, title, detail='', color='#E65100', border_style='-'):
    rect = FancyBboxPatch((x, y), w, h,
                          boxstyle="round,pad=0.08",
                          linewidth=1.3, edgecolor=color,
                          facecolor=color, alpha=0.08, linestyle=border_style)
    ax.add_patch(rect)
    rect_b = FancyBboxPatch((x, y), w, h,
                            boxstyle="round,pad=0.08",
                            linewidth=1.3, edgecolor=color,
                            facecolor='none', linestyle=border_style)
    ax.add_patch(rect_b)
    
    if detail:
        ax.text(x + w/2, y + h/2 + 0.12, title, ha='center', va='center',
                fontsize=8.5, fontweight='bold', color=color)
        ax.text(x + w/2, y + h/2 - 0.14, detail, ha='center', va='center',
                fontsize=7.2, color=C_SUB, style='italic')
    else:
        ax.text(x + w/2, y + h/2, title, ha='center', va='center',
                fontsize=8.5, fontweight='bold', color=color)

def arrow_down(ax, x, y, length=0.22, color=C_GRAY):
    ax.annotate('', xy=(x, y - length), xytext=(x, y),
                arrowprops=dict(arrowstyle='->', color=color, lw=1.6))

# Title
ax.text(6.75, 10.15, 'Dr. Aria — Message Execution Pipeline & Memory Hierarchy',
        ha='center', fontsize=15, fontweight='bold', color=C_HEAD)
ax.text(6.75, 9.85, 'Synchronous Conversational Pipeline (Left)  ·  Asynchronous Observer & Memory Consolidation (Right)',
        ha='center', fontsize=8.5, color=C_SUB)

# Synchronous Pipeline Steps (Left column)
steps = [
    (C_USER,   1, 'User Ingestion & Client Dispatch',      'Natural language or Hinglish input via Next.js chatroom'),
    (C_SERVER, 2, 'JWT Validation & Rate Limiting',        'middleware/auth.js verifies secure HTTP-only session cookie'),
    (C_SERVER, 3, 'Context Builder Aggregation',           'Assembles sliding verbatim turns + chapters + dynamic profile'),
    (C_AI,     4, '4-Section Lean Prompt Assembly',        'CORE · CULTURE · EXAMPLES · SAFETY + memory blocks + 1-line reminder'),
    (C_SAFE,   5, 'Pre-Reply Risk Assessment',             'Regex screen; on hit or active episode, classifier → level 0–4 → protocol'),
    (C_AI,     6, 'GPT-4o Streaming Generation',          'Per-turn safety note appended last; SSE stream (+ chip/banner event)'),
    (C_USER,   7, 'Client Manuscript Interface Render',    'Streams floating cursive text into private diary canvas'),
    (C_DB,     8, 'AES-256-GCM Encrypted Persistence',     'Ciphertext payload (iv:tag:data) saved to MongoDB collection'),
]

y_start = 9.15
step_h  = 0.50
gap     = 0.24
x_left  = 0.5
col_w   = 7.0

for i, (color, num, title, detail) in enumerate(steps):
    y = y_start - i * (step_h + gap)
    step_box(ax, x_left, y, col_w, step_h, num, title, detail, color)
    if i < len(steps) - 1:
        arrow_down(ax, x_left + col_w / 2, y, length=gap, color=C_GRAY)

# Async Observer Pipeline (Right column)
rect_async = FancyBboxPatch((8.1, 3.85), 4.9, 5.55,
                            boxstyle="round,pad=0.1",
                            linewidth=1.3, edgecolor=C_ASYNC,
                            facecolor=C_ASYNC, alpha=0.03, linestyle='--')
ax.add_patch(rect_async)
ax.text(10.55, 9.15, 'Asynchronous Clinical Observer Engine', ha='center', fontsize=9.5,
        fontweight='bold', color=C_ASYNC)

async_boxes = [
    (8.3, 8.25, 4.5, 0.65, 'Silent Observer Trigger', 'Every 3 user turns (messageCount % 3 == 0) or level > 0'),
    (8.3, 7.20, 4.5, 0.65, 'GPT-4o-mini Structured Audit', 'Extracts emotion score (0-10), themes & ideation'),
    (8.3, 6.15, 4.5, 0.65, 'Crisis Catch-up Audit', 'CrisisFlag (level ≥ 2) only if no flag in current episode'),
    (8.3, 5.10, 4.5, 0.65, 'Longitudinal Profile Synthesis', 'On 1st observer run, then every 2nd (~6 user messages)'),
    (8.3, 4.05, 4.5, 0.65, 'Chapter Compression Task', 'Every Mode A turn: >40 unarchived → oldest 20 summarized'),
]

for bx, by, bw, bh, bt, bd in async_boxes:
    side_box(ax, bx, by, bw, bh, bt, bd, C_ASYNC)

# Internal arrows for async branch
for by in [8.25, 7.20, 6.15, 5.10]:
    arrow_down(ax, 10.55, by, length=0.40, color=C_ASYNC)

# Arrow from Step 7 to Async Trigger
ax.annotate('', xy=(8.3, 8.57), xytext=(7.5, 4.22),
            arrowprops=dict(arrowstyle='->', color=C_ASYNC, lw=1.6, linestyle='dashed',
                            connectionstyle='arc3,rad=-0.35'))
ax.text(8.05, 6.2, 'Asynchronous\nTrigger (Non-blocking)', ha='center', fontsize=7.2,
        color=C_ASYNC, style='italic', backgroundcolor='#FDFDFD')

# Memory Hierarchy Section (Bottom Left / Center)
ax.text(0.5, 3.25, 'Three-Tier Hierarchical Longitudinal Memory System:',
        fontsize=9.2, fontweight='bold', color=C_HEAD)

tier_boxes = [
    (0.5, 2.35, 3.8, 0.72, 'Tier 1: Verbatim History', 'Up to 60 most recent unarchived messages\nProvides immediate conversational coherence', '#1565C0'),
    (4.6, 2.35, 3.8, 0.72, 'Tier 2: Chapter Summaries', '>40 unarchived: oldest 20 summarized (GPT-4o-mini)\nArchived only after the summary is saved', '#2E7D32'),
    (8.7, 2.35, 4.3, 0.72, 'Tier 3: Longitudinal Profile', 'Synthesized on 1st observer run, then every 2nd\nTracks core themes, defense mechanisms & clinical trajectory', '#6A1B9A'),
]
for bx, by, bw, bh, bt, bd, bc in tier_boxes:
    side_box(ax, bx, by, bw, bh, bt, bd, bc)

# Feedback loop from Memory Hierarchy into Step 3 (Context Builder)
ax.annotate('', xy=(0.42, 7.92), xytext=(0.42, 2.95),
            arrowprops=dict(arrowstyle='->', color='#0288D1', lw=1.5, linestyle='dotted',
                            connectionstyle='bar,fraction=-0.06'))
ax.text(0.15, 5.3, 'Context\nInjection\nLoop', ha='center', fontsize=7.2,
        color='#0288D1', style='italic', backgroundcolor='#FDFDFD')

# Measured Empirical Performance Callout Box (Bottom)
perf = FancyBboxPatch((0.5, 0.55), 12.5, 1.45,
                       boxstyle="round,pad=0.1",
                       linewidth=1.3, edgecolor='#37474F',
                       facecolor='#ECEFF1', alpha=0.7)
ax.add_patch(perf)
ax.text(6.75, 1.68, 'Empirical System Performance Benchmarks (GPT-4o, measured before the prompt and safety revisions)',
        ha='center', fontsize=9.2, fontweight='bold', color='#263238')

stats = [
    ('Median TTFT', '2,316 ms', 0.8),
    ('Streaming Speed', '18.0 tokens/s', 3.3),
    ('Median Response', '52 tokens/turn', 5.9),
    ('Observer Overhead', '1,185 ms (Async)', 8.5),
    ('Crypto Overhead', '< 1 ms / msg', 11.2),
]
for label, val, lx in stats:
    ax.text(lx + 0.1, 1.25, label, fontsize=7.6, color='#546E7A', va='center')
    ax.text(lx + 0.1, 0.95, val, fontsize=8.8, fontweight='bold', color='#212121', va='center')

ax.text(6.75, 0.68,
        'Evaluated across 21 live sessions. Total response time median: 3,041 ms. Crypto: AES-256-GCM authenticated AEAD.',
        ha='center', fontsize=7.2, color='#455A64', style='italic')

ax.text(13.0, 0.15, 'Fig. 2', ha='right', fontsize=8.5, color='#78909C', style='italic')

plt.tight_layout()
plt.savefig('Figure2_Conversation_Flow.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
plt.savefig('Figure2_Conversation_Flow.svg', format='svg', bbox_inches='tight', facecolor=fig.get_facecolor())
print("Saved clean: Figure2_Conversation_Flow.png / .svg")
