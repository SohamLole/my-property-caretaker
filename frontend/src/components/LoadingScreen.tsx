import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";

type LoadingScreenProps = {
  label?: string;
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const LETTER_DURATION = 0.35;
const LETTER_STAGGER = 0.04;
const EXIT_DURATION = 0.45;
const PAUSE_AFTER_REVEAL = 0.6;
const DOT_STATES = ["", ".", "..", "..."];

export default function LoadingScreen({
  label = "MY PROPERTY CARETAKER",
}: LoadingScreenProps) {
  const letters = useMemo(() => label.split(""), [label]);
  const [cycle, setCycle] = useState(0);
  const [phase, setPhase] = useState<"visible" | "exit">("visible");
  const [dotIndex, setDotIndex] = useState(0);

  const revealWindowMs =
    (LETTER_DURATION + LETTER_STAGGER * Math.max(letters.length - 1, 0) + PAUSE_AFTER_REVEAL) *
    1000;

  useEffect(() => {
    setPhase("visible");
    const exitTimer = window.setTimeout(() => {
      setPhase("exit");
    }, revealWindowMs);

    return () => window.clearTimeout(exitTimer);
  }, [cycle, revealWindowMs]);

  useEffect(() => {
    if (phase !== "exit") {
      return undefined;
    }

    const nextCycleTimer = window.setTimeout(() => {
      setCycle((value) => value + 1);
    }, EXIT_DURATION * 1000 + 80);

    return () => window.clearTimeout(nextCycleTimer);
  }, [phase]);

  useEffect(() => {
    const dotsTimer = window.setInterval(() => {
      setDotIndex((value) => (value + 1) % DOT_STATES.length);
    }, 420);

    return () => window.clearInterval(dotsTimer);
  }, []);

  const wordVariants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: LETTER_STAGGER,
      },
    },
    exit: {},
  };

  const letterVariants = {
    hidden: {
      opacity: 0,
      y: 20,
      filter: "blur(8px)",
      x: 0,
    },
    visible: {
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      x: 0,
      transition: {
        duration: LETTER_DURATION,
        ease: EASE,
      },
    },
    exit: {
      opacity: 0,
      x: -28,
      y: 0,
      filter: "blur(3px)",
      transition: {
        duration: EXIT_DURATION,
        ease: EASE,
      },
    },
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex min-h-screen items-center justify-center overflow-hidden text-white"
      style={{
        backgroundColor: "#10281f",
        backgroundImage: [
          "radial-gradient(circle at top, rgba(201,168,88,0.18), transparent 34%)",
          "radial-gradient(circle at 18% 22%, rgba(255,255,255,0.12), transparent 18%)",
          "linear-gradient(160deg, #18372b 0%, #10281f 48%, #08140f 100%)",
        ].join(", "),
      }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-50">
        <div className="absolute inset-x-0 top-0 h-px bg-white/20" />
        <div className="absolute left-1/2 top-[14%] h-40 w-40 -translate-x-1/2 rounded-full bg-[#c9a858]/12 blur-3xl" />
        <div className="absolute bottom-[18%] left-[14%] h-28 w-28 rounded-full bg-white/8 blur-3xl" />
        <div className="absolute right-[10%] top-[26%] h-24 w-24 rounded-full bg-[#c9a858]/10 blur-3xl" />
      </div>

      <div className="relative flex w-full max-w-[28rem] flex-col items-center justify-center px-6 text-center">
        <div className="mb-5 rounded-full border border-white/15 bg-white/8 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.32em] text-white/72 backdrop-blur-sm sm:text-[11px]">
          Securing your property experience
        </div>

        <motion.div
          key={cycle}
          variants={wordVariants}
          initial="hidden"
          animate={phase}
          className="flex items-center justify-center overflow-hidden"
          style={{
            fontFamily: "Cormorant Garamond, serif",
            fontWeight: 600,
            letterSpacing: "0.18em",
          }}
        >
          {letters.map((letter, index) => (
            <motion.span
              key={`${cycle}-${index}-${letter}`}
              variants={letterVariants}
              className="text-[clamp(1rem,3vw,2rem)] text-white"
            >
              {letter === " " ? "\u00A0" : letter}
            </motion.span>
          ))}
        </motion.div>

        <div className="mt-4 h-px w-28 bg-gradient-to-r from-transparent via-[#c9a858] to-transparent" />

        <div
          className="mt-6 min-h-[1.25rem] text-[11px] uppercase text-white/72 sm:text-xs"
          style={{
            fontFamily: "Inter, system-ui, sans-serif",
            fontWeight: 600,
            letterSpacing: "0.35em",
          }}
        >
          <span className="inline-flex min-w-[11ch] justify-start">
            {`LOADING${DOT_STATES[dotIndex]}`}
          </span>
        </div>

        <div className="relative mt-7 h-[1px] w-40 overflow-hidden bg-white/16">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          <motion.span
            className="absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#f5e8bc] shadow-[0_0_18px_rgba(245,232,188,0.95)]"
            initial={{ x: 0 }}
            animate={{ x: 152 }}
            transition={{
              duration: 1.4,
              repeat: Infinity,
              ease: EASE,
            }}
          />
        </div>
      </div>
    </div>
  );
}
