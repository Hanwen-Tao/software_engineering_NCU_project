import unittest

from app import create_app
from poll_service import PollService


class VoteApiTests(unittest.TestCase):
    def setUp(self):
        self.service = PollService()
        self.app = create_app(self.service)
        self.app.config.update(TESTING=True)
        self.client = self.app.test_client()

    def test_first_successful_vote_sets_one_year_httponly_cookie(self):
        option_id = self.service.snapshot()["options"][0]["id"]
        response = self.client.post("/api/vote", json={"option_id": option_id})
        self.assertEqual(response.status_code, 200)
        cookie = response.headers["Set-Cookie"]
        self.assertIn("Max-Age=31536000", cookie)
        self.assertIn("HttpOnly", cookie)
        self.assertIn("SameSite=Lax", cookie)

    def test_empty_vote_does_not_create_cookie_or_change_state(self):
        before = self.service.snapshot()
        response = self.client.post("/api/vote", json={})
        self.assertEqual(response.status_code, 400)
        self.assertNotIn("Set-Cookie", response.headers)
        self.assertEqual(self.service.snapshot(), before)

    def test_same_cookie_vote_does_not_accumulate_and_can_change(self):
        options = self.service.snapshot()["options"]
        self.client.post("/api/vote", json={"option_id": options[0]["id"]})
        same = self.client.post("/api/vote", json={"option_id": options[0]["id"]})
        self.assertFalse(same.json["changed"])
        self.assertEqual([item["votes"] for item in same.json["poll"]["options"]], [1, 0, 0])

        changed = self.client.post("/api/vote", json={"option_id": options[1]["id"]})
        self.assertTrue(changed.json["changed"])
        self.assertEqual([item["votes"] for item in changed.json["poll"]["options"]], [0, 1, 0])

    def test_distinct_clients_receive_distinct_votes(self):
        option_id = self.service.snapshot()["options"][0]["id"]
        first = self.app.test_client()
        second = self.app.test_client()
        first.post("/api/vote", json={"option_id": option_id})
        result = second.post("/api/vote", json={"option_id": option_id})
        self.assertEqual(result.json["poll"]["options"][0]["votes"], 2)

    def test_clearing_cookie_makes_browser_a_new_voter(self):
        option_id = self.service.snapshot()["options"][0]["id"]
        self.client.post("/api/vote", json={"option_id": option_id})
        self.client.delete_cookie("lunch_poll_voter")
        response = self.client.post("/api/vote", json={"option_id": option_id})
        self.assertEqual(response.json["poll"]["options"][0]["votes"], 2)
        self.assertIn("Set-Cookie", response.headers)


if __name__ == "__main__":
    unittest.main()
