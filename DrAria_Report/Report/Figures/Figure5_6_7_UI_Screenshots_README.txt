UI SCREENSHOTS & FIGURE ASSETS
===================================

All figures for the Dr. Aria IEEE Report (Dr_Aria_IEEE_Report.docx) have been fully fixed, generated at 300 DPI, and embedded directly into the report:

1. Figure 1: System Architecture
   - Script: Figure1_System_Architecture.py
   - Output: Figure1_System_Architecture.png (300 DPI) & .svg
   - Status: Overlaps eliminated across all 7 MongoDB collection nodes. Clean multi-tier layout.

2. Figure 2: Message Processing Pipeline & Memory Hierarchy
   - Script: Figure2_Conversation_Flow.py
   - Output: Figure2_Conversation_Flow.png (300 DPI) & .svg
   - Status: Clean layout; performance callouts aligned with measured Table I empirical benchmarks (median TTFT 2,316 ms, 18.0 tok/s).

3. Figure 3: Silent Clinical Observer Pipeline & Four-Level Crisis Detection
   - Script: Figure3_Observer_Pipeline.py
   - Output: Figure3_Observer_Pipeline.png (300 DPI) & .svg
   - Status: Critical vertical overlap between Level 4 Imminent Risk and Core Design Principle eliminated. Generous margins and clear badge hierarchy.

4. Figure 4: AES-256-GCM Dual Encryption Architecture
   - Script: Figure4_Encryption_Architecture.py
   - Output: Figure4_Encryption_Architecture.png (300 DPI) & .svg
   - Status: Clean two-layer key derivation diagram contrasting Mode A (Server-Assisted) and Mode B (Zero-Knowledge) with explicit wire format.

5. Figure 5: Somatic Intake Mindfulness Threshold
   - Generator: generate_ui_figures.py
   - Output: Figure5_Breathing_Screen.png (300 DPI)
   - Status: Recreated high-fidelity UI of the breathing screen (#F7F5F0 cream background, pulsing sage orb, serif typography).

6. Figure 6: Relational Cryptographic Consent
   - Generator: generate_ui_figures.py
   - Output: Figure6_Encryption_Choice.png (300 DPI)
   - Status: Recreated high-fidelity UI of Mode A ("A Continuous Thread") vs Mode B ("The Present Moment") selection screen with "Enter the Room" action button.

7. Figure 7: Manuscript Diary-Style Conversational Interface
   - Generator: generate_ui_figures.py
   - Output: Figure7_Chat_Interface.png (300 DPI)
   - Status: Recreated high-fidelity UI of the live chat interface with floating cursive text on cream paper, "ARIA IS PRESENT" indicator, "Take your time..." placeholder, and "Share" button.

All 7 figures are embedded directly in the DOCX file (Dr_Aria_IEEE_Report.docx). Zero placeholders remain.
