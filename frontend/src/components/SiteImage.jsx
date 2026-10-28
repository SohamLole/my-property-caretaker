import React from "react";
import { SITE_IMAGES } from "@/config/siteImages";
import { cn } from "@/lib/utils";

function Placeholder({ asset, altLabel, className, compact }) {
  const decorative = !altLabel;
  return (
    <div
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : altLabel}
      aria-hidden={decorative || undefined}
      className={cn(
        "relative overflow-hidden bg-[radial-gradient(circle_at_top,#2e6f4e_0%,#1f4f39_42%,#132f23_100%)]",
        className,
      )}
    >
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.16),transparent_38%,rgba(255,255,255,0.08)_100%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.06)_0,rgba(255,255,255,0.06)_1px,transparent_1px,transparent_18px)] opacity-50" />
      <div className="absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[32px] border border-white/15" />
      <div className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[26px] border border-gold/25" />
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/25 to-transparent" />
      {!decorative && <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-white">
        {compact ? (
          <span className="font-sans text-[10px] font-semibold uppercase tracking-[0.24em] text-white/90">
            {asset.shortLabel}
          </span>
        ) : (
          <div>
            <p className="font-serif text-2xl font-semibold leading-tight text-white">
              {asset.label}
            </p>
          </div>
        )}
      </div>}
    </div>
  );
}

export default function SiteImage({
  imageKey,
  alt,
  className,
  compact = false,
  onError,
  ...props
}) {
  const asset = SITE_IMAGES[imageKey];
  const [failedSrc, setFailedSrc] = React.useState(null);

  if (!asset) {
    throw new Error(`Unknown image key: ${imageKey}`);
  }

  const resolvedAlt = alt ?? asset.alt;

  if (asset.src && failedSrc !== asset.src) {
    return (
      <img
        src={asset.src}
        alt={resolvedAlt}
        className={className}
        onError={(event) => {
          setFailedSrc(asset.src);
          onError?.(event);
        }}
        {...props}
      />
    );
  }

  return <Placeholder asset={asset} altLabel={resolvedAlt} className={className} compact={compact} />;
}
