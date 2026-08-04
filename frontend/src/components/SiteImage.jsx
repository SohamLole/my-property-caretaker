import React from "react";
import { SITE_IMAGES } from "@/config/siteImages";
import { cn } from "@/lib/utils";

function Placeholder({ asset, altLabel, className, compact }) {
  return (
    <div
      role="img"
      aria-label={altLabel}
      className={cn(
        "relative overflow-hidden bg-[radial-gradient(circle_at_top,#2e6f4e_0%,#1f4f39_42%,#132f23_100%)]",
        className,
      )}
    >
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.16),transparent_38%,rgba(255,255,255,0.08)_100%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.06)_0,rgba(255,255,255,0.06)_1px,transparent_1px,transparent_18px)] opacity-50" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/25 to-transparent" />
      <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-white">
        {compact ? (
          <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.24em] text-white/90">
            {asset.shortLabel}
          </span>
        ) : (
          <div>
            <p className="font-sans text-[10px] font-semibold uppercase tracking-[0.32em] text-white/75">
              Image Placeholder
            </p>
            <p className="mt-3 font-serif text-2xl font-semibold leading-tight text-white">
              {asset.label}
            </p>
            <p className="mt-4 font-sans text-[11px] uppercase tracking-[0.18em] text-white/60">
              Update in src/config/siteImages.js
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SiteImage({
  imageKey,
  alt,
  className,
  compact = false,
  ...props
}) {
  const asset = SITE_IMAGES[imageKey];

  if (!asset) {
    throw new Error(`Unknown image key: ${imageKey}`);
  }

  const resolvedAlt = alt ?? asset.alt;

  if (asset.src) {
    return (
      <img
        src={asset.src}
        alt={resolvedAlt}
        className={className}
        {...props}
      />
    );
  }

  return <Placeholder asset={asset} altLabel={resolvedAlt} className={className} compact={compact} />;
}
