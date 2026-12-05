# kchorst Labs

Interactive AI safety, behavioral evaluation, and digital-footprint tools hosted on GitHub Pages at **labs.kchorst.com** (linked from [kchorst.com](https://kchorst.com)).

## Try the tools

- **[Four Guesses](https://labs.kchorst.com/)** starts with a knock at the door. Try a guided example or play a case. Reveal more details, make four kinds of guesses, and see what the clues supported. The results explain how the same kind of inference can happen when people or AI see a few ordinary details.
- **[Online ID Check](https://labs.kchorst.com/self-check/)** lets you try a fictional example before entering a name, username, or email of your own. The page ranks suggested searches and shows the exact terms. You choose which searches to open and decide whether any result refers to you. The follow-up checklist is available after suggestions appear and can be copied or printed.

## How visitors enter and leave

The [portfolio](https://kchorst.github.io/) and [main site](https://kchorst.com/) are entry points for visitors who have never seen the tools. Their links describe the experience before the visitor taps. Shared Labs links use the same plain-language descriptions as the landing pages. The guided examples let visitors get started on a phone with a fictional case.

Four Guesses ends with an explanation, one practical privacy action, and a link to the Online ID Check. The check builds search links in the browser without saving form entries. Opening a search sends the displayed terms to DuckDuckGo. Visitors can use the checklist to confirm a match, review what an old account makes public, or find the site’s correction or removal contact.

The game lives in [`app.js`](app.js) and [`puzzles.json`](puzzles.json). The check lives in [`self-check/`](self-check/) and uses a catalog of 463 platform names. The first 20 suggestions are ranked using the details the visitor enters. For platforms without a known domain, the search includes the platform name.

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

## License

The repository’s source code is licensed under [PolyForm Noncommercial 1.0.0](LICENSE.md).
