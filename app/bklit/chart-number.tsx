"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";

const whole = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export function ChartNumber({ value, percent, fractional = false }: {
  value: number;
  percent: boolean;
  fractional?: boolean;
}) {
  const displayed = useMotionValue(value);
  const formatted = useTransform(displayed, (current) => (fractional ? decimal : whole).format(current));
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) {
      displayed.set(value);
      return;
    }
    const animation = animate(displayed, value, { duration: .38, ease: "easeOut" });
    return () => animation.stop();
  }, [displayed, reducedMotion, value]);

  return <strong><motion.span>{formatted}</motion.span>{percent && "%"}</strong>;
}
