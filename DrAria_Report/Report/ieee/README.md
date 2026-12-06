# Dr. Aria: IEEE conference paper

This folder is the submission source. The older files one level up
(`Dr_Aria_IEEE_Report.md`, the two `.docx` files and `build_ieee_report.py`) are
kept for history only. Do not submit them: they cite several sources that do not
say what the text claims, and one reference that does not exist (see "What changed").

## Files

| File | What it is |
|---|---|
| `dr_aria.tex` | The paper, IEEEtran conference format |
| `references.bib` | 63 references, all cited, all checked against the original source |
| `figures/make_figures.py` | Draws the four figures at print size |
| `figures/fig*.pdf` | Vector figures used by the paper (`.png` copies for preview) |

## Build

No LaTeX is installed on this machine, so the easiest route is Overleaf:

1. New Project → Upload Project → upload this whole `ieee` folder as a zip.
2. Set the compiler to pdfLaTeX (Menu → Compiler).
3. Recompile. Overleaf runs pdflatex → bibtex → pdflatex → pdflatex for you.

Locally, with TeX Live or MiKTeX:

```
pdflatex dr_aria
bibtex dr_aria
pdflatex dr_aria
pdflatex dr_aria
```

To redraw the figures: `python figures/make_figures.py` (needs matplotlib).
Fonts are embedded as TrueType, which IEEE PDF eXpress accepts.

## Before you submit

- Run the final PDF through IEEE PDF eXpress for the target conference.
- Fill in the conference name in the copyright notice if the venue asks for one.
- The evaluation section reports the measured baseline for the old prompt and the
  targets for the new one. Run `npm run eval` on the new prompt and put the real
  numbers into Table III before submission.
- Keep the AI-use statement in the Acknowledgment. IEEE requires authors to disclose
  AI-generated text and to name the tool and the sections it touched.

## What changed from the old report

- Rewritten around what the code does now: the short prompt, layered memory,
  pre-reply crisis check, encrypted vault and device-only private mode.
- Removed references that were wrong or could not be found: a "Kim et al." paper
  in *Computers in Human Behavior* with a "34%" figure (not found), a second Inkster
  paper in *npj Digital Medicine* (not found), a Replika paper credited to an
  invented author, and citations to Miner et al., Laranjo et al. and Wampold for
  claims those papers do not make.
- References are numbered in order of first citation, as IEEE requires
  (no "15b" or "15c").
- Removed the "MIT license" claim; the repository has no licence file.
- India statistics now come from the NMHS treatment-gap paper (Gautham et al., 2020)
  and the psychiatrist-density paper (Garg et al., 2019).
