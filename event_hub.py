"""In-process SSE fan-out for the single-process poll service."""

from copy import deepcopy
from queue import Empty, Full, Queue
from threading import RLock
from typing import Any


class EventHub:
    def __init__(self, initial_snapshot: dict[str, Any]) -> None:
        self._lock = RLock()
        self._latest = deepcopy(initial_snapshot)
        self._subscribers: set[Queue[dict[str, Any]]] = set()

    def subscribe(self) -> tuple[Queue[dict[str, Any]], dict[str, Any]]:
        subscriber: Queue[dict[str, Any]] = Queue(maxsize=1)
        with self._lock:
            self._subscribers.add(subscriber)
            return subscriber, deepcopy(self._latest)

    def unsubscribe(self, subscriber: Queue[dict[str, Any]]) -> None:
        with self._lock:
            self._subscribers.discard(subscriber)

    def publish(self, snapshot: dict[str, Any]) -> None:
        with self._lock:
            if snapshot["revision"] <= self._latest["revision"]:
                return
            self._latest = deepcopy(snapshot)
            for subscriber in tuple(self._subscribers):
                if subscriber.full():
                    try:
                        subscriber.get_nowait()
                    except Empty:
                        pass
                try:
                    subscriber.put_nowait(deepcopy(snapshot))
                except Full:
                    # A concurrent disconnect can race with queue delivery.
                    continue

    @property
    def subscriber_count(self) -> int:
        with self._lock:
            return len(self._subscribers)
