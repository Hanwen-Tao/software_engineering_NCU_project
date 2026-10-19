import re
import unittest

from app import create_app
from poll_service import PollService


class PageAndOptionsApiTests(unittest.TestCase):
    def setUp(self):
        self.service = PollService()
        self.app = create_app(self.service)
        self.app.config.update(TESTING=True)
        self.client = self.app.test_client()

    def test_homepage_renders_question_options_and_single_select_controls(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        page = response.get_data(as_text=True)
        self.assertIn("今天午餐要吃什麼？", page)
        positions = [page.index(name) for name in ("便當", "麵", "沙拉")]
        self.assertEqual(positions, sorted(positions))
        self.assertEqual(len(re.findall(r'type="radio"', page)), 3)
        self.assertIn('name="option_id"', page)
        self.assertLess(page.index('<form id="vote-form">'), page.index('<section id="options"'))
        self.assertLess(page.index("</section>"), page.index('<button type="submit">送出投票</button>'))
        self.assertIn("0 票", page)
        self.assertNotIn("%", page)
        self.assertIn("新增選項", page)
        self.assertIn('href="/static/style.css"', page)

    def test_add_option_endpoint_trims_and_returns_updated_snapshot(self):
        response = self.client.post("/api/options", json={"name": "  炒飯  "})
        self.assertEqual(response.status_code, 201)
        added = response.json["poll"]["options"][-1]
        self.assertEqual(added["name"], "炒飯")
        self.assertEqual(added["votes"], 0)

    def test_add_option_endpoint_rejects_blank_and_case_insensitive_duplicate(self):
        for name in ("  ", None):
            with self.subTest(name=name):
                response = self.client.post("/api/options", json={"name": name})
                self.assertEqual(response.status_code, 400)
        self.client.post("/api/options", json={"name": "Fries"})
        duplicate = self.client.post("/api/options", json={"name": " FRIES "})
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(len(self.service.snapshot()["options"]), 4)


if __name__ == "__main__":
    unittest.main()
