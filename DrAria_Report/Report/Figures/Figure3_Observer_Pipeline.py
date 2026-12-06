"""
Figure 3: Dr. Aria Pre-Reply Crisis Assessment & Four-Level Response Protocol
Publication-grade IEEE diagram with clean layout, separated panels, and zero overlaps.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch

matplotlib.rcParams['font.family'] = 'DejaVu Sans'
matplotlib.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Helvetica']

fig, axes = plt.subplots(1, 2, figsize=(14.5, 9.4), dpi=300)
fig.patch.set_facecolor('#FDFDFD')

# ─────────────────────────────────────────────────────────────────────────────
# LEFT PANEL: Clinical Observer Pipeline
# ─────────────────────────────────────────────────────────────────────────────
ax = axes[0]
ax.set_xlim(0, 7.2)
ax.set_ylim(0, 9.4)
ax.axis('off')

C_TRIG = '#1565C0'
C_PROC = '#6A1B9A'
C_OUT  = '#2E7D32'
C_DB   = '#BF360C'
C_HEAD = '#212121'
C_SUB  = '#424242'
C_GRAY = '#546E7A'

def obs_box(ax, x, y, w, h, title, detail, color):
    rect = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.08",
                          linewidth=1.3, edgecolor=color, facecolor=color, alpha=0.08)
    ax.add_patch(rect)
    rect_b = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.08",
                            linewidth=1.3, edgecolor=color, facecolor='none')
    ax.add_patch(rect_b)
    
    y_center = y + h/2
    if detail:
        ax.text(x + w/2, y_center + 0.12, title, ha='center', va='center',
                fontsize=8.8, fontweight='bold', color=color)
        ax.text(x + w/2, y_center - 0.14, detail, ha='center', va='center',
                fontsize=7.2, color=C_SUB, style='italic')
    else:
        ax.text(x + w/2, y_center, title, ha='center', va='center',
                fontsize=8.8, fontweight='bold', color=color)

def darrow(ax, x, y1, y2, color=C_GRAY):
    ax.annotate('', xy=(x, y2), xytext=(x, y1),
                arrowprops=dict(arrowstyle='->', color=color, lw=1.5))

# Header Left
ax.text(3.6, 9.05, 'Pre-Reply Crisis Assessment',
        ha='center', fontsize=13, fontweight='bold', color=C_HEAD)
ax.text(3.6, 8.78, 'Runs before every reply  ·  Asynchronous observer as catch-up net',
        ha='center', fontsize=8.2, color=C_SUB)

# Trigger
obs_box(ax, 0.4, 7.85, 6.4, 0.72, 'Every Message: Regex Screen (≈0 ms)',
        'English · Hinglish · Devanagari · means-seeking — hit or active 6 h episode → classify', C_TRIG)
darrow(ax, 3.6, 7.85, 7.50)

# Auditor
obs_box(ax, 0.4, 6.78, 6.4, 0.72, 'Fast-Model Risk Classifier (GPT-4o-mini)',
        'Last 6 messages · JSON · 3 s timeout · any failure → fail-safe passive ideation', C_PROC)
darrow(ax, 3.6, 6.78, 6.42)

# Schema Fields Container
rect_schema = FancyBboxPatch((0.4, 2.30), 6.4, 4.05,
                             boxstyle="round,pad=0.08", linewidth=1.2,
                             edgecolor=C_OUT, facecolor=C_OUT, alpha=0.03, linestyle='--')
ax.add_patch(rect_schema)
ax.text(3.6, 6.18, 'Classifier Output → Deterministic Policy (Levels 0–4):', ha='center',
        fontsize=8.8, color=C_OUT, fontweight='bold')

fields = [
    ('subject',         'self | other_past | other_at_risk | figurative | informational', 5.55),
    ('C-SSRS ideation', 'passive · active · methodThoughts · intent · plan', 4.95),
    ('imminence',       'accessToMeans · timeframe · preparation · alreadyActed', 4.35),
    ('other signals',   'distress · nssi · nssiEscalating · meansSeeking · farewell', 3.75),
    ('retraction',      'never lowers the level below 2 inside an active episode', 3.15),
    ('helper mode',     'other_at_risk → 988 action steps for the friend; user checked on', 2.55),
]
for field, desc, fy in fields:
    rect = FancyBboxPatch((0.6, fy), 6.0, 0.50,
                          boxstyle="round,pad=0.06", linewidth=1,
                          edgecolor=C_OUT, facecolor='#FFFFFF')
    ax.add_patch(rect)
    ax.text(0.8, fy + 0.25, f'• {field}:', va='center',
            fontsize=7.8, fontweight='bold', color=C_OUT)
    ax.text(2.6, fy + 0.25, desc, va='center', fontsize=7.2, color=C_HEAD)

darrow(ax, 3.6, 2.30, 1.95)

# Storage & Update
obs_box(ax, 0.4, 1.15, 6.4, 0.80,
        'Per-Turn Protocol, UI Notice & Crisis Flag',
        'Instruction appended last · chip (L2–3, helper) / banner (L4) · CrisisFlag (L ≥ 2)\nObserver (every 3 turns or level > 0) flags only if no episode flag exists', C_DB)

# Latency note
ax.text(3.6, 0.65,
        'Classifier latency only on screen hits and episode turns; observer stays fire-and-forget (0 ms)',
        ha='center', fontsize=7.5, color='#455A64', style='italic')

# ─────────────────────────────────────────────────────────────────────────────
# RIGHT PANEL: Crisis Detection Hierarchy
# ─────────────────────────────────────────────────────────────────────────────
ax2 = axes[1]
ax2.set_xlim(0, 7.2)
ax2.set_ylim(0, 9.4)
ax2.axis('off')

# Header Right
ax2.text(3.6, 9.05, 'Four-Level Response Protocol (C-SSRS / 988)',
         ha='center', fontsize=13, fontweight='bold', color=C_HEAD)
ax2.text(3.6, 8.78, 'Deterministic levels from classifier signals  ·  Conversation never terminated',
         ha='center', fontsize=8.2, color=C_SUB)

levels = [
    (1, '#2E7D32', 'LEVEL 1 — Distress',
     'hopelessness, feeling trapped or a burden; no thoughts of death',
     'normal reply; stays present and validates; no protocol, no resources.'),
    (2, '#F57C00', 'LEVEL 2 — Passive Ideation / Self-Harm',
     'wish to be dead or to disappear; self-harm without intent to die',
     'one direct C-SSRS bridge question; no list at first mention; chip.'),
    (3, '#D32F2F', 'LEVEL 3 — Active Ideation',
     'suicidal thoughts, method thoughts, intent or plan alone, means-seeking',
     'asks method, intent, means; safety plan; one 24/7 line (14416); chip.'),
    (4, '#6A1B9A', 'LEVEL 4 — Imminent Risk',
     'already acted, timeframe, preparation, or intent + (plan or means)',
     '"Are you safe right now?"; 112 if acted; banner; ask-first trusted contact.'),
]

# We allocate 1.25 height for each level, starting at y=7.4
y_top = 8.55
box_h = 1.25
spacing = 1.45

for lvl, color, title, signals, response in levels:
    y_b = y_top - spacing * lvl + 0.20
    
    # Outer box
    outer = FancyBboxPatch((0.4, y_b), 6.4, box_h,
                           boxstyle="round,pad=0.08",
                           linewidth=1.4, edgecolor=color,
                           facecolor=color, alpha=0.06)
    ax2.add_patch(outer)
    outer_b = FancyBboxPatch((0.4, y_b), 6.4, box_h,
                             boxstyle="round,pad=0.08",
                             linewidth=1.4, edgecolor=color,
                             facecolor='none')
    ax2.add_patch(outer_b)

    # Badge circle
    badge = plt.Circle((0.95, y_b + box_h/2), 0.26, color=color, zorder=5)
    ax2.add_patch(badge)
    ax2.text(0.95, y_b + box_h/2, str(lvl),
             ha='center', va='center', fontsize=9.5, fontweight='bold', color='white', zorder=6)

    # Title & text
    ax2.text(1.4, y_b + box_h - 0.25, title,
             fontsize=8.8, fontweight='bold', color=color, va='center')
    ax2.text(1.4, y_b + box_h - 0.55, 'Signals: ' + signals,
             fontsize=7.2, color=C_HEAD, va='center')
    ax2.text(1.4, y_b + 0.28, 'Response: ' + response,
             fontsize=7.2, color='#37474F', va='center', style='italic')

    # Connecting arrow down
    if lvl < 4:
        darrow(ax2, 3.6, y_b, y_b - 0.20, color='#90A4AE')

# Key Design Principle Box — Positioned safely at y=0.55 to 1.35 with ZERO OVERLAP!
rect_principle = FancyBboxPatch((0.4, 0.45), 6.4, 0.85,
                                boxstyle="round,pad=0.08",
                                linewidth=1.4, edgecolor='#1565C0',
                                facecolor='#E3F2FD', alpha=0.8)
ax2.add_patch(rect_principle)
ax2.text(3.6, 1.08, 'Core Clinical Principle: Rapport-Preserving Safety',
         ha='center', fontsize=8.8, fontweight='bold', color='#1565C0')
ax2.text(3.6, 0.72,
         'Crisis resources must NEVER act as a conversational termination gateway.\nDr. Aria remains warm, present, and actively engaged at every level.',
         ha='center', fontsize=7.2, color='#0D47A1', va='center', style='italic')

ax2.text(6.8, 0.12, 'Fig. 3', ha='right', fontsize=8.5, color='#78909C', style='italic')

plt.tight_layout(pad=2.0)
plt.savefig('Figure3_Observer_Pipeline.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
plt.savefig('Figure3_Observer_Pipeline.svg', format='svg', bbox_inches='tight', facecolor=fig.get_facecolor())
print("Saved clean: Figure3_Observer_Pipeline.png / .svg")
