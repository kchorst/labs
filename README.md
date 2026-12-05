# kchorst Labs

Interactive AI safety, behavioral evaluation, and digital-footprint tools hosted on GitHub Pages at **labs.kchorst.com** (linked from [kchorst.com](https://kchorst.com)).

**How much could someone figure out about you from three ordinary details?** Try a one-minute deduction game about what people and AI can infer. [Play Four Guesses](https://labs.kchorst.com/) · [Online ID Check](https://labs.kchorst.com/self-check/)

## Included Apps

1. **Four Guesses** ([`index.html`](index.html), [`app.js`](app.js), [`puzzles.json`](puzzles.json))
   - A deterministic, zero-backend behavioral deduction game demonstrating how fragmented, individually innocuous digital traces accumulate into identifiable profiles.
   - Includes progressive 5-clue reveal, four analytical **Doors** (perspective lenses), actionable mitigations, and zero-tracking clipboard result sharing.
2. **Online ID Check** ([`self-check/index.html`](self-check/index.html), [`self-check/self-check.js`](self-check/self-check.js))
   - Walks first-time visitors through a fictional example, then prepares suggested searches from a catalog of 463 platform names. The first 20 are ranked using the details the visitor chooses to enter.
   - Labs builds the search links in the browser and keeps form entries out of persistent storage. Visitors can inspect the exact query before opening it in DuckDuckGo and decide whether results refer to them.
   - The catalog contains platform names, categories, and domain hints from the legacy catalog and mappings. Entries without a domain hint use the platform name as a search term.

## Why Static-Only (Threat Model & Design Rationale)

- **Untrusted Retrieval & Prompt Injection Elimination**: Live external news feeds introduce untrusted retrieval boundaries and indirect prompt-injection vectors. Serving a pre-validated, static `puzzles.json` bank eliminates runtime injection surfaces entirely.
- **Verifiable Data Minimization**: Strict Content Security Policy (`default-src 'self'`), zero cookies, zero analytics trackers, and zero backend databases.
- **Zero Maintenance Rot**: Static HTML5/CSS/JS + schema-validated JSON deploys predictably on GitHub Pages.

## Automated Quality Gate

- [`scripts/validate_puzzles.py`](scripts/validate_puzzles.py) — Offline validator enforcing schema integrity, PII/URL sanitation, Clue 1 Shannon entropy (`>= 1.5` bits), and anti-stereotype guardrails.
- [`tests/test_validator.py`](tests/test_validator.py) — Unit tests covering validator pass/fail boundaries.
- [`.github/workflows/validate.yml`](.github/workflows/validate.yml) — Runs validation and unit tests automatically on every push and pull request.

## Local Usage & Verification

Serve the static site locally:

```bash
python -m http.server 8000
```

Run the automated puzzle validator and unit tests:

```bash
python scripts/validate_puzzles.py puzzles.json
python -m unittest discover -s tests -v
```
