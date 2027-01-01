---
name: system-visual-handbook
description: Creates and appends to living, magazine-style A4 PDF visual guidebooks that explain complex software systems and architectures in plain English using consistent flat-vector editorial diagrams, structured tables, and a scalable A-Z Topic and Module Index. Use whenever the user asks to document, simplify, or explain a system, architecture, or codebase as a visual magazine guidebook, living handbook, or appendable multi-page visual guide, or asks to append new chapters and update the topic index of an existing handbook.
---

# System Visual Handbook

Build and maintain living, magazine-grade A4 PDF guidebooks that turn complex software architectures, pipelines, and codebases into clear, plain-English visual chapters backed by a scalable A–Z Topic and Module Index.

## When to Use

- The user asks to explain, simplify, or document a software system, architecture, or repository as a visual magazine or guidebook.
- The user wants consistent visual diagrams paired with plain-English explanations anchored to real files, modules, and fields.
- The user asks to append new chapters, topics, or subsystems to an existing living guidebook that may grow across tens of pages.
- The user wants a structured Front Contents page and an alphabetical back-of-book Topic and Module Index with accurate page numbers.

## Living Handbook File Convention

Keep the handbook maintainable inside the target repository so future chapters can be appended cleanly without rebuilding from scratch:

```text
docs/handbook/
├── handbook.html                 # Living HTML/CSS source of truth
├── assets/                       # Optional generated cover/diagram images
└── <system>-handbook.pdf         # Compiled A4 PDF output
```

If the user specifies a different output path, honor it while keeping the HTML source alongside the PDF.

## Design System and Visual Language

Keep every issue and appended chapter visually cohesive so the handbook reads like one unified publication, even as it grows across dozens of pages (override with the repository's own `DESIGN.md` tokens only if the user explicitly requests project-themed styling):

- **Paper and palette:** Warm editorial off-white page background (`#faf9f5`), deep slate navy primary (`#1b2e46`), crisp teal secondary (`#0f766e`), warm amber highlight (`#d97706`), light slate table/callout surface (`#f1f4f8`), subtle borders (`#d5dde6`), and dark charcoal body text (`#1e293b`).
- **Typography:** Serif display headings (`Georgia`, `Liberation Serif`, `serif`) paired with clean sans-serif body prose (`Inter`, `DejaVu Sans`, `sans-serif`) at `11pt` body / `10pt` tables and lists / `9pt` captions and footers, plus monospace (`DejaVu Sans Mono`, `monospace`) for real file paths, symbols, and field names.
- **Diagram style (16:9 flat-vector editorial):** One bespoke 16:9 diagram per chapter on the `#faf9f5` off-white background using the exact slate navy, teal, and warm amber palette so figures blend naturally onto the page without harsh boxes. Choose the pattern that best matches the concept:
  - Left-to-right data flow
  - Layered multi-source stack
  - Two-row governance / physics split
  - 3-column bottleneck or comparison cards
- **Two-tier diagram engine (portable across all agents):**
  - **Default (zero external dependencies):** Author crisp **inline flat-vector SVGs** (`viewBox="0 0 960 540"`) directly in `handbook.html`. SVGs stay razor-sharp at any print zoom and work in every coding agent.
  - **Optional enhanced mode:** If the host environment has an image-generation tool available, you may generate 16:9 flat-vector editorial diagrams and a text-free 16:9 isometric editorial cover illustration in the same palette and save them under `docs/handbook/assets/`.

## Workflow

### 1. Scope Chapters and Ground Every Fact in Real Code

- Identify the subsystems, questions, or modules to document (either for Issue 01 or as newly appended chapters).
- Verify every package path, filename, symbol, config key, and field name directly against the repository before writing. Never guess identifiers—mark any unverified assumption explicitly.
- Plan each chapter around a single clear mental model so a reader unfamiliar with the domain jargon can grasp it in under two minutes.

### 2. Create Matching Visual Diagrams

- Produce one 16:9 diagram per new chapter (inline SVG by default, or generated flat-vector editorial art when available) using the shared palette and generous whitespace.
- Keep text inside diagrams short, high-contrast, and scannable (short titles, real file tags, and 3–5 word captions) so labels stay crisp at A4 print scale.
- Reuse diagrams already created in the current session or `docs/handbook/assets/` rather than regenerating them unnecessarily.

### 3. Author Plain-English Chapters

Structure each chapter consistently so readers can scan across tens of pages effortlessly:

- **Chapter header:** Eyebrow (`Chapter NN · Domain Tag`) + Serif `<h2 id="ch-N">` title + crisp 2-sentence plain-English lead paragraph explaining what the subsystem does before introducing jargon.
- **Hero figure:** Full-width diagram (`width: 80%–90%` centered) with an italic `Figure N.1` caption.
- **Structured breakdown:** Use concise bullet lists for core concepts, compact 3-column tables (`Field / Module`, `Plain-English Meaning`, `Operational Value`) to decode acronyms or telemetry fields, and numbered `.step-block` cards for sequential flows or bottlenecks.
- **Focused callouts:** Use at most one `.callout` box per page (teal for synthesis/cross-domain examples, amber for real-world trade-offs or catches).

### 4. Build Scalable Front Contents and Back-of-Book Topic Index (A–Z)

Maintain two navigation layers across every issue:

- **Front Contents (Page 1, or Pages 1–2 for 20+ page handbooks):** List every Part/Chapter with its chapter number, title, one-line plain-English summary, clickable internal anchor (`href="#ch-N"`), and right-aligned integer page number. Include the Topic Index as the final entry (`IX`).
- **Back-of-Book Topic and Module Index (A–Z):** Place an alphabetical two-column index at the end of the PDF (`id="topic-index"`) grouped by letter ranges (`0–9 & A`, `B–D`, etc., expanding to individual letters `A`, `B`, `C`… as the handbook grows). Index every key concept, acronym, and source filename with clickable `#ch-N` links and exact page numbers.
- **Automatic Page Numbers (Preferred):** When compiling with WeasyPrint (CSS Paged Media), compute exact page numbers automatically via:
  ```css
  .toc-link::after,
  .index-link::after {
    content: target-counter(attr(href), page);
  }
  ```
  If compiling with headless Chrome/Playwright where `target-counter()` is unsupported, populate integer page numbers after rendering and verify them against the rendered PDF pages.

### 5. Compile to A4 PDF and Visually Audit

- Compile `docs/handbook/handbook.html` to A4 PDF using whichever standard CLI tool is available in the environment:
  - **Preferred (supports automatic `target-counter` page numbers):**
    ```bash
    weasyprint docs/handbook/handbook.html docs/handbook/<system>-handbook.pdf
    ```
  - **Fallback (headless Chromium / Playwright):** Print to A4 PDF with backgrounds enabled and zero browser margins (`@page { size: A4; margin: 16mm; }`).
- Render pages to PNG (`pdftoppm -png -r 150` or `pypdfium2`) and inspect the rendered pages to verify layout balance, zero orphan callout spills, clean monospace wrapping in tables, and legible typography.
- Confirm every Contents and A–Z Index page number matches the actual rendered PDF pages; recompile once if any page shifted.

### 6. Appending New Chapters to an Existing Handbook

When the user asks to append new topics or chapters later:

- Preserve the existing `handbook.html` structure, palette, typography, and verified prior chapters intact.
- Insert new `<section id="ch-N">` chapters with matching 16:9 diagrams immediately before `#topic-index`.
- Append the new chapters to the Front Contents list and merge all new terms, acronyms, and filenames alphabetically into `#topic-index`.
- Recompile the PDF and re-verify all rendered pages and page numbers.

## Gotchas

- **Never leave stale page numbers:** Adding or tightening a single chapter shifts downstream page numbers. Prefer CSS `target-counter(attr(href), page)` with WeasyPrint, or re-verify every Contents and A–Z Index entry against the rendered pages after every edit.
- **Prevent narrow-column code wraps:** Long `camelCase` identifiers or file paths inside 3-column tables break mid-word if column 1 is too narrow. Give identifier columns at least `36%–39%` width and use `9.2pt` monospace.
- **Avoid 1-box spillover pages:** If a chapter's final callout or card spills alone onto an almost-empty page before the next chapter break, reduce that chapter's figure width slightly (e.g., from `90%` to `74%–80%`) rather than shrinking body text below `10.5pt`.
- **Keep visual style clean and self-contained:** Treat the visual handbook as its own flat-vector editorial format rather than mixing styles from unrelated release decks or marketing templates.
