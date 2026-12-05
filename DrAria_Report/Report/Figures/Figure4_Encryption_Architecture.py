"""
Figure 4: Dr. Aria AES-256-GCM Dual Encryption Architecture
Publication-grade IEEE diagram with clean layout, separated panels, and zero overlaps.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch

matplotlib.rcParams['font.family'] = 'DejaVu Sans'
matplotlib.rcParams['font.sans-serif'] = ['DejaVu Sans', 'Arial', 'Helvetica']

fig, ax = plt.subplots(figsize=(14.2, 8.8), dpi=300)
ax.set_xlim(0, 14.2)
ax.set_ylim(0, 8.8)
ax.axis('off')
fig.patch.set_facecolor('#FDFDFD')

C_HEAD   = '#212121'
C_SUB    = '#424242'
C_KEY    = '#4A148C'   # Deep Purple
C_MODE_A = '#1B5E20'   # Forest Green
C_MODE_B = '#B71C1C'   # Deep Crimson
C_CIPHER = '#37474F'   # Charcoal Slate
C_ARROW  = '#546E7A'

def box(ax, x, y, w, h, title, detail='', color='#333', fontsize=8.8, border_style='-', alpha=0.08):
    rect = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.08",
                          linewidth=1.3, edgecolor=color,
                          facecolor=color, alpha=alpha, linestyle=border_style)
    ax.add_patch(rect)
    rect_b = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.08",
                            linewidth=1.3, edgecolor=color,
                            facecolor='none', linestyle=border_style)
    ax.add_patch(rect_b)
    
    y_center = y + h/2
    if detail:
        ax.text(x + w/2, y_center + 0.12, title, ha='center', va='center',
                fontsize=fontsize, fontweight='bold', color=color)
        ax.text(x + w/2, y_center - 0.15, detail, ha='center', va='center',
                fontsize=7.2, color=C_SUB, style='italic')
    else:
        ax.text(x + w/2, y_center, title, ha='center', va='center',
                fontsize=fontsize, fontweight='bold', color=color)

def arrow(ax, x1, y1, x2, y2, label='', color=C_ARROW, style='->', lw=1.5):
    ax.annotate('', xy=(x2, y2), xytext=(x1, y1),
                arrowprops=dict(arrowstyle=style, color=color, lw=lw))
    if label:
        mx, my = (x1 + x2)/2, (y1 + y2)/2
        ax.text(mx, my + 0.12, label, fontsize=7.2, color=color, style='italic', ha='center',
                backgroundcolor='#FDFDFD')

# Title
ax.text(7.1, 8.45, 'Dr. Aria — AES-256-GCM Dual Encryption Architecture',
        ha='center', fontsize=14.5, fontweight='bold', color=C_HEAD)
ax.text(7.1, 8.18, 'Two-Layer Key Derivation  ·  Server-Assisted (Mode A) vs. Zero-Knowledge (Mode B)',
        ha='center', fontsize=8.5, color=C_SUB)

# TOP SECTION: Key Hierarchy
rect_keys = FancyBboxPatch((2.2, 5.85), 9.8, 2.15,
                           boxstyle="round,pad=0.1",
                           linewidth=1.3, edgecolor=C_KEY,
                           facecolor=C_KEY, alpha=0.03, linestyle='--')
ax.add_patch(rect_keys)
ax.text(7.1, 7.75, 'Two-Layer Key Management Hierarchy', ha='center', fontsize=9.8,
        fontweight='bold', color=C_KEY)

# Master Key
box(ax, 4.4, 6.85, 5.4, 0.72, 'MASTER ENCRYPTION KEY (256-Bit)',
    '32-byte hexadecimal string · Stored in .env ONLY · Never persisted in DB', C_KEY, 8.8)

# Per-User Keys
box(ax, 2.6, 6.00, 4.2, 0.65, 'Per-User Data Key (User 1)',
    '32 random bytes · Encrypted with Master Key', C_KEY, 8.2)
box(ax, 7.4, 6.00, 4.2, 0.65, 'Per-User Data Key (User 2)',
    '32 random bytes · Encrypted with Master Key', C_KEY, 8.2)

arrow(ax, 5.5, 6.85, 4.7, 6.65, 'AEAD Wrap', C_KEY)
arrow(ax, 8.7, 6.85, 9.5, 6.65, 'AEAD Wrap', C_KEY)

# LEFT SECTION: Mode A (Server-Assisted)
rect_a = FancyBboxPatch((0.5, 1.95), 6.3, 3.65, boxstyle="round,pad=0.1",
                         linewidth=1.4, edgecolor=C_MODE_A, facecolor=C_MODE_A, alpha=0.04)
ax.add_patch(rect_a)
rect_ab = FancyBboxPatch((0.5, 1.95), 6.3, 3.65, boxstyle="round,pad=0.1",
                          linewidth=1.4, edgecolor=C_MODE_A, facecolor='none')
ax.add_patch(rect_ab)
ax.text(3.65, 5.35, 'MODE A — Server-Assisted Encryption', ha='center', fontsize=10.5,
        fontweight='bold', color=C_MODE_A)

box(ax, 0.8, 4.50, 5.7, 0.65, 'Session Decryption in Memory',
    'Server decrypts per-user key with Master Key for active turn', C_MODE_A, 8.2)
box(ax, 0.8, 3.55, 2.65, 0.75, 'Inbound Payload', 'Encrypts user message\nwith user AES key', C_MODE_A, 8.0)
box(ax, 3.85, 3.55, 2.65, 0.75, 'Encrypted Persistence', 'Saves to MongoDB as\niv:authTag:ciphertext', C_CIPHER, 8.0)
arrow(ax, 3.45, 3.92, 3.85, 3.92, 'Write', C_MODE_A)

box(ax, 0.8, 2.20, 5.7, 1.05, 'Therapeutic Continuity Features ENABLED',
    '• Longitudinal Profile Updates  • Silent Clinical Observer\n• Weekly Sunday Clinical Digest  • Chapter Summarization',
    C_MODE_A, 8.0)

# RIGHT SECTION: Mode B (Zero-Knowledge)
rect_b = FancyBboxPatch((7.4, 1.95), 6.3, 3.65, boxstyle="round,pad=0.1",
                         linewidth=1.4, edgecolor=C_MODE_B, facecolor=C_MODE_B, alpha=0.04)
ax.add_patch(rect_b)
rect_bb = FancyBboxPatch((7.4, 1.95), 6.3, 3.65, boxstyle="round,pad=0.1",
                          linewidth=1.4, edgecolor=C_MODE_B, facecolor='none')
ax.add_patch(rect_bb)
ax.text(10.55, 5.35, 'MODE B — Zero-Knowledge Confidentiality', ha='center', fontsize=10.5,
        fontweight='bold', color=C_MODE_B)

box(ax, 7.7, 4.50, 5.7, 0.65, 'Client-Side Key Isolation',
    'Encryption key resides solely in user browser session; never hits server', C_MODE_B, 8.2)
box(ax, 7.7, 3.55, 2.65, 0.75, 'Browser Encrypt', 'Client WebCrypto API\nencrypts locally', C_MODE_B, 8.0)
box(ax, 10.75, 3.55, 2.65, 0.75, 'Blind Storage', 'Server stores opaque blob;\nzero plaintext access', C_CIPHER, 8.0)
arrow(ax, 10.35, 3.92, 10.75, 3.92, 'Transmit', C_MODE_B)

box(ax, 7.7, 2.20, 5.7, 1.05, 'Absolute Privacy Guaranteed',
    '• Zero server-side memory  • Observer / Summarizer Disabled\n• Client decrypts locally upon receive  • No profile synthesis',
    C_MODE_B, 8.0)

# BOTTOM SECTION: Wire Format & Key Rotation
rect_wire = FancyBboxPatch((0.5, 0.45), 13.2, 1.35,
                           boxstyle="round,pad=0.1",
                           linewidth=1.2, edgecolor='#37474F',
                           facecolor='#ECEFF1', alpha=0.7)
ax.add_patch(rect_wire)

ax.text(7.1, 1.55, 'Wire Ciphertext Encoding & Rotation Protocol',
        ha='center', fontsize=9.2, fontweight='bold', color='#263238')

ax.text(7.1, 1.22,
        '"<hex_iv_12B> : <hex_authTag_16B> : <hex_ciphertext>"',
        ha='center', fontsize=9.5, fontweight='bold', color='#1A237E', fontfamily='monospace')

ax.text(7.1, 0.90,
        'Initialization Vector (IV): 12 bytes (96-bit random)  ·  GCM Auth Tag: 16 bytes (128-bit AEAD)  ·  Ciphertext: Variable length payload',
        ha='center', fontsize=7.6, color=C_CIPHER)

ax.text(7.1, 0.62,
        'Zero-Downtime Key Rotation: Re-encrypt per-user keys using new master key; underlying message ciphertexts remain untouched.',
        ha='center', fontsize=7.2, color='#455A64', style='italic')

ax.text(13.6, 0.12, 'Fig. 4', ha='right', fontsize=8.5, color='#78909C', style='italic')

plt.tight_layout()
plt.savefig('Figure4_Encryption_Architecture.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
plt.savefig('Figure4_Encryption_Architecture.svg', format='svg', bbox_inches='tight', facecolor=fig.get_facecolor())
print("Saved clean: Figure4_Encryption_Architecture.png / .svg")
