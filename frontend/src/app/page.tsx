import Link from "next/link";
import {
  Wheat,
  ShieldCheck,
  Activity,
  Layers,
  MapPin,
  ArrowRight,
  Search,
  CheckCircle2,
  Cpu,
  FileSpreadsheet,
  Lock,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="space-y-12 py-2">
      {/* Hero Section */}
      <section className="bg-[#1a382b] text-white rounded-2xl p-8 sm:p-12 border border-[#2d5241] shadow-md relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left Column: Headline & Action */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-md bg-[#254d3c] border border-[#d4af37]/40 text-[#d4af37] text-xs font-semibold tracking-wide uppercase font-mono">
              <Wheat className="w-3.5 h-3.5" />
              <span>Enterprise AgriTech &amp; Crop Insurance Platform</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Automated Evidence for <br />
              <span className="text-[#d4af37]">Crop Insurance Claims</span>
            </h1>

            <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed max-w-xl">
              Agri-Vision pairs <strong>MobileNetV2</strong> foliar disease diagnosis and <strong>Residual U-Net</strong> crop damage segmentation with camera EXIF geofencing and automated indemnity estimation—cutting manual inspection bottlenecks while keeping adjusters in control.
            </p>

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
              <Link
                href="/claims/new"
                className="btn-agri-gold w-full sm:w-auto text-sm px-6 py-3 shadow-sm"
              >
                <span>Submit New Crop Claim</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/dashboard"
                className="btn-agri-secondary w-full sm:w-auto text-sm px-6 py-3 bg-[#254d3c] text-white border-[#386b54] hover:bg-[#2d5c48]"
              >
                <Search className="w-4 h-4 text-[#d4af37]" />
                <span>Executive Claims Console</span>
              </Link>
            </div>

            {/* Verified Benchmark Bar */}
            <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#2a5241] font-mono">
              <div>
                <div className="text-xl font-bold text-[#d4af37]">94.37%</div>
                <div className="text-[11px] text-emerald-200/75">Disease Accuracy</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#d4af37]">92.11%</div>
                <div className="text-[11px] text-emerald-200/75">Pixel Accuracy</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#d4af37]">81.52%</div>
                <div className="text-[11px] text-emerald-200/75">Mean IoU (3-Class)</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[#d4af37]">r = 0.933</div>
                <div className="text-[11px] text-emerald-200/75">Loss Correlation</div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Audit Dossier Preview */}
          <div className="lg:col-span-5">
            <div className="card-agri-dark space-y-4 shadow-xl">
              <div className="flex items-center justify-between pb-3 border-b border-[#2d5241]">
                <div className="flex items-center space-x-2.5">
                  <img
                    src="/logo-brand.png"
                    alt="Agri-Vision"
                    className="w-9 h-9 rounded-xl object-cover border border-[#d4af37]/40"
                  />
                  <div>
                    <h3 className="text-xs font-bold text-white uppercase font-mono">Verification Dossier</h3>
                    <p className="text-[11px] text-emerald-200/70 font-mono">4.5-Acre Wheat Parcel • Automated Audit</p>
                  </div>
                </div>
                <span className="badge-agri badge-approved">
                  Audit Ready
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-lg bg-[#12291f] border border-[#254d3c] flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Activity className="w-4 h-4 text-emerald-400" />
                    <span>Disease Consensus (5 Shots)</span>
                  </div>
                  <span className="font-mono font-bold text-[#d4af37]">Stripe Rust (96.2%)</span>
                </div>

                <div className="p-3 rounded-lg bg-[#12291f] border border-[#254d3c] flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Layers className="w-4 h-4 text-red-400" />
                    <span>Crop-Only Damage Loss</span>
                  </div>
                  <span className="font-mono font-bold text-red-400">24.8% Area Loss</span>
                </div>

                <div className="p-3 rounded-lg bg-[#12291f] border border-[#254d3c] flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-4 h-4 text-amber-400" />
                    <span>EXIF + GPS Geofence</span>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">0.42 km (PASS)</span>
                </div>

                <div className="p-3 rounded-lg bg-[#12291f] border border-[#254d3c] flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <FileSpreadsheet className="w-4 h-4 text-sky-400" />
                    <span>Estimated Indemnity</span>
                  </div>
                  <span className="font-mono font-bold text-white">₹26,784</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#2d5241]">
                <div className="flex justify-between text-xs font-mono mb-1">
                  <span className="text-emerald-200/80">100-Point Evidence Score</span>
                  <span className="font-bold text-[#d4af37]">91 / 100</span>
                </div>
                <div className="w-full bg-[#12291f] h-2 rounded-full overflow-hidden border border-[#254d3c]">
                  <div className="bg-[#d4af37] h-full rounded-full" style={{ width: "91%" }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role-Specific Portal Selection Section */}
      <section className="space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2e7d32]">Role-Based Workspaces</span>
          <h2 className="text-2xl font-extrabold text-[#1a382b]">Dedicated Portals for Farmers &amp; Adjusters</h2>
          <p className="text-xs text-gray-500">
            Authenticated JWT workspaces tailored for policyholders filing losses and insurance officers executing audits.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Farmer Portal Card */}
          <div className="card-agri p-6 space-y-5 border-2 border-emerald-900/10 hover:border-[#2e7d32] transition-all flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 text-[#2e7d32] flex items-center justify-center font-bold">
                  <Wheat className="w-6 h-6" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-[#2e7d32] text-[10px] font-bold uppercase tracking-wider font-mono border border-emerald-200">
                  Policyholders &amp; Growers
                </span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#1a382b]">Farmer Portal</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Register land parcels with survey coordinates, log seasonal crop monitoring timelines, capture multi-zone leaf &amp; canopy photos, and track verification decisions in real time.
                </p>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#2e7d32]" /> Automatic browser GPS &amp; EXIF coordinate capture</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-[#2e7d32]" /> Multi-zone seasonal crop damage trend tracking</li>
              </ul>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <Link
                href="/farmer/login"
                className="btn-agri-primary text-xs py-2.5 px-4 font-bold flex items-center gap-1.5 flex-1 justify-center"
              >
                <span>Farmer Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/farmer/register"
                className="py-2.5 px-4 text-xs font-bold text-[#2e7d32] hover:bg-emerald-50 rounded-lg border border-emerald-200 text-center"
              >
                Register Account
              </Link>
            </div>
          </div>

          {/* Field Officer Portal Card */}
          <div className="card-agri p-6 space-y-5 border-2 border-amber-900/10 hover:border-[#d4af37] transition-all flex flex-col justify-between bg-gradient-to-br from-white to-amber-50/30">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-6 h-6 text-amber-800" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 text-[10px] font-bold uppercase tracking-wider font-mono border border-amber-200">
                  Underwriters &amp; Adjusters
                </span>
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#1a382b]">Field Officer Console</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Authenticate with Officer Badge ID to triage incoming claims by fraud risk flags, inspect pixel segmentation overlays, estimate indemnity payouts, export CSV audit logs, and record signed determinations.
                </p>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 pt-1">
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-amber-700" /> Automated geofence fraud alerts &amp; indemnity calculations</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-amber-700" /> Immutable audit log &amp; printable PMFBY dossier reports</li>
              </ul>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <Link
                href="/officer/login"
                className="btn-agri-gold text-xs py-2.5 px-4 font-bold flex items-center gap-1.5 flex-1 justify-center"
              >
                <span>Field Officer Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/claims"
                className="py-2.5 px-4 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200 text-center"
              >
                Claims Queue
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive AI Workbench Quick Launch */}
      <section className="card-agri p-6 bg-gradient-to-r from-[#f8faf7] to-emerald-50/40 border border-emerald-900/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2e7d32] font-mono">
              <Cpu className="w-4 h-4" />
              <span>AI Diagnostics Workbench</span>
            </div>
            <h3 className="text-lg font-bold text-[#1a382b]">Run Instant Crop Diagnostics on Field Imagery</h3>
            <p className="text-xs text-slate-600">
              Analyze single leaf photos or 3–5 image field batches using the production MobileNetV2 and Residual U-Net models.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link href="/disease-analysis" className="btn-agri-primary text-xs px-4 py-2.5">
              <Activity className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>Disease Studio</span>
            </Link>
            <Link href="/damage-analysis" className="btn-agri-secondary text-xs px-4 py-2.5">
              <Layers className="w-3.5 h-3.5 text-[#2e7d32]" />
              <span>Damage Studio</span>
            </Link>
            <Link href="/model-performance" className="btn-agri-secondary text-xs px-4 py-2.5">
              <Lock className="w-3.5 h-3.5 text-amber-700" />
              <span>Model Audit</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4-Pillar Workflow Section */}
      <section className="space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2e7d32]">System Pipeline</span>
          <h2 className="text-2xl font-extrabold text-[#1a382b]">End-to-End Claim Verification</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-agri space-y-3">
            <div className="w-8 h-8 rounded bg-[#1a382b] text-[#d4af37] flex items-center justify-center font-bold font-mono text-sm">
              01
            </div>
            <h3 className="text-sm font-bold text-[#1a382b]">Parcel &amp; GPS Capture</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Links policyholder plot records, acreage, and survey coordinates against browser GPS and camera EXIF tags.
            </p>
          </div>

          <div className="card-agri space-y-3">
            <div className="w-8 h-8 rounded bg-[#1a382b] text-[#d4af37] flex items-center justify-center font-bold font-mono text-sm">
              02
            </div>
            <h3 className="text-sm font-bold text-[#1a382b]">3–5 Close-up Leaf AI</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              MobileNetV2 classifies Healthy, Septoria, or Stripe Rust and resolves batches via majority consensus voting.
            </p>
          </div>

          <div className="card-agri space-y-3">
            <div className="w-8 h-8 rounded bg-[#1a382b] text-[#d4af37] flex items-center justify-center font-bold font-mono text-sm">
              03
            </div>
            <h3 className="text-sm font-bold text-[#1a382b]">3–5 Field Canopy AI</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Residual U-Net segments background, healthy foliage, and damaged crop pixels to compute objective % loss.
            </p>
          </div>

          <div className="card-agri space-y-3">
            <div className="w-8 h-8 rounded bg-[#1a382b] text-[#d4af37] flex items-center justify-center font-bold font-mono text-sm">
              04
            </div>
            <h3 className="text-sm font-bold text-[#1a382b]">Audit &amp; Indemnity</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Generates a 100-point evidence score, fraud flags, and estimated payout for binding adjuster sign-off.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
