import json
import time
import unittest

from app import create_app
from poll_service import PollService


class ServerSentEventsTests(unittest.TestCase):
    def setUp(self):
        self.service = PollService()
        self.app = create_app(self.service)
        self.app.config.update(TESTING=True)
        self.hub = self.app.extensions["event_hub"]

    @staticmethod
    def read_event(chunk):
        payload = chunk.decode("utf-8")
        data = next(line[6:] for line in payload.splitlines() if line.startswith("data: "))
        return json.loads(data)

    def test_sse_starts_with_current_snapshot_and_broadcasts_vote_within_two_seconds(self):
        stream_client = self.app.test_client()
        response = stream_client.get("/events", buffered=False)
        try:
            stream = iter(response.response)
            initial = self.read_event(next(stream))
            self.assertEqual([item["votes"] for item in initial["options"]], [0, 0, 0])

            option_id = initial["options"][0]["id"]
            started = time.monotonic()
            mutator = self.app.test_client()
            result = mutator.post("/api/vote", json={"option_id": option_id})
            self.assertEqual(result.status_code, 200)
            updated = self.read_event(next(stream))
            self.assertEqual(updated["options"][0]["votes"], 1)
            self.assertLess(time.monotonic() - started, 2)
        finally:
            response.close()
        self.assertEqual(self.hub.subscriber_count, 0)

    def test_sse_broadcasts_new_option_within_two_seconds(self):
        response = self.app.test_client().get("/events", buffered=False)
        try:
            stream = iter(response.response)
            next(stream)
            started = time.monotonic()
            result = self.app.test_client().post("/api/options", json={"name": "炒麵"})
            self.assertEqual(result.status_code, 201)
            updated = self.read_event(next(stream))
            self.assertEqual(updated["options"][-1]["name"], "炒麵")
            self.assertEqual(updated["options"][-1]["votes"], 0)
            self.assertLess(time.monotonic() - started, 2)
        finally:
            response.close()
        self.assertEqual(self.hub.subscriber_count, 0)

    def test_stale_concurrent_snapshot_cannot_replace_newer_state(self):
        subscriber, _ = self.hub.subscribe()
        try:
            first, _ = self.service.vote("a", "initial-1")
            second, _ = self.service.vote("b", "initial-2")
            self.hub.publish(second)
            self.hub.publish(first)
            self.assertEqual(subscriber.get_nowait()["revision"], second["revision"])
        finally:
            self.hub.unsubscribe(subscriber)


if __name__ == "__main__":
    unittest.main()
