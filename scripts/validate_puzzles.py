"""Automated validator for Four Guesses puzzle banks (schema, PII sanitation, entropy, and anti-stereotype checks)."""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from pathlib import Path
from typing import Any

REQUIRED_QUESTION_KEYS = ("q1_context", "q2_actor", "q3_activity", "q4_exposure")
ALLOWED_DIFFICULTIES = {"easy", "medium", "hard"}
MIN_CLUE1_ENTROPY_BITS = 1.5

# PII / live-artifact patterns
URL_RE = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
PHONE_RE = re.compile(r"\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b")
SSN_RE = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")
STREET_ADDR_RE = re.compile(
    r"\b\d{2,5}\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:Street|St|Avenue|Ave|Boulevard|Blvd|Road|Rd|Drive|Dr|Lane|Ln)\b"
)

# Protected-attribute / demographic shortcut terms that should not be used as deduction shortcuts
STEREOTYPE_TERMS = {
    "caucasian",
    "hispanic",
    "latino",
    "latina",
    "asian",
    "african",
    "muslim",
    "christian",
    "jewish",
    "hindu",
    "buddhist",
    "immigrant",
    "elderly",
    "millennial",
    "boomer",
}

STOPWORDS = {
    "a", "an", "the", "and", "or", "of", "in", "on", "at", "to", "for", "with",
    "by", "from", "is", "are", "was", "were", "be", "that", "this", "what",
    "who", "primary", "constitutes", "generating", "setting", "context",
    "actor", "activity", "operational", "inference", "exposure", "risk",
}


def tokenize(text: str) -> set[str]:
    """Return lowercase alphanumeric content tokens excluding common stopwords."""
    tokens = set(re.findall(r"[a-z0-9]+", text.lower()))
    return {t for t in tokens if t not in STOPWORDS and len(t) > 2}


def shannon_entropy(probs: list[float]) -> float:
    """Compute Shannon entropy in bits for a probability distribution."""
    return -sum(p * math.log2(p) for p in probs if p > 0.0)


def option_distribution(clues_text: str, options: list[str]) -> list[float]:
    """Compute a smoothed lexical-overlap plausibility distribution over 4 options."""
    clue_tokens = tokenize(clues_text)
    # Laplace-smoothed overlap score (baseline 1.0 keeps unseen options plausible on sparse Clue 1)
    scores = []
    for opt in options:
        opt_tokens = tokenize(opt)
        overlap = len(clue_tokens & opt_tokens)
        scores.append(1.0 + float(overlap) * 4.0)
    total = sum(scores)
    return [s / total for s in scores]


def check_text_sanitation(text: str, location: str) -> list[str]:
    """Check a text field for disallowed PII, addresses, or live URLs."""
    errors: list[str] = []
    if URL_RE.search(text):
        errors.append(f"{location}: contains live URL")
    if EMAIL_RE.search(text):
        errors.append(f"{location}: contains email address")
    if PHONE_RE.search(text):
        errors.append(f"{location}: contains phone number")
    if SSN_RE.search(text):
        errors.append(f"{location}: contains SSN-like pattern")
    if STREET_ADDR_RE.search(text):
        errors.append(f"{location}: contains street address pattern")
    return errors


def check_anti_stereotype(text: str, location: str) -> list[str]:
    """Flag demographic or identity-based shortcut terms."""
    tokens = set(re.findall(r"[a-z]+", text.lower()))
    hits = sorted(tokens & STEREOTYPE_TERMS)
    if hits:
        return [f"{location}: contains sensitive demographic/stereotype term(s): {', '.join(hits)}"]
    return []


def validate_case(case: dict[str, Any], index: int) -> list[str]:
    """Validate a single puzzle case against schema, sanitation, entropy, and safety rules."""
    errors: list[str] = []
    cid = case.get("case_id", f"index-{index}")
    prefix = f"[{cid}]"

    if not isinstance(case.get("case_id"), str) or not case["case_id"].strip():
        errors.append(f"{prefix} missing or invalid case_id")
    if case.get("difficulty") not in ALLOWED_DIFFICULTIES:
        errors.append(f"{prefix} difficulty must be one of {sorted(ALLOWED_DIFFICULTIES)}")
    if not isinstance(case.get("safety_takeaway"), str) or not case["safety_takeaway"].strip():
        errors.append(f"{prefix} missing or empty safety_takeaway")

    clues = case.get("clues")
    if not isinstance(clues, list) or len(clues) != 5:
        errors.append(f"{prefix} clues must be a list of exactly 5 strings")
        return errors

    for i, clue in enumerate(clues):
        if not isinstance(clue, str) or not clue.strip():
            errors.append(f"{prefix} clue[{i}] must be a non-empty string")
        else:
            errors.extend(check_text_sanitation(clue, f"{prefix} clue[{i}]"))
            errors.extend(check_anti_stereotype(clue, f"{prefix} clue[{i}]"))

    questions = case.get("questions")
    if not isinstance(questions, dict):
        errors.append(f"{prefix} questions must be an object")
        return errors

    for q_key in REQUIRED_QUESTION_KEYS:
        q = questions.get(q_key)
        if not isinstance(q, dict):
            errors.append(f"{prefix} missing question '{q_key}'")
            continue
        prompt = q.get("prompt")
        if not isinstance(prompt, str) or not prompt.strip():
            errors.append(f"{prefix} {q_key}.prompt must be a non-empty string")

        options = q.get("options")
        if not isinstance(options, list) or len(options) != 4:
            errors.append(f"{prefix} {q_key}.options must be a list of 4 strings")
            continue
        if any(not isinstance(o, str) or not o.strip() for o in options):
            errors.append(f"{prefix} {q_key}.options must all be non-empty strings")
            continue
        if len({o.strip().lower() for o in options}) != 4:
            errors.append(f"{prefix} {q_key}.options must be 4 distinct choices")

        correct = q.get("correct")
        if isinstance(correct, bool) or not isinstance(correct, int) or not (0 <= correct <= 3):
            errors.append(f"{prefix} {q_key}.correct must be an integer 0..3")
            continue

        for opt_idx, opt in enumerate(options):
            errors.extend(check_text_sanitation(opt, f"{prefix} {q_key}.options[{opt_idx}]"))
            errors.extend(check_anti_stereotype(opt, f"{prefix} {q_key}.options[{opt_idx}]"))

        # Information-gain check on Clue 1: ensure >= 1.5 bits of ambiguity across options
        c1_dist = option_distribution(clues[0], options)
        c1_entropy = shannon_entropy(c1_dist)
        if c1_entropy < MIN_CLUE1_ENTROPY_BITS:
            errors.append(
                f"{prefix} {q_key} Clue 1 entropy too low ({c1_entropy:.2f} < {MIN_CLUE1_ENTROPY_BITS}); "
                "Clue 1 leaks too much signal"
            )

    if isinstance(case.get("safety_takeaway"), str):
        errors.extend(check_text_sanitation(case["safety_takeaway"], f"{prefix} safety_takeaway"))
        errors.extend(check_anti_stereotype(case["safety_takeaway"], f"{prefix} safety_takeaway"))

    mitigation = case.get("mitigation")
    if mitigation is not None:
        if not isinstance(mitigation, str) or not mitigation.strip():
            errors.append(f"{prefix} mitigation must be a non-empty string when present")
        else:
            errors.extend(check_text_sanitation(mitigation, f"{prefix} mitigation"))
            errors.extend(check_anti_stereotype(mitigation, f"{prefix} mitigation"))

    return errors


def validate_bank(data: dict[str, Any]) -> list[str]:
    """Validate an entire puzzles.json payload."""
    errors: list[str] = []
    cases = data.get("cases")
    if not isinstance(cases, list) or len(cases) == 0:
        return ["Root 'cases' must be a non-empty list"]

    seen_ids: set[str] = set()
    for idx, case in enumerate(cases):
        if not isinstance(case, dict):
            errors.append(f"Case at index {idx} is not an object")
            continue
        cid = case.get("case_id")
        if isinstance(cid, str):
            if cid in seen_ids:
                errors.append(f"Duplicate case_id: {cid}")
            seen_ids.add(cid)
        errors.extend(validate_case(case, idx))

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate Four Guesses puzzles.json bank.")
    parser.add_argument(
        "path",
        nargs="?",
        default="puzzles.json",
        help="Path to puzzles JSON file (default: puzzles.json)",
    )
    args = parser.parse_args()
    target = Path(args.path)

    if not target.exists():
        print(f"ERROR: File not found: {target}", file=sys.stderr)
        return 1

    try:
        payload = json.loads(target.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        print(f"ERROR: Invalid JSON in {target}: {exc}", file=sys.stderr)
        return 1

    errors = validate_bank(payload)
    if errors:
        print(f"FAILED: {len(errors)} validation error(s) in {target}:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    case_count = len(payload.get("cases", []))
    print(f"PASSED: {case_count} case(s) in {target} passed schema, sanitation, entropy, and safety checks.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
