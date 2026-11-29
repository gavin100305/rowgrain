"use client";

import { useEffect } from "react";

export function LandingMotion() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute("data-entered", "");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.15 });

    document.querySelectorAll("[data-scroll-entry]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return null;
}
