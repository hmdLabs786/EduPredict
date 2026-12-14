from flask import Blueprint, request, jsonify, session
from pymongo.errors import DuplicateKeyError
import db
from extensions import login_required

institutions_bp = Blueprint("institutions", __name__, url_prefix="/api/institutions")

VALID_INSTITUTION_TYPES = ("School", "College", "University")


@institutions_bp.route("", methods=["GET"])
def list_institutions_route():
    """Public search & list so Teachers, Students, and Analysts can search during registration."""
    search_query = (
        request.args.get("search")
        or request.args.get("q")
        or request.args.get("query")
        or ""
    ).strip()
    items = db.list_institutions(search_query=search_query)
    return jsonify({"institutions": items, "count": len(items)}), 200


@institutions_bp.route("", methods=["POST"])
@login_required(roles=["admin"])
def create_institution_route():
    data = request.get_json(force=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Expected a JSON object"}), 400

    institution_id = (data.get("institution_id") or "").strip()
    name = (data.get("name") or "").strip()
    inst_type = (data.get("type") or "").strip()
    city = (data.get("city") or "").strip()
    address = (data.get("address") or "").strip()
    contact_email = (data.get("contact_email") or "").strip()
    classes = data.get("classes") or []

    if not institution_id or not name:
        return jsonify({"error": "institution_id and name are required"}), 400
    if inst_type not in VALID_INSTITUTION_TYPES:
        return jsonify({"error": f"type must be one of {', '.join(VALID_INSTITUTION_TYPES)}"}), 400
    if not isinstance(classes, list) or not all(isinstance(c, str) and c.strip() for c in classes):
        return jsonify({"error": "classes must be a list of non-empty strings"}), 400
    classes = [c.strip() for c in classes]

    try:
        doc = db.create_institution(
            institution_id=institution_id,
            name=name,
            inst_type=inst_type,
            city=city,
            address=address,
            contact_email=contact_email,
            classes=classes,
        )
    except DuplicateKeyError:
        return jsonify({"error": f"Institution '{institution_id}' already exists"}), 409

    db.log_action(session["user"]["username"], "admin", "create-institution", target=institution_id)
    db.create_notification(
        "admin",
        "Institution Created",
        f"Institution {name} ({institution_id}) was created.",
        category="institution",
    )
    return jsonify({"message": "Institution created", "institution": doc}), 201


@institutions_bp.route("/<institution_id>", methods=["PATCH"])
@login_required(roles=["admin"])
def update_institution_route(institution_id):
    data = request.get_json(force=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Expected a JSON object"}), 400

    updates = {}
    if "name" in data:
        name = (data.get("name") or "").strip()
        if not name:
            return jsonify({"error": "name cannot be empty"}), 400
        updates["name"] = name
    if "type" in data:
        inst_type = (data.get("type") or "").strip()
        if inst_type not in VALID_INSTITUTION_TYPES:
            return jsonify({"error": f"type must be one of {', '.join(VALID_INSTITUTION_TYPES)}"}), 400
        updates["type"] = inst_type
    for field in ("city", "address", "contact_email"):
        if field in data:
            updates[field] = (data.get(field) or "").strip()
    if "classes" in data:
        classes = data.get("classes")
        if not isinstance(classes, list) or not all(isinstance(c, str) and c.strip() for c in classes):
            return jsonify({"error": "classes must be a list of non-empty strings"}), 400
        updates["classes"] = [c.strip() for c in classes]

    updated = db.update_institution(institution_id, updates)
    if not updated:
        return jsonify({"error": "Institution not found"}), 404
    db.log_action(session["user"]["username"], "admin", "update-institution", target=institution_id)
    db.create_notification(
        "admin",
        "Institution Updated",
        f"Institution {updated.get('name', institution_id)} ({institution_id}) was updated.",
        category="institution",
    )
    return jsonify({"message": "Institution updated", "institution": updated}), 200


@institutions_bp.route("/<institution_id>", methods=["DELETE"])
@login_required(roles=["admin"])
def delete_institution_route(institution_id):
    if not db.delete_institution(institution_id):
        return jsonify({"error": "Institution not found"}), 404
    db.log_action(session["user"]["username"], "admin", "delete-institution", target=institution_id)
    db.create_notification(
        "admin",
        "Institution Removed",
        f"Institution {institution_id} was removed from the platform.",
        category="institution",
    )
    return jsonify({"message": f"Institution '{institution_id}' deleted"}), 200
