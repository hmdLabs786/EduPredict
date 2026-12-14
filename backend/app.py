import json
import os
import time
import secrets
import sys
from datetime import timedelta
from flask import Flask, request, jsonify, session
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

import db
from extensions import stats
from config import FRONTEND_ORIGINS, trust_proxy

from blueprints.auth import auth_bp
from blueprints.admin import admin_bp
from blueprints.students import students_bp
from blueprints.predictions import predictions_bp
from blueprints.alerts import alerts_bp
from blueprints.dashboard import dashboard_bp
from blueprints.feedback import feedback_bp
from blueprints.engagement import engagement_bp
from blueprints.institutions import institutions_bp
from blueprints.notifications import notifications_bp
from blueprints.messages import messages_bp

app = Flask(__name__)

_session_idle_timeout = int(os.environ.get("SESSION_IDLE_TIMEOUT_SECONDS", "1800"))
if _session_idle_timeout <= 0:
    raise ValueError("SESSION_IDLE_TIMEOUT_SECONDS must be a positive integer")

_secret = os.environ.get("FLASK_SECRET_KEY")
if not _secret:
    print(
        "WARNING: FLASK_SECRET_KEY is not set. Using a random per-process "
        "secret — all sessions will be invalidated on every restart/redeploy. "
        "Set FLASK_SECRET_KEY in your environment to fix this.",
        file=sys.stderr,
    )
    _secret = secrets.token_hex(32)
app.secret_key = _secret

app.config.update(
    SESSION_COOKIE_SAMESITE="None",
    SESSION_COOKIE_SECURE=True,
    SESSION_COOKIE_HTTPONLY=True,
    PERMANENT_SESSION_LIFETIME=timedelta(seconds=_session_idle_timeout),
    SESSION_IDLE_TIMEOUT_SECONDS=_session_idle_timeout,
    MAX_CONTENT_LENGTH=5 * 1024 * 1024,
)
_cors_origins = list(dict.fromkeys([*FRONTEND_ORIGINS, "http://localhost", "http://127.0.0.1"]))
CORS(app, supports_credentials=True, origins=_cors_origins)

if trust_proxy():
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)

@app.before_request
def _track_request_start():
    request._start_time = time.time()
    if "user" in session or "pending_2fa_username" in session:
        now = time.time()
        last_activity = session.get("_last_activity")
        if last_activity is not None and (
            not isinstance(last_activity, (int, float))
            or last_activity > now
            or now - last_activity >= app.config["SESSION_IDLE_TIMEOUT_SECONDS"]
        ):
            session.clear()
            return
        session["_last_activity"] = now
        session.permanent = True

@app.after_request
def _track_request_end(response):
    duration = time.time() - getattr(request, "_start_time", time.time())
    stats["request_count"] += 1
    stats["total_duration"] += duration
    if response.status_code >= 500:
        stats["errors"] += 1
    if "user" in session or "pending_2fa_username" in session:
        session["_last_activity"] = time.time()
        session.permanent = True
    return response

@app.after_request
def _apply_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    if response.mimetype != "text/event-stream" and (
        "user" in session or request.path.startswith("/api/")
    ):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response

app.register_blueprint(auth_bp)
app.register_blueprint(admin_bp)
app.register_blueprint(students_bp)
app.register_blueprint(predictions_bp)
app.register_blueprint(alerts_bp)
app.register_blueprint(dashboard_bp)
app.register_blueprint(feedback_bp)
app.register_blueprint(engagement_bp)
app.register_blueprint(institutions_bp)
app.register_blueprint(notifications_bp)
app.register_blueprint(messages_bp)

@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200

@app.route("/api/about", methods=["GET"])
def about():
    return jsonify(
        {
            "project": "EduPredict",
            "author": "Built by Muhammad Habban Madani",
            "copyright": "Built by Muhammad Habban Madani — © 2026 — All Rights Reserved",
        }
    ), 200

@app.route("/api/flags", methods=["GET"])
def feature_flags():
    flags_path = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "config",
        "feature_flags.json",
    )
    with open(flags_path, "r", encoding="utf-8") as f:
        return jsonify(json.load(f)), 200

@app.errorhandler(400)
def handle_400(e):
    return jsonify({"error": "Bad request.", "status": 400}), 400

@app.errorhandler(401)
def handle_401(e):
    return jsonify({"error": "Not authenticated.", "status": 401}), 401

@app.errorhandler(403)
def handle_403(e):
    return jsonify({"error": "Forbidden.", "status": 403}), 403

@app.errorhandler(404)
def handle_404(e):
    return jsonify({"error": "Not found.", "status": 404}), 404

@app.errorhandler(405)
def handle_405(e):
    return jsonify({"error": "Method not allowed.", "status": 405}), 405

@app.errorhandler(500)
def handle_500(e):
    return jsonify({"error": "Internal server error.", "status": 500}), 500

@app.errorhandler(503)
def handle_503(e):
    return jsonify({"error": "Service temporarily unavailable.", "status": 503}), 503

db.init_indexes()
db.migrate_legacy_defaults()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=os.environ.get("FLASK_DEBUG", "false").lower() == "true")
