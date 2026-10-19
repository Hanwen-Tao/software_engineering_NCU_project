import unittest

from poll_service import INITIAL_OPTIONS, PollError, PollService


class PollServiceTests(unittest.TestCase):
    def setUp(self):
        self.service = PollService()

    def test_initial_snapshot_has_expected_question_order_and_zero_votes(self):
        snapshot = self.service.snapshot()
        self.assertEqual(snapshot["question"], "今天午餐要吃什麼？")
        self.assertEqual([option["name"] for option in snapshot["options"]], list(INITIAL_OPTIONS))
        self.assertEqual([option["votes"] for option in snapshot["options"]], [0, 0, 0])

    def test_first_vote_same_vote_and_change_vote(self):
        options = self.service.snapshot()["options"]
        self.service.vote("browser-a", options[0]["id"])
        same_snapshot, changed = self.service.vote("browser-a", options[0]["id"])
        self.assertFalse(changed)
        self.assertEqual([option["votes"] for option in same_snapshot["options"]], [1, 0, 0])

        changed_snapshot, changed = self.service.vote("browser-a", options[1]["id"])
        self.assertTrue(changed)
        self.assertEqual([option["votes"] for option in changed_snapshot["options"]], [0, 1, 0])

    def test_different_voters_are_counted_separately(self):
        option_id = self.service.snapshot()["options"][0]["id"]
        self.service.vote("browser-a", option_id)
        snapshot, _ = self.service.vote("browser-b", option_id)
        self.assertEqual(snapshot["options"][0]["votes"], 2)

    def test_empty_or_invalid_vote_does_not_change_existing_vote(self):
        options = self.service.snapshot()["options"]
        self.service.vote("browser-a", options[0]["id"])
        for option_id in ("", "unknown"):
            with self.subTest(option_id=option_id):
                with self.assertRaises(PollError):
                    self.service.vote("browser-a", option_id)
                self.assertEqual([item["votes"] for item in self.service.snapshot()["options"]], [1, 0, 0])

    def test_added_option_is_trimmed_appended_and_starts_at_zero(self):
        snapshot = self.service.add_option("  炒飯  ")
        self.assertEqual([item["name"] for item in snapshot["options"]], [*INITIAL_OPTIONS, "炒飯"])
        self.assertEqual(snapshot["options"][-1]["votes"], 0)

    def test_blank_option_is_rejected(self):
        before = self.service.snapshot()
        for name in ("", " \t "):
            with self.subTest(name=name):
                with self.assertRaises(PollError):
                    self.service.add_option(name)
        self.assertEqual(self.service.snapshot(), before)

    def test_duplicate_name_ignores_ascii_case_and_surrounding_space(self):
        self.service.add_option(" Fries ")
        with self.assertRaises(PollError):
            self.service.add_option("FRIES")

    def test_duplicate_key_only_folds_ascii_english_letters(self):
        self.service.add_option("ß")
        self.service.add_option("SS")


if __name__ == "__main__":
    unittest.main()
