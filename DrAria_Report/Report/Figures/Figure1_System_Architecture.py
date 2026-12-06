"""
Figure 1: Dr. Aria System Architecture
Publication-grade IEEE diagram with clean layout and zero overlaps.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch

matplotlib.rcParams['font.family'] = 'DejaVu Sans'
matplotlib.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Helvetica']

fig, ax = plt.subplots(figsize=(14, 9.2), dpi=300)
ax.set_xlim(0, 14)
ax.set_ylim(0, 9.2)
ax.axis('off')
fig.patch.set_facecolor('#FDFDFD')

# Palette
C_FRONT  = '#1E88E5'   # Blue
C_BACK   = '#2E7D32'   # Green
C_AI     = '#6A1B9A'   # Purple
C_DB     = '#D84315'   # Deep Orange
C_EXT    = '#C2185B'   # Magenta / Red
C_HEAD   = '#212121'   # Dark Neutral
C_SUB    = '#424242'   # Muted
C_ARROW  = '#455A64'   # Steel Gray

def box(ax, x, y, w, h, label, sublabel='', color='#1E88E5', fontsize=9.5, face_alpha=0.08, border_style='-'):
    rect = FancyBboxPatch((x, y), w, h,
                          boxstyle="round,pad=0.08",
                          linewidth=1.4, edgecolor=color,
                          facecolor=color, alpha=face_alpha, linestyle=border_style)
    ax.add_patch(rect)
    # Border stroke
    rect_border = FancyBboxPatch((x, y), w, h,
                                 boxstyle="round,pad=0.08",
                                 linewidth=1.4, edgecolor=color,
                                 facecolor='none', linestyle=border_style)
    ax.add_patch(rect_border)
    
    y_center = y + h/2
    if sublabel:
        ax.text(x + w/2, y_center + 0.13, label, ha='center', va='center',
                fontsize=fontsize, fontweight='bold', color=color)
        ax.text(x + w/2, y_center - 0.16, sublabel, ha='center', va='center',
                fontsize=7.2, color=C_SUB, style='italic')
    else:
        ax.text(x + w/2, y_center, label, ha='center', va='center',
                fontsize=fontsize, fontweight='bold', color=color)

def arrow(ax, x1, y1, x2, y2, color=C_ARROW, style='->', lw=1.5, ls='-'):
    ax.annotate('', xy=(x2, y2), xytext=(x1, y1),
                arrowprops=dict(arrowstyle=style, color=color, lw=lw, linestyle=ls))

def label_arrow(ax, x, y, text, color=C_ARROW, fontsize=7.2):
    ax.text(x, y, text, ha='center', va='center', fontsize=fontsize,
            color=color, style='italic', backgroundcolor='#FDFDFD')

# Title
ax.text(7.0, 8.85, 'Dr. Aria — System Architecture Overview',
        ha='center', va='center', fontsize=15, fontweight='bold', color=C_HEAD)
ax.text(7.0, 8.58, 'Client Tier  ·  Backend API Gateway  ·  AI Orchestration Layer  ·  Encrypted Persistence',
        ha='center', va='center', fontsize=8.5, color=C_SUB)

# TIER 1: Frontend
box(ax, 0.5, 6.9, 3.0, 1.25, 'Frontend Client Tier', 'Next.js 16 · React 19 · TypeScript 5\nTailwind CSS · SSE Receiver\nDual-Mode Storage (Mode A/B)', C_FRONT, 9.5)

# TIER 2: Backend API
box(ax, 0.5, 4.9, 3.0, 1.35, 'Backend API Gateway', 'Node.js 22 LTS · Express 5\nJWT Auth · Helmet · Rate Limiting\nCrypto Engine (AES-256-GCM)\nWeekly Cron Daemon', C_BACK, 9.5)

# Client -> Server
arrow(ax, 2.0, 6.9, 2.0, 6.25)
label_arrow(ax, 2.0, 6.57, 'REST & SSE Stream')

# TIER 3: AI Orchestration Layer Container
rect_ai = FancyBboxPatch((3.8, 4.75), 6.6, 3.4,
                          boxstyle="round,pad=0.1",
                          linewidth=1.4, edgecolor=C_AI,
                          facecolor=C_AI, alpha=0.04, linestyle='--')
ax.add_patch(rect_ai)
ax.text(7.1, 7.95, 'AI Orchestration & Clinical Engine', ha='center', fontsize=10,
        fontweight='bold', color=C_AI)

# Modules inside AI Orchestration Layer (2 rows)
ai_modules_r1 = [
    (4.0, 7.0, 1.35, 0.72, 'Context\nBuilder', '3-Tier Assembly'),
    (5.6, 7.0, 1.35, 0.72, 'Prompt\nAssembler', '4-Section Prompt'),
    (7.2, 7.0, 1.35, 0.72, 'Crisis Safety\nLayer', 'Pre-Reply Check'),
    (8.8, 7.0, 1.35, 0.72, 'GPT-4o\nStreaming', 'SSE Token Pipe'),
]
ai_modules_r2 = [
    (4.0, 5.85, 1.9, 0.72, 'Silent\nObserver', 'Every 3 Turns + Catch-up'),
    (6.15, 5.85, 1.9, 0.72, 'Chapter\nCompressor', '>40 Unarchived: Oldest 20'),
    (8.3, 5.85, 1.9, 0.72, 'Longitudinal\nProfiler', '1st Run, then Every 2nd'),
]
for mx, my, mw, mh, ml, ms in ai_modules_r1 + ai_modules_r2:
    box(ax, mx, my, mw, mh, ml, ms, C_AI, 8.2)

# Weekly Reporter module inside AI layer
box(ax, 5.0, 4.95, 4.2, 0.62, 'Weekly Clinical Reporter', 'node-cron (Sundays) · Resend Delivery', C_AI, 8.2)

# Backend -> AI Orchestration
arrow(ax, 3.5, 5.5, 3.95, 6.2)
label_arrow(ax, 3.65, 5.9, 'Dispatch')

# TIER 4: External Services
box(ax, 10.7, 6.9, 2.8, 1.25, 'OpenAI API Cloud', 'GPT-4o (Clinical Therapist)\nGPT-4o-mini (Classifier/Observer)\nJSON-Mode Extraction', C_EXT, 9.5)
box(ax, 10.7, 4.9, 2.8, 1.15, 'Resend Email Service', 'REST API Client\nEncrypted HTML Transmission\nWeekly Digest Dispatch', C_EXT, 9.5)

# AI -> External
arrow(ax, 10.2, 7.35, 10.65, 7.35)
label_arrow(ax, 10.42, 7.55, 'Prompt / Compl.')
arrow(ax, 9.2, 5.25, 10.65, 5.25)
label_arrow(ax, 9.9, 5.45, 'Email API')

# TIER 5: MongoDB Persistence (Grid of Collections with ZERO Overlap)
rect_db = FancyBboxPatch((0.5, 2.65), 13.0, 1.7,
                          boxstyle="round,pad=0.1",
                          linewidth=1.4, edgecolor=C_DB,
                          facecolor=C_DB, alpha=0.04, linestyle='--')
ax.add_patch(rect_db)
ax.text(7.0, 4.15, 'MongoDB 7.0 Persistence Layer — AES-256-GCM Encrypted Collections',
        ha='center', fontsize=9.8, fontweight='bold', color=C_DB)

# 2 balanced rows of collections:
# Row 1 (4 items)
row1_cols = [
    (0.8,  3.35, 2.6, 0.55, 'users', 'Auth & Encrypted Keys'),
    (3.8,  3.35, 2.6, 0.55, 'messages', 'IV + Tag + Ciphertext'),
    (6.8,  3.35, 2.8, 0.55, 'observations', 'Clinical JSON Chunks'),
    (10.0, 3.35, 3.2, 0.55, 'longitudinal_profiles', 'Dynamic Clinical State'),
]
# Row 2 (3 items)
row2_cols = [
    (1.5,  2.75, 3.0, 0.52, 'chapter_summaries', 'Compressed History Blocks'),
    (5.2,  2.75, 3.0, 0.52, 'crisis_flags', 'Levels 2–4 · Turn / Observer'),
    (8.9,  2.75, 3.0, 0.52, 'weekly_reports', 'Encrypted Clinical Digests'),
]

for cx, cy, cw, ch, cl, cs in row1_cols + row2_cols:
    box(ax, cx, cy, cw, ch, cl, cs, C_DB, 8.2)

# AI / Backend -> MongoDB
arrow(ax, 7.0, 4.75, 7.0, 4.35)
label_arrow(ax, 7.8, 4.55, 'Encrypted Read / Write')

# TIER 6: Cryptographic Modes Callout at Bottom
rect_crypto = FancyBboxPatch((0.5, 0.65), 13.0, 1.6,
                              boxstyle="round,pad=0.1",
                              linewidth=1.2, edgecolor='#37474F',
                              facecolor='#ECEFF1', alpha=0.6)
ax.add_patch(rect_crypto)
ax.text(7.0, 2.05, 'Dual-Mode Cryptographic Architecture (AES-256-GCM)',
        ha='center', fontsize=9.5, fontweight='bold', color='#263238')

box(ax, 0.8, 0.8, 5.9, 1.05,
    'Mode A: Server-Assisted Encryption',
    'Per-user 256-bit key encrypted with Master Key in .env\nServer decrypts records on demand\nEnables Longitudinal Memory, Observer & Weekly Reports',
    '#2E7D32', 8.5)

box(ax, 7.3, 0.8, 5.9, 1.05,
    'Mode B: Zero-Knowledge (In Progress)',
    'Design: key held only in the client browser\nRecent context used in server RAM only; never chapter-compressed\nClient-side encryption not yet implemented in the prototype',
    '#C2185B', 8.5)

ax.text(7.0, 0.45,
        'Wire Format: "<hex_iv_12B>:<hex_authTag_16B>:<hex_ciphertext>"  ·  Cryptographic Primitive: AES-256-GCM with Authenticated AEAD',
        ha='center', fontsize=7.8, color='#455A64', style='italic')

# Legend & Fig label
legend_items = [
    mpatches.Patch(facecolor=C_FRONT, label='Client Tier', alpha=0.6),
    mpatches.Patch(facecolor=C_BACK,  label='Backend Gateway', alpha=0.6),
    mpatches.Patch(facecolor=C_AI,    label='AI Orchestration', alpha=0.6),
    mpatches.Patch(facecolor=C_DB,    label='Encrypted DB', alpha=0.6),
    mpatches.Patch(facecolor=C_EXT,   label='External Cloud APIs', alpha=0.6),
]
ax.legend(handles=legend_items, loc='upper left', fontsize=7.8,
          framealpha=0.95, bbox_to_anchor=(0.04, 0.98), ncol=5)

ax.text(13.5, 0.12, 'Fig. 1', ha='right', fontsize=8.5, color='#78909C', style='italic')

plt.tight_layout()
plt.savefig('Figure1_System_Architecture.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
plt.savefig('Figure1_System_Architecture.svg', format='svg', bbox_inches='tight', facecolor=fig.get_facecolor())
print("Saved clean: Figure1_System_Architecture.png / .svg")
