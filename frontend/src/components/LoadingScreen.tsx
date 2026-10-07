import React, { useEffect, useMemo, useState } from "react";

type LoadingScreenProps = {
  label?: string;
  rollDurationMs?: number;
  holdDurationMs?: number;
};

// Rolling letters that start at different random offsets, settle into the final word,
// hold for a brief pause, then restart the cycle.
export default function LoadingScreen({
  label = "mypropertycaretaker",
  rollDurationMs = 1800,
  holdDurationMs = 1200,
}: LoadingScreenProps) {
  const letters = useMemo(() => label.split(""), [label]);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setCycle((current) => current + 1);
    }, rollDurationMs + holdDurationMs);

    return () => window.clearTimeout(timeoutId);
  }, [cycle, rollDurationMs, holdDurationMs]);

  const prefersReduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div
      aria-hidden={false}
      className="fixed inset-0 z-[120] flex min-h-screen items-center justify-center bg-black"
      style={{ color: "#ffffff" }}
    >
      <style>{`
        @keyframes terminal-roll {
          0% {
            opacity: 0;
            transform: translate3d(0, var(--roll-shift), 0) rotateX(var(--roll-tilt));
            filter: blur(1.3px);
          }
          18% {
            opacity: 0.9;
          }
          52% {
            opacity: 1;
            transform: translate3d(0, calc(var(--roll-shift) * 0.35), 0) rotateX(calc(var(--roll-tilt) * 0.4));
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) rotateX(0deg);
            filter: blur(0);
          }
        }
        .loader-word {
          display: inline-flex;
          gap: 0.04em;
          perspective: 1200px;
          font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
          font-weight: 300;
          font-size: clamp(1.05rem, 2.6vw, 1.9rem);
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #ffffff;
          line-height: 1;
        }
        .loader-letter {
          display: inline-block;
          transform-origin: center center;
          backface-visibility: hidden;
          transform-style: preserve-3d;
          will-change: transform, opacity, filter;
        }
      `}</style>

      <div aria-hidden={false}>
        <div key={cycle} className="loader-word" role="img" aria-label={label}>
          {letters.map((ch, i) => {
            const randomSeed = ((cycle + 1) * 97 + i * 53) % 100;
            const offset = (randomSeed % 21) - 10; // keeps all rolling around the same center area
            const tilt = randomSeed % 2 === 0 ? 70 : -70;
            const delay = prefersReduced ? 0 : (randomSeed / 100) * 0.9;
            const duration = prefersReduced ? "0s" : `${0.9 + ((randomSeed % 40) / 100) * 1.2}s`;

            return (
              <span
                key={`${cycle}-${i}`}
                className="loader-letter"
                style={
                  prefersReduced
                    ? { opacity: 1, transform: "translateY(0) rotateX(0deg)" }
                    : {
                        animationName: "terminal-roll",
                        animationDuration: duration,
                        animationTimingFunction: "cubic-bezier(0.18, 0.9, 0.2, 1)",
                        animationDelay: `${delay}s`,
                        animationIterationCount: 1,
                        animationFillMode: "forwards",
                        "--roll-shift": `${offset}px`,
                        "--roll-tilt": `${tilt}deg`,
                      }
                }
              >
                {ch === " " ? "\u00A0" : ch}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
