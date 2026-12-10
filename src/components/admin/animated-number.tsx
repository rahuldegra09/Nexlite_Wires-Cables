"use client";

import { useEffect, useMemo, useState } from "react";

type Props = {
  value: number;
  locale?: string;
  currency?: string;
  maximumFractionDigits?: number;
  minimumFractionDigits?: number;
  suffix?: string;
};

export default function AnimatedNumber({
  value,
  locale = "en-IN",
  currency,
  maximumFractionDigits = 0,
  minimumFractionDigits,
  suffix = "",
}: Props) {
  const [animation, setAnimation] = useState({ value, displayValue: 0 });
  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: currency ? "currency" : "decimal",
        ...(currency ? { currency } : {}),
        maximumFractionDigits,
        ...(minimumFractionDigits === undefined ? {} : { minimumFractionDigits }),
      }),
    [currency, locale, maximumFractionDigits, minimumFractionDigits],
  );

  useEffect(() => {
    const duration = 700;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let frame = 0;
    let startTime: number | undefined;

    const animate = (time: number) => {
      if (reducedMotion) {
        setAnimation({ value, displayValue: value });
        return;
      }

      startTime ??= time;
      const progress = Math.min((time - startTime) / duration, 1);
      const easedProgress = 1 - (1 - progress) ** 3;
      setAnimation({ value, displayValue: value * easedProgress });

      if (progress < 1) {
        frame = window.requestAnimationFrame(animate);
      }
    };

    frame = window.requestAnimationFrame(animate);

    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  const displayValue = animation.value === value ? animation.displayValue : 0;

  return (
    <span aria-label={`${formatter.format(value)}${suffix}`}>
      {formatter.format(displayValue)}
      {suffix}
    </span>
  );
}
