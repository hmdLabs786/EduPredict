from flask import Blueprint, jsonify, request, session
import db
import analytics
from extensions import login_required

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api")


def _admin_institution_filter():
    user = session.get("user") or {}
    if user.get("role") != "admin":
        return None
    inst_id = (request.args.get("institution_id") or "").strip()
    if not inst_id:
        return None
    return {"$or": [{"institution_id": inst_id}, {"school_id": inst_id}]}


# KPI numbers and cohort metrics for the Admin/Analyst dashboards.
@dashboard_bp.route("/dashboard/summary", methods=["GET"])
@login_required(roles=["admin", "teacher", "analyst"])
def dashboard_summary():
    return jsonify(db.student_dashboard_summary(filter_query=_admin_institution_filter())), 200


@dashboard_bp.route("/analytics/correlations", methods=["GET"])
@login_required(roles=["admin", "analyst"])
def correlations():
    return jsonify({
        "correlations": db.student_feature_correlations(analytics.NUMERIC_COLS)
    }), 200


@dashboard_bp.route("/analytics/trend", methods=["GET"])
@login_required(roles=["admin", "analyst"])
def risk_trend():
    return jsonify({"trend": db.student_risk_trend(filter_query=_admin_institution_filter())}), 200
