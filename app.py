import secrets
import json
from queue import Empty

from flask import Flask, Response, jsonify, make_response, render_template, request, stream_with_context

from event_hub import EventHub
from poll_service import PollError, PollService


def create_app(service: PollService | None = None) -> Flask:
    app = Flask(__name__)
    app.extensions["poll_service"] = service or PollService()
    app.extensions["event_hub"] = EventHub(app.extensions["poll_service"].snapshot())

    @app.get("/")
    def index():
        poll = app.extensions["poll_service"].snapshot()
        return render_template("index.html", poll=poll)

    @app.post("/api/vote")
    def vote():
        payload = request.get_json(silent=True) or {}
        option_id = payload.get("option_id")
        voter_id = request.cookies.get("lunch_poll_voter") or secrets.token_urlsafe(32)
        try:
            poll, changed = app.extensions["poll_service"].vote(voter_id, option_id or "")
        except PollError as error:
            return jsonify({"error": str(error)}), 400
        if changed:
            app.extensions["event_hub"].publish(poll)

        response = make_response(jsonify({"poll": poll, "changed": changed}))
        if not request.cookies.get("lunch_poll_voter"):
            response.set_cookie(
                "lunch_poll_voter",
                voter_id,
                max_age=365 * 24 * 60 * 60,
                httponly=True,
                samesite="Lax",
                secure=request.is_secure,
            )
        return response

    @app.post("/api/options")
    def add_option():
        payload = request.get_json(silent=True) or {}
        name = payload.get("name")
        if not isinstance(name, str):
            name = ""
        try:
            poll = app.extensions["poll_service"].add_option(name)
        except PollError as error:
            return jsonify({"error": str(error)}), 400
        app.extensions["event_hub"].publish(poll)
        return jsonify({"poll": poll}), 201

    @app.get("/events")
    def events():
        hub: EventHub = app.extensions["event_hub"]

        @stream_with_context
        def stream():
            subscriber, initial = hub.subscribe()
            try:
                yield f"event: snapshot\ndata: {json.dumps(initial, ensure_ascii=False)}\n\n"
                while True:
                    try:
                        snapshot = subscriber.get(timeout=15)
                        yield f"event: snapshot\ndata: {json.dumps(snapshot, ensure_ascii=False)}\n\n"
                    except Empty:
                        yield ": keep-alive\n\n"
            finally:
                hub.unsubscribe(subscriber)

        return Response(
            stream(),
            mimetype="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, threaded=True)
