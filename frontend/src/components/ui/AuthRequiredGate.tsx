"use client";

import Link from "next/link";
import { Lock, ShieldCheck, Wheat, ArrowRight } from "lucide-react";

interface AuthRequiredGateProps {
  requiredRole?: "officer" | "farmer" | "any";
  title?: string;
  message?: string;
  currentRole?: "farmer" | "officer" | null;
}

export default function AuthRequiredGate({
  requiredRole = "any",
  title,
  message,
  currentRole = null,
}: AuthRequiredGateProps) {
  const isOfficerOnly = requiredRole === "officer";
  const resolvedTitle =
    title ||
    (isOfficerOnly
      ? "Field Officer Authorization Required"
      : "Sign In Required to View Claim Records");

  const resolvedMessage =
    message ||
    (isOfficerOnly && currentRole === "farmer"
      ? "For policyholder privacy and regulatory compliance, portfolio-wide claims are restricted to authorized Field Officers. You can view your own claims and statuses from your Farmer Portal."
      : isOfficerOnly
      ? "This workspace contains portfolio-wide insurance claims and adjuster controls. Please sign in with your Field Officer badge."
      : "Claim records are protected by role-based access control. Sign in as a Field Officer to audit all claims, or as a Farmer to track your own claims and statuses.");

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-10 px-4">
      <div className="card-agri max-w-lg w-full p-8 text-center space-y-6 border-2 border-[#1a382b]/15 shadow-lg">
        <div className="w-14 h-14 rounded-2xl bg-[#1a382b] text-[#d4af37] mx-auto flex items-center justify-center shadow-md">
          <Lock className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold uppercase tracking-wider font-mono">
            Role-Based Access Control (RBAC)
          </span>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1a382b]">
            {resolvedTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {resolvedMessage}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/officer/login"
            className="btn-agri-gold flex-1 text-xs py-3 justify-center"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Field Officer Login</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          {currentRole === "farmer" ? (
            <Link
              href="/farmer/dashboard"
              className="btn-agri-primary flex-1 text-xs py-3 justify-center"
            >
              <Wheat className="w-4 h-4 text-[#d4af37]" />
              <span>Go to My Farmer Portal</span>
            </Link>
          ) : !isOfficerOnly ? (
            <Link
              href="/farmer/login"
              className="btn-agri-primary flex-1 text-xs py-3 justify-center"
            >
              <Wheat className="w-4 h-4 text-[#d4af37]" />
              <span>Farmer Login</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
