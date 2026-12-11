import os

_raw = os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173")
FRONTEND_ORIGINS = [o.strip() for o in _raw.split(",") if o.strip()]

FRONTEND_ORIGIN = FRONTEND_ORIGINS[0] if FRONTEND_ORIGINS else "http://localhost:5173"

def trust_proxy():
    """Whether to treat this process as sitting behind a reverse proxy
    (Render, nginx, etc.). When true, Flask/Werkzeug may use the
    *rightmost* forwarded-for hop that the proxy itself added. When
    false, we ignore X-Forwarded-For entirely so callers cannot spoof
    their IP for rate limits."""
    raw = os.environ.get("TRUST_PROXY", "").strip().lower()
    if raw in ("1", "true", "yes", "on"):
        return True
    if raw in ("0", "false", "no", "off"):
        return False
    return os.environ.get("RENDER", "").strip().lower() in ("1", "true")
