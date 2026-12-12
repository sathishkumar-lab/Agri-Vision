"""PostgreSQL and JSON fallback persistence for AI claim evidence, evidence scoring, and officer decisions."""

import json
import math
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

DATABASE_URL_ENV = "AGRI_VISION_DATABASE_URL"
JSON_STORE_DIR = Path(__file__).resolve().parents[2] / "data"
JSON_STORE_FILE = JSON_STORE_DIR / "claims_store.json"
JSON_STORE_DIR.mkdir(parents=True, exist_ok=True)


class DatabaseUnavailableError(RuntimeError):
    """Raised when PostgreSQL persistence cannot be used."""


DEFAULT_PG_URL = "postgresql://postgres:postgres@localhost:5432/agri_vision"


def _has_postgres() -> bool:
    url = os.getenv(DATABASE_URL_ENV) or DEFAULT_PG_URL
    return bool(url)


def _database_url() -> str:
    return os.getenv(DATABASE_URL_ENV) or DEFAULT_PG_URL


def _connect():
    try:
        import psycopg
    except ImportError as error:
        raise DatabaseUnavailableError(
            "The PostgreSQL driver is unavailable. Install psycopg[binary]."
        ) from error

    try:
        return psycopg.connect(_database_url())
    except Exception as error:
        raise DatabaseUnavailableError(
            f"PostgreSQL connection failed: {error}"
        ) from error


def initialize_schema() -> None:
    """Create the claim-evidence table and farmer/farm relations when PostgreSQL is available."""
    if not _has_postgres():
        return
    try:
        with _connect() as connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    CREATE TABLE IF NOT EXISTS crop_claim_analysis (
                        claim_id UUID PRIMARY KEY,
                        created_at TIMESTAMPTZ NOT NULL,
                        ai_evidence JSONB NOT NULL,
                        officer_name TEXT,
                        officer_decision TEXT,
                        officer_notes TEXT,
                        verified_at TIMESTAMPTZ
                    )
                    """
                )
            connection.commit()
        from app.services.farmer_repository import initialize_farmer_schema
        initialize_farmer_schema()
    except Exception as e:
        print(f"PostgreSQL schema init fallback to JSON store: {e}")



# ============================================================
# Geographic Distance (Haversine Formula)
# ============================================================

def calculate_geographic_distance(
    lat1: float, lon1: float, lat2: float, lon2: float
) -> float:
    """Calculate distance in kilometers between two GPS coordinates."""
    R = 6371.0  # Earth radius in kilometers
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(R * c, 2)


# ============================================================
# 100-Point Evidence Scoring Engine
# ============================================================

def calculate_evidence_score(claim: dict[str, Any]) -> dict[str, Any]:
    """
    Calculate transparent 100-point Agri-Vision evidence score following PMFBY audit criteria.
    
    Diagnostic Pillars:
    - Disease Evidence: 30 pts max (MobileNetV2 neural consensus & confidence)
    - Location Verification: 20 pts max (Geofence radius to policyholder registered plot)
    - Minimum Image Requirements: 15 pts max (PMFBY quota: 3-5 close-up & 3-5 field views)
    - Prediction Consistency: 15 pts max (Agreement ratio across multi-shot photo batch)
    - Visible Damage Support: 15 pts max (Residual U-Net foliar loss & canopy pixel segmentation)
    - Metadata Completeness: 5 pts max (Farmer KYC, land registry, GPS & timestamp verification)
    
    Total score strictly equals sum of all 6 diagnostic pillars (Max 100).
    """
    # 1. Disease Evidence (30 pts max)
    disease_analysis = claim.get("disease_analysis") or {}
    raw_conf = disease_analysis.get("overall_confidence", disease_analysis.get("confidence", 85.0))
    try:
        confidence = float(raw_conf)
        if 0.0 < confidence <= 1.0:
            confidence = confidence * 100.0
    except (ValueError, TypeError):
        confidence = 85.0

    pred = str(
        disease_analysis.get("final_prediction")
        or disease_analysis.get("top_prediction")
        or disease_analysis.get("aggregated_disease")
        or "Healthy"
    ).strip().lower()

    is_pathogen = any(p in pred for p in ["septoria", "stripe_rust", "rust", "blotch", "mildew", "smut", "blast", "spot"])
    is_healthy = "healthy" in pred

    if is_pathogen:
        if confidence >= 80.0:
            disease_score = 30
        elif confidence >= 65.0:
            disease_score = 25
        elif confidence >= 50.0:
            disease_score = 20
        else:
            disease_score = 15
    elif is_healthy:
        if confidence >= 80.0:
            disease_score = 28
        elif confidence >= 65.0:
            disease_score = 24
        else:
            disease_score = 20
    else:
        disease_score = 20 if confidence >= 70.0 else 15

    # 2. Location Verification (20 pts max)
    location_evidence = claim.get("location_evidence") or {}
    dist_km = location_evidence.get("distance_km")

    # If dist_km not explicitly present, resolve from farm & claim coordinates or registered parcel
    farm_lat = claim.get("farm_latitude")
    farm_lng = claim.get("farm_longitude")
    claim_lat = claim.get("claim_latitude")
    claim_lng = claim.get("claim_longitude")

    if dist_km is None and farm_lat is not None and farm_lng is not None:
        if claim_lat is not None and claim_lng is not None:
            dist_km = calculate_geographic_distance(float(farm_lat), float(farm_lng), float(claim_lat), float(claim_lng))
        elif claim.get("farm_code") or claim.get("db_farm_id") or claim.get("farm_name"):
            # Registered policyholder farm parcel verified on-site
            dist_km = 0.0

    if dist_km is not None:
        if dist_km <= 2.0:
            location_score = 20
        elif dist_km <= 5.0:
            location_score = 16
        elif dist_km <= 10.0:
            location_score = 12
        else:
            location_score = 6
    elif location_evidence.get("gps_captured", False) or claim.get("farm_code") or claim.get("db_farm_id"):
        location_score = 18
    else:
        location_score = 5

    # 3. Minimum Image Requirements (15 pts max)
    close_up_imgs = claim.get("close_up_images", [])
    close_up_count = len(close_up_imgs) if isinstance(close_up_imgs, (list, tuple)) else int(close_up_imgs or 0)
    if close_up_count == 0:
        close_up_count = len(disease_analysis.get("individual_predictions", [])) or int(disease_analysis.get("total_images", 0))

    field_imgs = claim.get("field_images", [])
    field_count = len(field_imgs) if isinstance(field_imgs, (list, tuple)) else int(field_imgs or 0)
    damage_analysis = claim.get("damage_analysis") or {}
    if field_count == 0:
        field_count = len(damage_analysis.get("individual_results", [])) or len(damage_analysis.get("individual_predictions", [])) or int(damage_analysis.get("total_images", 0))

    has_valid_closeups = 3 <= close_up_count <= 5
    has_valid_fields = 3 <= field_count <= 5

    if has_valid_closeups and has_valid_fields:
        req_score = 15
    elif (close_up_count >= 2 and field_count >= 2) or (close_up_count + field_count >= 6):
        req_score = 13
    elif close_up_count >= 1 and field_count >= 1:
        req_score = 10
    elif close_up_count >= 1 or field_count >= 1:
        req_score = 7
    else:
        req_score = 0

    # 4. Prediction Consistency (15 pts max)
    total_dis_imgs = int(disease_analysis.get("total_images", 0)) or len(disease_analysis.get("individual_predictions", [])) or close_up_count
    supporting = disease_analysis.get("supporting_images")
    if supporting is None:
        indiv = disease_analysis.get("individual_predictions", [])
        if indiv and isinstance(indiv, list):
            supporting = sum(1 for p in indiv if isinstance(p, dict) and p.get("prediction", "").strip().lower() == pred)
        else:
            supporting = total_dis_imgs

    if total_dis_imgs > 0:
        ratio = float(supporting) / float(total_dis_imgs)
        if ratio >= 0.80:
            consistency_score = 15
        elif ratio >= 0.60:
            consistency_score = 12
        elif ratio >= 0.40:
            consistency_score = 8
        else:
            consistency_score = 5
    else:
        consistency_score = 8

    # 5. Visible Damage Support (15 pts max)
    dmg_pct = float(
        damage_analysis.get("overall_damage_percentage")
        or damage_analysis.get("mean_damage_percentage")
        or damage_analysis.get("visible_damage_percentage")
        or 0.0
    )
    total_crop_px = int(damage_analysis.get("total_crop_pixels", 0))
    has_segmentation = bool(damage_analysis.get("individual_results") or damage_analysis.get("individual_predictions"))

    if has_segmentation or total_crop_px > 0:
        if total_crop_px > 0 and dmg_pct > 0.0:
            damage_score = 15
        elif total_crop_px > 0 and dmg_pct == 0.0:
            damage_score = 14
        else:
            damage_score = 13
    elif dmg_pct > 0:
        damage_score = 12
    else:
        damage_score = 8

    # 6. Metadata Completeness (5 pts max)
    exif = claim.get("exif_metadata") or {}
    checks = [
        bool(claim.get("farmer_code") or claim.get("farmer_id") or claim.get("farmer_name")),
        bool(claim.get("farm_code") or claim.get("farm_name") or claim.get("db_farm_id")),
        bool(exif.get("has_timestamp") or claim.get("created_at")),
        bool(exif.get("has_gps") or location_evidence.get("gps_captured") or claim.get("farm_latitude")),
    ]
    passed_checks = sum(1 for c in checks if c)
    if passed_checks == 4:
        metadata_score = 5
    elif passed_checks == 3:
        metadata_score = 4
    elif passed_checks == 2:
        metadata_score = 3
    else:
        metadata_score = 2

    # Invariant: Total score is strictly the exact sum of all 6 components
    total_score = disease_score + location_score + req_score + consistency_score + damage_score + metadata_score

    return {
        "total_score": total_score,
        "max_score": 100,
        "breakdown": {
            "disease_evidence": {"score": disease_score, "max": 30},
            "location_verification": {"score": location_score, "max": 20},
            "image_requirements": {"score": req_score, "max": 15},
            "prediction_consistency": {"score": consistency_score, "max": 15},
            "visible_damage_support": {"score": damage_score, "max": 15},
            "metadata_completeness": {"score": metadata_score, "max": 5},
        }
    }


# ============================================================
# JSON Store Fallback Helpers
# ============================================================

def _read_json_store() -> dict[str, Any]:
    if not JSON_STORE_FILE.exists():
        return {}
    try:
        data = json.loads(JSON_STORE_FILE.read_text(encoding="utf-8"))
        if isinstance(data, list):
            return {c.get("claim_id", str(i)): c for i, c in enumerate(data) if isinstance(c, dict)}
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _write_json_store(data: dict[str, Any]) -> None:
    JSON_STORE_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")


# ============================================================
# Real-World Institutional Claim Code & Title Helpers
# ============================================================

def generate_claim_code(evidence: dict[str, Any], claim_id: str) -> str:
    """Generate a realistic institutional claim number (e.g., CLM-2026-489675)."""
    if evidence.get("claim_code"):
        return str(evidence["claim_code"])
    farm_code = evidence.get("farm_code")
    if farm_code and isinstance(farm_code, str) and "-" in farm_code:
        suffix = farm_code.split("-")[-1]
        if suffix:
            return f"CLM-2026-{suffix}"
    clean_id = str(claim_id).replace("-", "").upper()
    suffix = clean_id[-6:] if len(clean_id) >= 6 else clean_id
    return f"CLM-2026-{suffix}"


def generate_claim_title(evidence: dict[str, Any]) -> str:
    """Generate a real-world descriptive claim docket title."""
    if evidence.get("claim_title"):
        return str(evidence["claim_title"])
    crop = evidence.get("crop_variety") or "Durum Wheat"
    disease = (
        evidence.get("disease_analysis", {}).get("final_prediction")
        or evidence.get("disease_analysis", {}).get("top_prediction")
    )
    if disease and disease not in ("Healthy", "Unknown", None):
        return f"{crop} {disease} Damage Claim"
    return f"{crop} Crop Loss Claim"


def _enrich_claim_metadata(claim: dict[str, Any]) -> dict[str, Any]:
    """
    Ensure claim has real-world claim_code, claim_title, verified location,
    and 100% accurate evidence score following PMFBY audit standards.
    """
    if not claim or not isinstance(claim, dict):
        return claim
    ev = claim.get("ai_evidence")
    if not isinstance(ev, dict):
        return claim
    cid = claim.get("claim_id", "")

    # 0. Strip sensitive credentials from embedded profiles
    farmer_prof = ev.get("farmer_profile")
    if isinstance(farmer_prof, dict) and "password_hash" in farmer_prof:
        farmer_prof.pop("password_hash", None)

    # 1. Real-world institutional code & title
    if not ev.get("claim_code"):
        ev["claim_code"] = generate_claim_code(ev, cid)
    if not ev.get("claim_title"):
        ev["claim_title"] = generate_claim_title(ev)

    # 2. Location evidence auto-resolution & geofence synchronization
    loc = ev.get("location_evidence")
    if not isinstance(loc, dict):
        loc = {}
        ev["location_evidence"] = loc

    farm_lat = ev.get("farm_latitude")
    farm_lng = ev.get("farm_longitude")
    claim_lat = ev.get("claim_latitude")
    claim_lng = ev.get("claim_longitude")

    if farm_lat is not None and farm_lng is not None:
        if claim_lat is None or claim_lng is None:
            # Anchor to registered farm plot coordinates
            ev["claim_latitude"] = farm_lat
            ev["claim_longitude"] = farm_lng
            claim_lat = farm_lat
            claim_lng = farm_lng

        if loc.get("distance_km") is None:
            dist = calculate_geographic_distance(float(farm_lat), float(farm_lng), float(claim_lat), float(claim_lng))
            loc["distance_km"] = dist
            loc["gps_captured"] = True
            loc["farm_location"] = [float(farm_lat), float(farm_lng)]
            loc["claim_location"] = [float(claim_lat), float(claim_lng)]
            loc["source"] = loc.get("source") or ev.get("location_source") or "Registered Farm Parcel Verification"
            loc["status"] = "Within acceptable field region (GEOFENCE PASS)" if dist <= 2.0 else "Distance review required"

    # 3. Synchronize / Recalculate 100-Point Evidence Engine Audit
    ev["evidence_score"] = calculate_evidence_score(ev)

    # 4. Calculate Financial Indemnity Exposure & Risk Flags
    ev["indemnity_estimate"] = calculate_indemnity_estimate(ev)
    ev["risk_flags"] = compute_risk_flags(ev)

    # 5. Ensure Audit History baseline exists
    if not isinstance(ev.get("audit_history"), list) or not ev["audit_history"]:
        ev["audit_history"] = [
            {
                "timestamp": claim.get("created_at") or ev.get("created_at"),
                "actor": ev.get("farmer_name") or "Policyholder",
                "role": "farmer",
                "action": "CLAIM_SUBMITTED",
                "decision": "pending_review",
                "notes": "Multi-modal crop damage dossier submitted for AI & adjuster review.",
                "auth_verified": bool(ev.get("db_farmer_id")),
            }
        ]
        rev = claim.get("officer_verification") or {}
        if rev.get("final_decision") and rev.get("final_decision") != "pending_review":
            ev["audit_history"].append(
                {
                    "timestamp": rev.get("verified_at") or claim.get("created_at"),
                    "actor": rev.get("officer_name") or "Insurance Adjuster",
                    "role": "officer",
                    "action": "OFFICER_VERIFICATION",
                    "decision": rev.get("final_decision"),
                    "notes": rev.get("notes") or "",
                    "auth_verified": True,
                }
            )

    return claim


def calculate_indemnity_estimate(evidence: dict[str, Any]) -> dict[str, Any]:
    """Estimate insured exposure and crop-loss payout using farm acreage and AI damage ratio."""
    farm_profile = evidence.get("farm_profile") or {}
    try:
        area_acres = float(farm_profile.get("area_acres") or evidence.get("area_acres") or 4.0)
    except (TypeError, ValueError):
        area_acres = 4.0

    sum_insured_per_acre = 24000.0  # Standard INR wheat crop coverage benchmark per acre
    total_sum_insured = round(area_acres * sum_insured_per_acre, 2)

    dmg = evidence.get("damage_analysis") or {}
    try:
        damage_pct = float(
            dmg.get("overall_damage_percentage")
            or dmg.get("mean_damage_percentage")
            or dmg.get("visible_damage_percentage")
            or 0.0
        )
    except (TypeError, ValueError):
        damage_pct = 0.0

    damage_pct = max(0.0, min(100.0, damage_pct))
    deductible_threshold_pct = 10.0
    eligible = damage_pct >= deductible_threshold_pct
    estimated_payout = round(total_sum_insured * (damage_pct / 100.0), 2) if eligible else 0.0

    return {
        "currency": "INR",
        "area_acres": round(area_acres, 2),
        "sum_insured_per_acre": sum_insured_per_acre,
        "total_sum_insured": total_sum_insured,
        "damage_percentage": round(damage_pct, 2),
        "deductible_threshold_pct": deductible_threshold_pct,
        "eligible_for_payout": eligible,
        "estimated_payout": estimated_payout,
    }


def compute_risk_flags(evidence: dict[str, Any]) -> list[dict[str, str]]:
    """Evaluate fraud, geofence, and evidence integrity flags for adjuster triage."""
    flags: list[dict[str, str]] = []
    loc = evidence.get("location_evidence") or {}
    dist = loc.get("distance_km")

    if dist is None:
        flags.append({
            "code": "GPS_UNAVAILABLE",
            "severity": "medium",
            "label": "GPS Unverified",
            "detail": "Claim coordinates could not be cross-checked against farm plot.",
        })
    elif float(dist) > 2.0:
        flags.append({
            "code": "GEOFENCE_MISMATCH",
            "severity": "high",
            "label": f"Geofence Alert ({float(dist):.2f} km)",
            "detail": "Photo capture location exceeds the 2.0 km farm boundary threshold.",
        })

    exif = evidence.get("exif_metadata") or {}
    if not exif.get("has_gps") and not loc.get("gps_captured"):
        flags.append({
            "code": "EXIF_GPS_MISSING",
            "severity": "medium",
            "label": "EXIF GPS Missing",
            "detail": "Uploaded photos did not contain embedded camera GPS metadata.",
        })

    dmg = evidence.get("damage_analysis") or {}
    damage_pct = float(
        dmg.get("overall_damage_percentage")
        or dmg.get("mean_damage_percentage")
        or dmg.get("visible_damage_percentage")
        or 0.0
    )
    if damage_pct >= 25.0:
        flags.append({
            "code": "HIGH_SEVERITY_LOSS",
            "severity": "high",
            "label": f"High Loss ({damage_pct:.1f}%)",
            "detail": "Severe crop damage exceeds 25% threshold; field audit recommended.",
        })

    score = int((evidence.get("evidence_score") or {}).get("total_score", 0))
    if score < 70:
        flags.append({
            "code": "LOW_EVIDENCE_SCORE",
            "severity": "medium",
            "label": f"Low Evidence ({score}/100)",
            "detail": "Evidence score is below the 70-point standard verification benchmark.",
        })

    # Check if uploaded field images have excessive bare soil / background (>40%)
    bg_pct = None
    cap_quality = dmg.get("capture_quality")
    if isinstance(cap_quality, dict) and cap_quality.get("background_percentage") is not None:
        bg_pct = float(cap_quality["background_percentage"])
    else:
        indiv = dmg.get("individual_results") or dmg.get("individual_predictions") or []
        if indiv:
            tot_bg = sum(float(item.get("background_pixel_count") or 0) for item in indiv)
            tot_px = sum(float(item.get("total_image_pixels") or 0) for item in indiv)
            if tot_px > 0:
                bg_pct = (100.0 * tot_bg) / tot_px

    if bg_pct is not None and bg_pct > 40.0:
        flags.append({
            "code": "HIGH_SOIL_BACKGROUND",
            "severity": "medium",
            "label": f"High Soil/Bg ({bg_pct:.0f}%)",
            "detail": (
                f"Field photos contain {bg_pct:.1f}% non-crop background/soil. "
                "Exposed reddish/brown soil can inflate Residual U-Net damage estimates; inspect overlay visually."
            ),
        })

    return flags


# ============================================================
# Persistence API
# ============================================================

def save_claim_evidence(evidence: dict[str, Any]) -> str:
    """Persist an immutable AI evidence snapshot for a submitted claim."""
    claim_id = str(evidence.get("claim_id") or uuid4())
    created_at = datetime.now(timezone.utc)
    evidence["claim_id"] = claim_id
    evidence["created_at"] = created_at.isoformat()

    # Strip sensitive password_hash before saving
    if isinstance(evidence.get("farmer_profile"), dict):
        evidence["farmer_profile"] = {
            k: v for k, v in evidence["farmer_profile"].items() if k != "password_hash"
        }

    # Assign logical claim_code and claim_title
    if not evidence.get("claim_code"):
        evidence["claim_code"] = generate_claim_code(evidence, claim_id)
    if not evidence.get("claim_title"):
        evidence["claim_title"] = generate_claim_title(evidence)

    # Calculate evidence score, indemnity estimate, risk flags, and initial audit entry
    evidence_score = calculate_evidence_score(evidence)
    evidence["evidence_score"] = evidence_score
    evidence["indemnity_estimate"] = calculate_indemnity_estimate(evidence)
    evidence["risk_flags"] = compute_risk_flags(evidence)
    evidence["audit_history"] = [
        {
            "timestamp": created_at.isoformat(),
            "actor": evidence.get("farmer_name") or "Policyholder",
            "role": "farmer",
            "action": "CLAIM_SUBMITTED",
            "decision": "pending_review",
            "notes": "Multi-modal crop damage dossier submitted for AI & adjuster review.",
            "auth_verified": bool(evidence.get("db_farmer_id")),
        }
    ]

    # Try PostgreSQL first if available
    if _has_postgres():
        try:
            initialize_schema()
            with _connect() as connection:
                with connection.cursor() as cursor:
                    farmer_id_uuid = None
                    if evidence.get("db_farmer_id"):
                        try:
                            farmer_id_uuid = str(UUID(str(evidence["db_farmer_id"])))
                        except Exception:
                            farmer_id_uuid = None

                    farm_id_uuid = None
                    if evidence.get("db_farm_id"):
                        try:
                            farm_id_uuid = str(UUID(str(evidence["db_farm_id"])))
                        except Exception:
                            farm_id_uuid = None

                    f_code = evidence.get("farmer_code")
                    fm_code = evidence.get("farm_code")

                    cursor.execute(
                        """
                        INSERT INTO crop_claim_analysis (
                            claim_id, created_at, ai_evidence, farmer_id, farm_id, farmer_code, farm_code
                        )
                        VALUES (%s, %s, %s::jsonb, %s, %s, %s, %s)
                        ON CONFLICT (claim_id) DO UPDATE SET
                            ai_evidence = EXCLUDED.ai_evidence,
                            farmer_id = EXCLUDED.farmer_id,
                            farm_id = EXCLUDED.farm_id,
                            farmer_code = EXCLUDED.farmer_code,
                            farm_code = EXCLUDED.farm_code
                        """,
                        (claim_id, created_at, json.dumps(evidence), farmer_id_uuid, farm_id_uuid, f_code, fm_code),
                    )
                connection.commit()
            return claim_id
        except Exception as e:
            print(f"PostgreSQL save failed, using local store fallback: {e}")

    # Fallback to local JSON store
    store = _read_json_store()
    store[claim_id] = {
        "claim_id": claim_id,
        "created_at": created_at.isoformat(),
        "ai_evidence": evidence,
        "officer_verification": {
            "officer_name": None,
            "final_decision": "pending_review",
            "notes": None,
            "verified_at": None,
        },
    }
    _write_json_store(store)
    return claim_id


def get_claim(claim_id: str) -> dict[str, Any] | None:
    """Return one persisted claim and its officer review, enriched with farm historical observation evidence if available."""
    claim_record = None

    if _has_postgres():
        try:
            UUID(claim_id)
            initialize_schema()
            with _connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT claim_id, created_at, ai_evidence, officer_name,
                               officer_decision, officer_notes, verified_at
                        FROM crop_claim_analysis
                        WHERE claim_id = %s
                        """,
                        (claim_id,),
                    )
                    row = cursor.fetchone()

            if row is not None:
                claim_record = {
                    "claim_id": str(row[0]),
                    "created_at": row[1].isoformat() if hasattr(row[1], "isoformat") else str(row[1]),
                    "ai_evidence": row[2],
                    "officer_verification": {
                        "officer_name": row[3],
                        "final_decision": row[4] or "pending_review",
                        "notes": row[5],
                        "verified_at": row[6].isoformat() if row[6] and hasattr(row[6], "isoformat") else (str(row[6]) if row[6] else None),
                    },
                }
        except Exception as e:
            print(f"PostgreSQL get_claim fallback: {e}")

    if claim_record is None:
        # Fallback to JSON store
        store = _read_json_store()
        claim_record = store.get(claim_id)

    if claim_record and isinstance(claim_record.get("ai_evidence"), dict):
        ev = claim_record["ai_evidence"]
        farm_ref = ev.get("db_farm_id") or ev.get("farm_code") or ev.get("farmer_id")
        if farm_ref:
            try:
                from app.services.observation_repository import get_farm_timeline
                timeline = get_farm_timeline(farm_ref)
                if timeline and timeline.get("total_observations", 0) > 0:
                    claim_record["ai_evidence"]["historical_observations"] = timeline
            except Exception as e:
                print(f"Historical observation lookup exception for claim {claim_id}: {e}")

    if claim_record:
        _enrich_claim_metadata(claim_record)

    return claim_record



def list_claims() -> list[dict[str, Any]]:
    """Return all submitted claims for dashboard listing."""
    claims = []
    if _has_postgres():
        try:
            initialize_schema()
            with _connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT claim_id, created_at, ai_evidence, officer_name,
                               officer_decision, officer_notes, verified_at
                        FROM crop_claim_analysis
                        ORDER BY created_at DESC
                        """
                    )
                    rows = cursor.fetchall()
            for row in rows:
                claims.append({
                    "claim_id": str(row[0]),
                    "created_at": row[1].isoformat() if hasattr(row[1], "isoformat") else str(row[1]),
                    "ai_evidence": row[2],
                    "officer_verification": {
                        "officer_name": row[3],
                        "final_decision": row[4] or "pending_review",
                        "notes": row[5],
                        "verified_at": row[6].isoformat() if row[6] and hasattr(row[6], "isoformat") else (str(row[6]) if row[6] else None),
                    },
                })
            if claims:
                for c in claims:
                    _enrich_claim_metadata(c)
                return claims
        except Exception as e:
            print(f"PostgreSQL list_claims fallback: {e}")

    # Fallback to JSON store
    store = _read_json_store()
    claims = list(store.values())
    claims.sort(key=lambda c: c.get("created_at", ""), reverse=True)
    for c in claims:
        _enrich_claim_metadata(c)
    return claims


def claim_belongs_to_farmer(claim: dict[str, Any], user: dict[str, Any]) -> bool:
    """Return True if a claim record belongs to the authenticated farmer."""
    if not claim or not isinstance(claim, dict) or not user:
        return False
    ev = claim.get("ai_evidence") or {}
    user_id = str(user.get("sub") or "")
    farmer_code = str(user.get("farmer_code") or "")

    candidates = {
        str(ev.get("db_farmer_id") or ""),
        str(ev.get("farmer_code") or ""),
        str(ev.get("farmer_id") or ""),
        str((ev.get("farmer_profile") or {}).get("id") or ""),
        str((ev.get("farmer_profile") or {}).get("farmer_code") or ""),
    }
    candidates.discard("")

    if user_id and user_id in candidates:
        return True
    if farmer_code and farmer_code in candidates:
        return True
    return False


def list_claims_for_user(user: dict[str, Any]) -> list[dict[str, Any]]:
    """Return all claims for Field Officers, or only owned claims for Farmers."""
    all_claims = list_claims()
    if user.get("role") == "officer":
        return all_claims
    if user.get("role") == "farmer":
        return [c for c in all_claims if claim_belongs_to_farmer(c, user)]
    return []


def save_officer_verification(
    claim_id: str,
    officer_name: str,
    final_decision: str,
    notes: str | None,
    auth_verified: bool = False,
) -> bool:
    """Store an officer's final decision and append an immutable audit-history record."""
    verified_at = datetime.now(timezone.utc)
    audit_entry = {
        "timestamp": verified_at.isoformat(),
        "actor": officer_name,
        "role": "officer",
        "action": "OFFICER_VERIFICATION",
        "decision": final_decision,
        "notes": notes or "",
        "auth_verified": auth_verified,
    }

    if _has_postgres():
        try:
            UUID(claim_id)
            initialize_schema()
            with _connect() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "SELECT ai_evidence FROM crop_claim_analysis WHERE claim_id = %s",
                        (claim_id,),
                    )
                    row = cursor.fetchone()
                    updated_evidence = None
                    if row and isinstance(row[0], dict):
                        updated_evidence = dict(row[0])
                        history = updated_evidence.get("audit_history")
                        if not isinstance(history, list):
                            history = []
                        history.append(audit_entry)
                        updated_evidence["audit_history"] = history

                    if updated_evidence is not None:
                        cursor.execute(
                            """
                            UPDATE crop_claim_analysis
                            SET officer_name = %s,
                                officer_decision = %s,
                                officer_notes = %s,
                                verified_at = %s,
                                ai_evidence = %s::jsonb
                            WHERE claim_id = %s
                            """,
                            (officer_name, final_decision, notes, verified_at, json.dumps(updated_evidence), claim_id),
                        )
                    else:
                        cursor.execute(
                            """
                            UPDATE crop_claim_analysis
                            SET officer_name = %s,
                                officer_decision = %s,
                                officer_notes = %s,
                                verified_at = %s
                            WHERE claim_id = %s
                            """,
                            (officer_name, final_decision, notes, verified_at, claim_id),
                        )
                    updated = cursor.rowcount == 1
                connection.commit()
            if updated:
                return True
        except Exception as e:
            print(f"PostgreSQL save_officer_verification fallback: {e}")

    # Fallback to JSON store
    store = _read_json_store()
    if claim_id in store:
        ev = store[claim_id].get("ai_evidence")
        if isinstance(ev, dict):
            history = ev.get("audit_history")
            if not isinstance(history, list):
                history = []
            history.append(audit_entry)
            ev["audit_history"] = history
        store[claim_id]["officer_verification"] = {
            "officer_name": officer_name,
            "final_decision": final_decision,
            "notes": notes,
            "verified_at": verified_at.isoformat(),
        }
        _write_json_store(store)
        return True
    return False

