import { Claim, ClaimRiskFlag, IndemnityEstimate, getClaimNumber, getLogicalClaimTitle } from "./api";

export function extractDiseaseName(claim: Claim): string {
  const dis = claim.ai_evidence?.disease_analysis || {};
  return (
    dis.final_prediction ||
    dis.aggregated_disease ||
    dis.top_prediction ||
    dis.prediction ||
    "Healthy"
  );
}

export function extractDiseaseConfidence(claim: Claim): number {
  const dis = claim.ai_evidence?.disease_analysis || {};
  const raw = Number(dis.overall_confidence ?? dis.confidence ?? 0);
  if (!Number.isFinite(raw)) return 0;
  return raw > 1 ? raw : raw * 100;
}

export function extractDamagePct(claim: Claim): number {
  const dmg = claim.ai_evidence?.damage_analysis || {};
  const raw = Number(
    dmg.overall_damage_percentage ??
      dmg.mean_damage_percentage ??
      dmg.visible_damage_percentage ??
      dmg.estimated_damage_percentage ??
      0
  );
  return Number.isFinite(raw) ? raw : 0;
}

export function extractEvidenceScore(claim: Claim): number {
  const raw = Number(claim.ai_evidence?.evidence_score?.total_score ?? 0);
  return Number.isFinite(raw) ? raw : 0;
}

export function calculateClaimIndemnity(claim: Claim): IndemnityEstimate {
  const existing = claim.ai_evidence?.indemnity_estimate;
  if (existing && typeof existing.estimated_payout === "number") {
    return existing;
  }
  const areaAcres = Number(claim.ai_evidence?.farm_profile?.area_acres || 4.0);
  const sumInsuredPerAcre = 24000;
  const totalSumInsured = Math.round(areaAcres * sumInsuredPerAcre);
  const damagePct = Math.max(0, Math.min(100, extractDamagePct(claim)));
  const deductible = 10.0;
  const eligible = damagePct >= deductible;
  return {
    currency: "INR",
    area_acres: areaAcres,
    sum_insured_per_acre: sumInsuredPerAcre,
    total_sum_insured: totalSumInsured,
    damage_percentage: Number(damagePct.toFixed(2)),
    deductible_threshold_pct: deductible,
    eligible_for_payout: eligible,
    estimated_payout: eligible ? Math.round(totalSumInsured * (damagePct / 100)) : 0,
  };
}

export function getClaimRiskFlags(claim: Claim): ClaimRiskFlag[] {
  const existing = claim.ai_evidence?.risk_flags;
  if (Array.isArray(existing)) {
    return existing;
  }
  const flags: ClaimRiskFlag[] = [];
  const dist = claim.ai_evidence?.location_evidence?.distance_km;
  if (typeof dist !== "number") {
    flags.push({
      code: "GPS_UNAVAILABLE",
      severity: "medium",
      label: "GPS Unverified",
      detail: "Claim coordinates could not be verified against farm plot.",
    });
  } else if (dist > 2.0) {
    flags.push({
      code: "GEOFENCE_MISMATCH",
      severity: "high",
      label: `Geofence Alert (${dist.toFixed(2)} km)`,
      detail: "Capture location exceeds 2.0 km registered farm boundary.",
    });
  }
  const damagePct = extractDamagePct(claim);
  if (damagePct >= 25) {
    flags.push({
      code: "HIGH_SEVERITY_LOSS",
      severity: "high",
      label: `High Loss (${damagePct.toFixed(1)}%)`,
      detail: "Severe crop damage exceeds 25% threshold.",
    });
  }
  return flags;
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function exportClaimsToCsv(claims: Claim[], filenamePrefix = "agri_vision_claims"): void {
  const headers = [
    "Claim Code",
    "Claim Title",
    "Submitted At",
    "Policyholder",
    "Farmer Code",
    "Farm Name",
    "Crop Variety",
    "Area (Acres)",
    "Predicted Disease",
    "Confidence (%)",
    "Crop Damage (%)",
    "Evidence Score (/100)",
    "Geofence Distance (km)",
    "Estimated Payout (INR)",
    "Risk Flags",
    "Decision Status",
    "Officer",
  ];

  const escapeCsv = (val: unknown): string => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = claims.map((c) => {
    const ev = c.ai_evidence || {};
    const rev = c.officer_verification || {};
    const indemnity = calculateClaimIndemnity(c);
    const flags = getClaimRiskFlags(c).map((f) => f.label).join("; ") || "Clear";
    const dist = ev.location_evidence?.distance_km;
    return [
      getClaimNumber(c),
      getLogicalClaimTitle(c),
      c.created_at,
      ev.farmer_name || "Unassigned",
      ev.farmer_code || ev.farmer_id || "",
      ev.farm_name || "",
      ev.crop_variety || "Wheat",
      indemnity.area_acres,
      extractDiseaseName(c),
      extractDiseaseConfidence(c).toFixed(1),
      extractDamagePct(c).toFixed(2),
      extractEvidenceScore(c),
      typeof dist === "number" ? dist.toFixed(2) : "N/A",
      indemnity.estimated_payout,
      flags,
      rev.final_decision || "pending_review",
      rev.officer_name || "Pending",
    ]
      .map(escapeCsv)
      .join(",");
  });

  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
