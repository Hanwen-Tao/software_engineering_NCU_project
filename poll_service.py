"""In-memory poll state and vote operations."""

from threading import RLock
from typing import Any


INITIAL_OPTIONS = ("便當", "麵", "沙拉")


class PollError(ValueError):
    """A user-correctable poll operation error."""


class PollService:
    def __init__(self) -> None:
        self._lock = RLock()
        self._revision = 0
        self._options: list[dict[str, Any]] = [
            {"id": f"initial-{index}", "name": name, "votes": 0}
            for index, name in enumerate(INITIAL_OPTIONS, start=1)
        ]
        self._votes: dict[str, str] = {}

    @staticmethod
    def _duplicate_key(name: str) -> str:
        return name.translate(str.maketrans("ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz"))

    def snapshot(self) -> dict[str, Any]:
        with self._lock:
            return {
                "question": "今天午餐要吃什麼？",
                "revision": self._revision,
                "options": [dict(option) for option in self._options],
            }

    def vote(self, voter_id: str, option_id: str) -> tuple[dict[str, Any], bool]:
        with self._lock:
            option = next((item for item in self._options if item["id"] == option_id), None)
            if option is None:
                raise PollError("請選擇有效的投票選項。")

            previous_id = self._votes.get(voter_id)
            if previous_id == option_id:
                return self.snapshot(), False

            if previous_id is not None:
                previous = next(item for item in self._options if item["id"] == previous_id)
                previous["votes"] -= 1
            option["votes"] += 1
            self._votes[voter_id] = option_id
            self._revision += 1
            return self.snapshot(), True

    def add_option(self, name: str) -> dict[str, Any]:
        cleaned = name.strip()
        if not cleaned:
            raise PollError("選項名稱不可空白。")

        key = self._duplicate_key(cleaned)
        with self._lock:
            if any(self._duplicate_key(item["name"]) == key for item in self._options):
                raise PollError("此選項已存在。")
            option = {"id": f"option-{len(self._options) + 1}", "name": cleaned, "votes": 0}
            self._options.append(option)
            self._revision += 1
            return self.snapshot()
