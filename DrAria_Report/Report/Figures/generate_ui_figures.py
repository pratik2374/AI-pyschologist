"""
Generate high-fidelity UI figures (Figure 5, 6, 7) for Dr. Aria IEEE Report.
Matches the Next.js React frontend styling: colors, fonts, layout, glassmorphism.
"""
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.patches import FancyBboxPatch
import numpy as np

def generate_figure_5():
    """Figure 5: Mindfulness Breathing Screen"""
    fig, ax = plt.subplots(figsize=(12, 8), dpi=300)
    ax.set_xlim(0, 12)
    ax.set_ylim(0, 8)
    ax.axis('off')
    fig.patch.set_facecolor('#F7F5F0')

    # Ambient subtle background gradient or vignette
    y, x = np.ogrid[:800, :1200]
    dist_from_center = np.sqrt((x - 600)**2 + (y - 420)**2)
    # radial glow around orb
    glow = np.exp(-dist_from_center**2 / (2 * 180**2))
    
    # Draw soft sage orb with multiple blended concentric circles
    orb_x, orb_y = 6.0, 4.4
    for r, alpha in [(1.6, 0.03), (1.3, 0.06), (1.0, 0.12), (0.75, 0.22), (0.5, 0.38), (0.3, 0.55)]:
        circle = plt.Circle((orb_x, orb_y), r, color='#8FA892', alpha=alpha, zorder=2)
        ax.add_patch(circle)

    inner_circle = plt.Circle((orb_x, orb_y), 0.18, color='#6B8E70', alpha=0.75, zorder=3)
    ax.add_patch(inner_circle)

    # Text: "Take a deep breath."
    ax.text(6.0, 3.1, 'Take a deep breath.', ha='center', va='center',
            fontsize=22, fontfamily='serif', color='#475A4A', zorder=4)

    # Subtitle / Microcopy
    ax.text(6.0, 2.5, 'A R I A   ·   A   S A F E ,   C O N F I D E N T I A L   S P A C E', ha='center', va='center',
            fontsize=8.0, color='#8A9386', zorder=4)

    # Subtle prompt at bottom
    ax.text(6.0, 1.1, 'Tap anywhere or gently begin when you are ready',
            ha='center', va='center', fontsize=9.5, fontfamily='serif',
            color='#A39E93', style='italic', zorder=4)

    # Browser window frame styling
    rect_frame = FancyBboxPatch((0.2, 0.2), 11.6, 7.6, boxstyle="round,pad=0.1",
                                linewidth=1.0, edgecolor='#D5D0C5', facecolor='none', zorder=10)
    ax.add_patch(rect_frame)
    # Browser bar dots
    for i, col in enumerate(['#E0B4B4', '#E0D4B4', '#B4E0C4']):
        dot = plt.Circle((0.6 + i*0.25, 7.55), 0.08, color=col, zorder=11)
        ax.add_patch(dot)
    ax.text(6.0, 7.55, 'ai-pyschologist.vercel.app', ha='center', va='center',
            fontsize=7.5, color='#A39E93', zorder=11)

    plt.tight_layout()
    plt.savefig('Figure5_Breathing_Screen.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
    plt.close()
    print("Saved Figure5_Breathing_Screen.png")

def generate_figure_6():
    """Figure 6: Relational Privacy Mode Selection Screen"""
    fig, ax = plt.subplots(figsize=(12, 8), dpi=300)
    ax.set_xlim(0, 12)
    ax.set_ylim(0, 8)
    ax.axis('off')
    fig.patch.set_facecolor('#F7F5F0')

    # Browser frame
    rect_frame = FancyBboxPatch((0.2, 0.2), 11.6, 7.6, boxstyle="round,pad=0.1",
                                linewidth=1.0, edgecolor='#D5D0C5', facecolor='none', zorder=10)
    ax.add_patch(rect_frame)
    for i, col in enumerate(['#E0B4B4', '#E0D4B4', '#B4E0C4']):
        dot = plt.Circle((0.6 + i*0.25, 7.55), 0.08, color=col, zorder=11)
        ax.add_patch(dot)
    ax.text(6.0, 7.55, 'ai-pyschologist.vercel.app/setup', ha='center', va='center',
            fontsize=7.5, color='#A39E93', zorder=11)

    # Title & Subtitle
    ax.text(6.0, 6.75, 'Aria', ha='center', fontsize=26, fontfamily='serif', color='#3A423C', fontweight='bold')
    ax.text(6.0, 6.35, "I'M HERE TO LISTEN", ha='center', fontsize=8, color='#6B7567')

    ax.text(6.0, 5.75, 'How should we remember this?', ha='center', fontsize=18, fontfamily='serif', color='#2C332E')
    ax.text(6.0, 5.40, 'Your boundaries define this space.', ha='center', fontsize=10.5, color='#6B7567')

    # Card A: A Continuous Thread (Mode A) - Selected state
    card_a = FancyBboxPatch((2.2, 3.65), 7.6, 1.45, boxstyle="round,pad=0.15",
                            linewidth=1.8, edgecolor='#5C7060', facecolor='#FFFFFF', alpha=0.9, zorder=5)
    ax.add_patch(card_a)

    # Mode A Icon: Wind / Thread circle
    circle_icon_a = plt.Circle((2.65, 4.65), 0.22, color='#5C7060', alpha=0.15, zorder=6)
    ax.add_patch(circle_icon_a)
    ax.text(2.65, 4.65, '~', fontsize=16, ha='center', va='center', fontweight='bold', color='#5C7060', zorder=7)
    ax.text(3.1, 4.65, 'A Continuous Thread', fontsize=13, fontfamily='serif', fontweight='bold', color='#2C332E', va='center', zorder=6)
    ax.text(9.4, 4.65, '● SELECTED', fontsize=8, fontweight='bold', color='#5C7060', ha='right', va='center', zorder=6)

    desc_a = 'I will remember our past conversations, allowing me to understand your\njourney over time and reflect on your growth. (AES-256-GCM Server-Assisted)'
    ax.text(3.1, 4.05, desc_a, fontsize=9.2, color='#556054', va='center', zorder=6)

    # Card B: The Present Moment (Mode B) - Confidential
    card_b = FancyBboxPatch((2.2, 1.95), 7.6, 1.45, boxstyle="round,pad=0.15",
                            linewidth=1.0, edgecolor='#D5D0C5', facecolor='#ECE8DE', alpha=0.6, zorder=5)
    ax.add_patch(card_b)

    # Mode B Icon: Lock / Shield circle
    circle_icon_b = plt.Circle((2.65, 2.95), 0.22, color='#8A9386', alpha=0.15, zorder=6)
    ax.add_patch(circle_icon_b)
    ax.text(2.65, 2.95, '#', fontsize=12, ha='center', va='center', fontweight='bold', color='#8A9386', zorder=7)
    ax.text(3.1, 2.95, 'The Present Moment', fontsize=13, fontfamily='serif', fontweight='bold', color='#3A423C', va='center', zorder=6)
    ax.text(9.4, 2.95, 'ZERO-KNOWLEDGE', fontsize=8, color='#8A9386', ha='right', va='center', zorder=6)

    desc_b = 'A blank slate every time. I forget everything the moment you leave.\nPure confidentiality, just for today. (Client-Side Key Isolation)'
    ax.text(3.1, 2.35, desc_b, fontsize=9.2, color='#6B7567', va='center', zorder=6)

    # Button: Enter the Room
    btn = FancyBboxPatch((4.2, 0.85), 3.6, 0.75, boxstyle="round,pad=0.15",
                         linewidth=0, facecolor='#3A423C', zorder=6)
    ax.add_patch(btn)
    ax.text(6.0, 1.22, 'Enter the Room', ha='center', va='center',
            fontsize=12, fontfamily='serif', color='#F7F5F0', fontweight='bold', zorder=7)

    plt.tight_layout()
    plt.savefig('Figure6_Encryption_Choice.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
    plt.close()
    print("Saved Figure6_Encryption_Choice.png")

def generate_figure_7():
    """Figure 7: Handwritten Diary-Style Chat Interface"""
    fig, ax = plt.subplots(figsize=(12, 8.5), dpi=300)
    ax.set_xlim(0, 12)
    ax.set_ylim(0, 8.5)
    ax.axis('off')
    fig.patch.set_facecolor('#F7F5F0')

    # Browser frame
    rect_frame = FancyBboxPatch((0.2, 0.2), 11.6, 8.1, boxstyle="round,pad=0.1",
                                linewidth=1.0, edgecolor='#D5D0C5', facecolor='none', zorder=10)
    ax.add_patch(rect_frame)
    for i, col in enumerate(['#E0B4B4', '#E0D4B4', '#B4E0C4']):
        dot = plt.Circle((0.6 + i*0.25, 8.05), 0.08, color=col, zorder=11)
        ax.add_patch(dot)
    ax.text(6.0, 8.05, 'ai-pyschologist.vercel.app/chat', ha='center', va='center',
            fontsize=7.5, color='#A39E93', zorder=11)

    # Header Bar
    ax.text(1.2, 7.45, '← BACK', fontsize=8.5, color='#8A9386', va='center', zorder=8)
    # Status indicator dot + text
    status_dot = plt.Circle((4.45, 7.45), 0.08, color='#5C7060', zorder=8)
    ax.add_patch(status_dot)
    ax.text(6.0, 7.45, 'ARIA IS PRESENT', fontsize=8.8, color='#6B7567', ha='center', va='center', zorder=8)
    # Subtle divider
    ax.plot([0.5, 11.5], [7.15, 7.15], color='#E2DED5', lw=0.8, zorder=8)

    # Manuscript Chat Area (Floating text without bubbles)
    
    # Turn 1: Aria
    # Vertical accent bar
    ax.plot([1.35, 1.35], [5.9, 6.75], color='#8A9386', lw=1.2, alpha=0.5, zorder=5)
    aria_text_1 = (
        "It sounds like you've been carrying the weight of everyone's expectations for a very\n"
        "long time. That kind of exhaustion doesn't just go away with a night of sleep, does it?"
    )
    ax.text(1.6, 6.35, aria_text_1, fontsize=11, fontfamily='serif', color='#2C332E',
            va='center', style='normal', linespacing=1.5, zorder=6)

    # Turn 2: User (Indented right, muted green-sage italic)
    user_text = (
        "Yeah... especially with my parents constantly asking about campus placements.\n"
        "I feel like if I stumble, I let the whole family down."
    )
    ax.text(10.5, 5.05, user_text, fontsize=11, fontfamily='serif', color='#4A5D4E',
            ha='right', va='center', style='italic', linespacing=1.5, zorder=6)

    # Turn 3: Aria
    ax.plot([1.35, 1.35], [3.35, 4.3], color='#8A9386', lw=1.2, alpha=0.5, zorder=5)
    aria_text_2 = (
        "That familiar knot in your chest whenever the topic turns to the future...\n"
        "What happens inside you right now when you imagine telling them how heavy it actually feels?"
    )
    ax.text(1.6, 3.82, aria_text_2, fontsize=11, fontfamily='serif', color='#2C332E',
            va='center', style='normal', linespacing=1.5, zorder=6)

    # Bottom Floating Input Dock (Glassmorphism card)
    dock = FancyBboxPatch((2.2, 0.75), 7.6, 1.15, boxstyle="round,pad=0.15",
                          linewidth=1.2, edgecolor='#FFFFFF', facecolor='#FFFFFF', alpha=0.75, zorder=8)
    ax.add_patch(dock)
    # Inner border
    dock_b = FancyBboxPatch((2.2, 0.75), 7.6, 1.15, boxstyle="round,pad=0.15",
                            linewidth=0.8, edgecolor='#D5D0C5', facecolor='none', zorder=9)
    ax.add_patch(dock_b)

    # Placeholder text inside input
    ax.text(2.6, 1.32, 'Take your time...', fontsize=11.5, fontfamily='serif', color='#8A9386',
            style='italic', va='center', zorder=10)

    # Share button
    share_btn = FancyBboxPatch((8.6, 0.95), 1.0, 0.75, boxstyle="round,pad=0.1",
                               linewidth=0, facecolor='#EAE6DD', zorder=10)
    ax.add_patch(share_btn)
    ax.text(9.1, 1.32, 'Share', fontsize=11, fontfamily='serif', color='#475A4A',
            fontweight='bold', ha='center', va='center', zorder=11)

    plt.tight_layout()
    plt.savefig('Figure7_Chat_Interface.png', dpi=300, bbox_inches='tight', facecolor=fig.get_facecolor())
    plt.close()
    print("Saved Figure7_Chat_Interface.png")

if __name__ == '__main__':
    generate_figure_5()
    generate_figure_6()
    generate_figure_7()
