"use client";

import { useEffect, useLayoutEffect } from "react";

export function LandingMotion() {
  useLayoutEffect(() => {
    const landing = document.querySelector<HTMLElement>(".landing");
    const mark = landing?.querySelector<HTMLElement>(".wordmark");
    if (!landing || !mark) return;

    const controller = new AbortController();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => {
      controller.abort();
      landing.dataset.opening = "done";
    };
    if (motion.matches || location.hash || scrollY || landing.dataset.opening === "done") {
      finish();
      return;
    }

    // The link itself travels from the viewport center to its normal header position.
    const play = () => {
      if (controller.signal.aborted) return;
      const box = mark.getBoundingClientRect();
      mark.style.setProperty("--start-x", (innerWidth - box.width) / 2 - box.left + "px");
      mark.style.setProperty("--start-y", (innerHeight - box.height) / 2 - box.top + "px");
      mark.style.setProperty("--start-scale", String(Math.min(4, innerWidth * .74 / box.width, innerHeight / 100)));
      mark.style.setProperty("--mark-offset", (box.width - 22) / 2 + "px");
      landing.dataset.opening = "playing";
    };
    const options = { passive: true, signal: controller.signal };
    for (const event of ["pointerdown", "keydown", "focusin", "scroll", "resize", "dragenter", "click"]) {
      window.addEventListener(event, finish, options);
    }
    motion.addEventListener("change", finish, options);
    const start = window.setTimeout(play, 180);
    document.fonts.ready.then(() => {
      window.clearTimeout(start);
      if (!landing.dataset.opening) play();
    });
    const end = window.setTimeout(finish, 2900);
    return () => {
      controller.abort();
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, []);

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

  return <button type="button" className="skip-opening">Skip intro</button>;
}
