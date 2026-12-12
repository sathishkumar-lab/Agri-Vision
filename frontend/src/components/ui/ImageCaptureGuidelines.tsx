"use client";

import React from "react";
import { Camera, AlertTriangle, CheckCircle2, Compass } from "lucide-react";

interface ImageCaptureGuidelinesProps {
  variant: "closeup" | "field" | "both";
  compact?: boolean;
}

export default function ImageCaptureGuidelines({
  variant,
  compact = false,
}: ImageCaptureGuidelinesProps) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-xs">
      <div className="flex items-start gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-[#1a382b] text-[#d4af37] flex items-center justify-center shrink-0 mt-0.5">
          <Camera className="w-4 h-4" />
        </div>
        <div className="space-y-0.5">
          <h3 className="font-bold text-[#1a382b] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <span>Mandatory AI Image Capture Protocol &amp; Angle Rules</span>
          </h3>
          <p className="text-[11px] text-amber-950/90 leading-relaxed">
            <strong>Accuracy Disclaimer:</strong> Camera angle and soil exposure directly affect AI measurements. Incorrect framing (such as steep downward shots exposing bare brown/red soil) can cause background soil to be misclassified as damaged wheat.
          </p>
        </div>
      </div>

      <div className={`grid grid-cols-1 ${variant === "both" ? "md:grid-cols-2" : ""} gap-3`}>
        {(variant === "closeup" || variant === "both") && (
          <div className="bg-white/90 border border-emerald-200 rounded-lg p-3 space-y-1.5">
            <div className="font-bold text-[#1a382b] flex items-center gap-1.5 text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#2e7d32]" />
              <span>Close-Up Leaf Rules (MobileNetV2 Disease AI)</span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-700">
              <li>• <strong>Distance:</strong> Hold camera <strong>15–30 cm</strong> from symptomatic wheat leaves.</li>
              <li>• <strong>Angle:</strong> Shoot <strong>parallel / perpendicular</strong> to the leaf blade in sharp focus.</li>
              <li>• <strong>Framing:</strong> Leaf should fill the center; minimize background soil or sky.</li>
            </ul>
          </div>
        )}

        {(variant === "field" || variant === "both") && (
          <div className="bg-white/90 border border-amber-200 rounded-lg p-3 space-y-1.5">
            <div className="font-bold text-[#1a382b] flex items-center gap-1.5 text-[11px]">
              <Compass className="w-3.5 h-3.5 text-amber-700" />
              <span>Field Canopy Rules (Residual U-Net Damage AI)</span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-700">
              <li>• <strong>Camera Angle:</strong> Hold at waist/chest height tilted <strong>30°–45° obliquely across the crop canopy</strong>.</li>
              <li>• <strong>Crop Coverage:</strong> Wheat foliage must fill <strong>≥ 75% of the frame</strong>.</li>
              <li>• <strong>Avoid:</strong> Do <strong>not</strong> shoot straight 90° top-down at bare soil or upward into bright sky/sunlight.</li>
            </ul>
          </div>
        )}
      </div>

      {!compact && (
        <div className="flex items-center gap-2 text-[11px] text-amber-900 bg-amber-100/70 px-3 py-1.5 rounded-lg border border-amber-200/80">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>
            Photos with <strong>&gt; 40% exposed soil or background</strong> automatically trigger a Capture Quality Alert for the reviewing officer.
          </span>
        </div>
      )}
    </div>
  );
}
