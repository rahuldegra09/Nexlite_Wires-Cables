"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function ScrollReveal({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  const targetRef = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.08 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={targetRef}
      className={`${className} transition-[opacity,transform] duration-700 ease-out ${
        revealed
          ? "opacity-100 translate-y-0"
          : "motion-safe:opacity-0 motion-safe:translate-y-8"
      }`}
    >
      {children}
    </section>
  );
}

export default function ScrollExperience() {
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const updateProgress = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const scrollableHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const progress =
          scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;
        progressRef.current?.style.setProperty(
          "transform",
          `scaleX(${Math.min(1, Math.max(0, progress))})`,
        );
      });
    };

    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    updateProgress();

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, []);

  return (
    <div
      ref={progressRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-[82px] z-[49] h-[3px] w-full origin-left scale-x-0 bg-gradient-to-r from-copper via-copper-light to-sky-400 opacity-90 shadow-[0_0_10px_rgba(227,72,50,0.65)] motion-safe:transition-transform motion-safe:duration-100 max-[820px]:top-[70px]"
    />
  );
}
