import React, { useMemo } from "react";

type LoadingScreenProps = {
  label?: string;
};

// Minimal, pure-black loading screen with independent rolling-letter animation.
export default function LoadingScreen({ label = "mypropertycaretaker" }: LoadingScreenProps) {
  const letters = useMemo(() => label.split(""), [label]);

  // Respect reduced motion preference
  const prefersReduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div
      aria-hidden={false}
      className="fixed inset-0 z-[120] flex min-h-screen items-center justify-center bg-black"
      style={{ color: "#ffffff" }}
    >
      <style>{`
        @keyframes roll-vertical {
          0% { transform: translateY(100%) rotateX(25deg); opacity: 0.02; }
          30% { transform: translateY(0%) rotateX(0deg); opacity: 1; }
          70% { transform: translateY(-100%) rotateX(-25deg); opacity: 0.02; }
          100% { transform: translateY(100%) rotateX(25deg); opacity: 0.02; }
        }
        .loader-word { display: inline-flex; gap: 0.06em; font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial; font-weight: 700; font-size: clamp(1.25rem, 4vw, 2.2rem); letter-spacing: 0.04em; }
        .loader-letter { display: inline-block; transform-origin: center center; backface-visibility: hidden; }
      `}</style>

      <div className="loader-word" role="img" aria-label={label}>
        {letters.map((ch, i) => {
          const delay = `${(i % 8) * 0.08}s`;
          const duration = `${1.1 + (i % 3) * 0.08}s`;
          return (
            <span
              key={i}
              className="loader-letter"
              style={
                prefersReduced
                  ? { willChange: "transform", opacity: 1 }
                  : {
                      animationName: "roll-vertical",
                      animationDuration: duration,
                      animationTimingFunction: "cubic-bezier(0.22,1,0.36,1)",
                      animationIterationCount: "infinite",
                      animationDelay: delay,
                      display: "inline-block",
                    }
              }
            >
              {ch === " " ? '\u00A0' : ch}
            </span>
          );
        })}
      </div>
    </div>
  );
}
