"use client";
// OpenLearn adaptation of React Bits BlurText (David Haz). See REACT-BITS-LICENSE.md.
import { motion, useReducedMotion } from "motion/react";
export default function BlurText({
  text,
  delay,
  stepDuration,
}: {
  text: string;
  delay: number;
  stepDuration: number;
}) {
  const reduced = useReducedMotion();
  return (
    <p className="blur-text">
      <span className="sr-only">{text}</span>
      {text.split(" ").map((word, i) => (
        <motion.span
          aria-hidden
          key={i}
          className="inline-block whitespace-pre"
          initial={false}
          animate={
            reduced
              ? {}
              : {
                  opacity: [0.65, 1],
                  filter: ["blur(3px)", "blur(0px)"],
                  y: [3, 0],
                }
          }
          transition={{ duration: stepDuration * 2, delay: (i * delay) / 1000 }}
        >
          {i ? " " + word : word}
        </motion.span>
      ))}
    </p>
  );
}
