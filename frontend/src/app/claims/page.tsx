"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getClaims, Claim, getClaimNumber, getLogicalClaimTitle, ApiAuthError } from "@/lib/api";
import { getActiveSession } from "@/lib/auth";
import AuthRequiredGate from "@/components/ui/AuthRequiredGate";
import {
  extractDiseaseName,
  extractDamagePct,
  extractEvidenceScore,
  calculateClaimIndemnity,
  getClaimRiskFlags,
  formatCurrencyINR,
  exportClaimsToCsv,
} from "@/lib/claimMetrics";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { Search, PlusCircle, Eye, RefreshCw, Download, AlertTriangle } from "lucide-react";

export default function ClaimsDirectoryPage() {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [sessionRole, setSessionRole] = useState<"farmer" | "officer" | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  const loadClaims = async () => {
    const session = getActiveSession();
    setSessionRole(session.role);
    if (!session.role) {
      setAuthRequired(true);
      setLoading(false);
      return;
    }
    setAuthRequired(false);
    try {
      setLoading(true);
      setError(null);
      const data = await getClaims();
      setClaims(data.claims || []);
    } catch (err: any) {
      if (err instanceof ApiAuthError) {
        setAuthRequired(true);
      } else {
        setError(err.message || "Failed to load claims database.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaims();
  }, []);

  if (authRequired) {
    return <AuthRequiredGate requiredRole="any" />;
  }

  const filtered = claims
    .filter((claim) => {
      const status = claim.officer_verification?.final_decision || "pending_review";
      const matchesStatus = statusFilter === "all" || status === statusFilter;
      const s = searchQuery.toLowerCase();
      const farmer = (claim.ai_evidence?.farmer_name || "").toLowerCase();
      const farm = (claim.ai_evidence?.farm_name || "").toLowerCase();
      const id = claim.claim_id.toLowerCase();
      const claimCode = getClaimNumber(claim).toLowerCase();
      const claimTitle = getLogicalClaimTitle(claim).toLowerCase();
      return (
        matchesStatus &&
        (farmer.includes(s) ||
          farm.includes(s) ||
          id.includes(s) ||
          claimCode.includes(s) ||
          claimTitle.includes(s))
      );
    })
    .sort((a, b) => {
      if (sortBy === "highest_damage") return extractDamagePct(b) - extractDamagePct(a);
      if (sortBy === "lowest_score") return extractEvidenceScore(a) - extractEvidenceScore(b);
      if (sortBy === "highest_payout") {
        return calculateClaimIndemnity(b).estimated_payout - calculateClaimIndemnity(a).estimated_payout;
      }
      return (b.created_at || "").localeCompare(a.created_at || "");
    });

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        category={sessionRole === "farmer" ? "Policyholder Claims Tracker" : "Agri-Vision Policyholder Records"}
        title={sessionRole === "farmer" ? "My Submitted Crop Claims" : "Crop Claims Directory"}
        description={
          sessionRole === "farmer"
            ? "Track AI diagnostic outcomes, geofence status, and insurance adjuster decisions for your claims."
            : "Search, filter, sort, and export all submitted crop insurance claim evidence dockets."
        }
        action={
          <div className="flex items-center space-x-2">
            {sessionRole === "officer" && (
              <button
                onClick={() => exportClaimsToCsv(filtered, "agri_vision_claims_directory")}
                disabled={filtered.length === 0}
                className="btn-agri-secondary text-xs px-3 py-2 disabled:opacity-50"
                title="Export Claims CSV"
              >
                <Download className="w-3.5 h-3.5 text-[#2e7d32]" />
                <span className="hidden sm:inline">Export CSV</span>
              </button>
            )}
            <button
              onClick={loadClaims}
              className="btn-agri-secondary text-xs px-3 py-2"
              title="Refresh Claims List"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#2e7d32]" : ""}`} />
            </button>
            <Link href="/claims/new" className="btn-agri-gold text-xs px-4 py-2">
              <PlusCircle className="w-3.5 h-3.5" />
              <span>New Claim</span>
            </Link>
          </div>
        }
      />

      {/* Search, Filter & Sort Bar */}
      <div className="card-agri flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Claim ID, Farmer Name, or Farm..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-agri pl-9 py-1.5 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-slate-600">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="select-agri py-1.5 text-xs w-40"
            >
              <option value="all">All Claims ({claims.length})</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="needs_more_evidence">Needs Info</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-slate-600">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="select-agri py-1.5 text-xs w-40"
            >
              <option value="newest">Newest First</option>
              <option value="highest_damage">Highest Damage %</option>
              <option value="highest_payout">Highest Payout</option>
              <option value="lowest_score">Lowest Evidence Score</option>
            </select>
          </div>
        </div>
      </div>

      {/* Directory Cards Grid */}
      {loading ? (
        <LoadingState message="Fetching claims directory..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadClaims} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No Claims Found"
          message="No submitted crop claims match the current filter parameters."
          action={
            <Link href="/claims/new" className="btn-agri-gold text-xs px-4 py-2">
              <PlusCircle className="w-3.5 h-3.5" /> Submit New Claim
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((claim) => {
            const ev = claim.ai_evidence || {};
            const rev = claim.officer_verification || {};
            const disease = extractDiseaseName(claim);
            const damage = extractDamagePct(claim);
            const score = extractEvidenceScore(claim);
            const indemnity = calculateClaimIndemnity(claim);
            const highFlags = getClaimRiskFlags(claim).filter((f) => f.severity === "high");
            const status = rev.final_decision || "pending_review";

            return (
              <div key={claim.claim_id} className="card-agri space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#1a382b] text-[#d4af37] border border-[#d4af37]/30 shadow-xs">
                      {getClaimNumber(claim)}
                    </span>
                    <StatusBadge status={status} />
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{getLogicalClaimTitle(claim)}</h3>
                    <p className="text-xs text-slate-500">
                      {ev.farmer_name || "Policyholder"} • {ev.farm_name || "Registered Farm"} ({ev.crop_variety || "Durum Wheat"})
                    </p>
                  </div>

                  {highFlags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {highFlags.map((flag) => (
                        <span
                          key={flag.code}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {flag.label}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs font-mono">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-sans">Disease</span>
                      <span className="font-semibold text-slate-800">{disease}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-sans">Damage</span>
                      <span className="font-semibold text-red-700">{damage.toFixed(1)}%</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-sans">Est. Payout</span>
                      <span className="font-semibold text-[#1a382b]">{formatCurrencyINR(indemnity.estimated_payout)}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="font-mono text-xs">
                    <span className="text-[10px] text-slate-400 block font-sans">Evidence Score</span>
                    <span className="font-bold text-[#b89528]">
                      {score} <span className="text-[10px] font-normal text-slate-400">/ 100</span>
                    </span>
                  </div>

                  <Link
                    href={`/claims/${claim.claim_id}`}
                    className="btn-agri-primary text-xs px-3 py-1.5"
                  >
                    <span>Inspect</span>
                    <Eye className="w-3.5 h-3.5 text-[#d4af37]" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
