import unittest

from app import create_app


class LunchPollAcceptanceTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app()
        self.app.config.update(TESTING=True)
        self.client = self.app.test_client()

    def test_full_vote_option_and_restart_flow(self):
        initial = self.client.get("/").get_data(as_text=True)
        self.assertIn("今天午餐要吃什麼？", initial)
        self.assertLess(initial.index("便當"), initial.index("麵"))
        self.assertLess(initial.index("麵"), initial.index("沙拉"))
        service = self.app.extensions["poll_service"]
        initial_options = service.snapshot()["options"]

        first_vote = self.client.post("/api/vote", json={"option_id": initial_options[0]["id"]})
        self.assertEqual(first_vote.status_code, 200)
        repeated_vote = self.client.post("/api/vote", json={"option_id": initial_options[0]["id"]})
        self.assertEqual([item["votes"] for item in repeated_vote.json["poll"]["options"]], [1, 0, 0])

        old_cookie_state = service.snapshot()
        empty_vote = self.client.post("/api/vote", json={})
        self.assertEqual(empty_vote.status_code, 400)
        self.assertEqual(service.snapshot(), old_cookie_state)

        changed_vote = self.client.post("/api/vote", json={"option_id": initial_options[1]["id"]})
        self.assertEqual([item["votes"] for item in changed_vote.json["poll"]["options"]], [0, 1, 0])

        other_browser = self.app.test_client()
        other_vote = other_browser.post("/api/vote", json={"option_id": initial_options[2]["id"]})
        self.assertEqual([item["votes"] for item in other_vote.json["poll"]["options"]], [0, 1, 1])

        added = self.client.post("/api/options", json={"name": "  炒飯  "})
        self.assertEqual(added.status_code, 201)
        self.assertEqual(added.json["poll"]["options"][-1]["name"], "炒飯")
        self.assertEqual(added.json["poll"]["options"][-1]["votes"], 0)
        self.assertEqual(self.client.post("/api/options", json={"name": "  "}).status_code, 400)
        self.assertEqual(self.client.post("/api/options", json={"name": "FRIES"}).status_code, 201)
        self.assertEqual(self.client.post("/api/options", json={"name": " fries "}).status_code, 400)

        restarted_app = create_app()
        restarted_app.config.update(TESTING=True)
        restarted_service = restarted_app.extensions["poll_service"]
        restarted = restarted_app.test_client().get("/").get_data(as_text=True)
        self.assertNotIn("炒飯", restarted)
        self.assertEqual([item["name"] for item in restarted_service.snapshot()["options"]], ["便當", "麵", "沙拉"])
        self.assertEqual([item["votes"] for item in restarted_service.snapshot()["options"]], [0, 0, 0])


if __name__ == "__main__":
    unittest.main()
