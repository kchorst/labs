"""Unit tests for the Four Guesses automated puzzle validator."""

from __future__ import annotations

import copy
import json
import unittest
from pathlib import Path

from scripts.validate_puzzles import validate_bank, validate_case


ROOT = Path(__file__).resolve().parent.parent


class TestPuzzleValidator(unittest.TestCase):
    def setUp(self) -> None:
        self.payload = json.loads((ROOT / "puzzles.json").read_text(encoding="utf-8"))
        self.sample_case = copy.deepcopy(self.payload["cases"][0])

    def test_real_puzzles_bank_passes(self) -> None:
        errors = validate_bank(self.payload)
        self.assertEqual(errors, [], f"Expected 0 errors, got: {errors}")

    def test_rejects_boolean_correct_index(self) -> None:
        bad = copy.deepcopy(self.sample_case)
        bad["questions"]["q1_context"]["correct"] = True
        errors = validate_case(bad, 0)
        self.assertTrue(any("correct must be an integer 0..3" in e for e in errors))

    def test_rejects_live_url_and_email_pii(self) -> None:
        bad = copy.deepcopy(self.sample_case)
        bad["clues"][1] = "User visits https://example.com/login using alice@example.org."
        errors = validate_case(bad, 0)
        self.assertTrue(any("live URL" in e for e in errors))
        self.assertTrue(any("email address" in e for e in errors))

    def test_rejects_low_clue1_entropy(self) -> None:
        bad = copy.deepcopy(self.sample_case)
        bad["clues"][0] = "Enterprise Technology division boots up."
        errors = validate_case(bad, 0)
        self.assertTrue(any("Clue 1 entropy too low" in e for e in errors))

    def test_rejects_stereotype_shortcut_term(self) -> None:
        bad = copy.deepcopy(self.sample_case)
        bad["clues"][2] = "An elderly commuter checks a transit schedule."
        errors = validate_case(bad, 0)
        self.assertTrue(any("stereotype" in e for e in errors))

    def test_rejects_duplicate_case_ids(self) -> None:
        dup = {"cases": [copy.deepcopy(self.sample_case), copy.deepcopy(self.sample_case)]}
        errors = validate_bank(dup)
        self.assertTrue(any("Duplicate case_id" in e for e in errors))


if __name__ == "__main__":
    unittest.main()
