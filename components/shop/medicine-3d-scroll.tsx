"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/gsap";

const SPARKS = [
  { top: "20%", left: "16%", delay: "0s" },
  { top: "68%", left: "80%", delay: "0.9s" },
  { top: "28%", left: "82%", delay: "1.7s" },
  { top: "74%", left: "18%", delay: "2.4s" },
];

export function Medicine3DScroll() {
  const wrapRef = useRef<HTMLElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const mount = mountRef.current;
    if (!wrap || !mount) return;

    let disposed = false;
    let cleanup: (() => void) | undefined;

    import("@/lib/medicine-3d-scene")
      .then(({ initMedicineScene }) => {
        if (disposed) return;
        cleanup = initMedicineScene(wrap, mount, prefersReducedMotion());
        wrap.classList.add("med3d-webgl-ready");
      })
      .catch((error) => {
        console.error("3D medicine scene failed to start", error);
      });

    return () => {
      disposed = true;
      cleanup?.();
      wrap.classList.remove("med3d-webgl-ready");
    };
  }, []);

  return (
    <section
      ref={wrapRef}
      className="med3d-scroll"
      aria-label="Interactive 3D medicine story: a capsule opens, then reassembles as a medicine bottle"
    >
      <div className="med3d-sticky">
        <div className="med3d-bg" aria-hidden="true" />
        <div className="med3d-grid" aria-hidden="true" />
        <div className="metal-hairline absolute inset-x-0 top-0 z-10" aria-hidden="true" />

        <div className="med3d-orbit" aria-hidden="true" />
        <div className="med3d-orbit med3d-orbit-2" aria-hidden="true" />

        {SPARKS.map((s, i) => (
          <span
            key={i}
            className="med3d-spark"
            aria-hidden="true"
            style={{ top: s.top, left: s.left, animationDelay: s.delay }}
          />
        ))}

        <div ref={mountRef} className="med3d-webgl" aria-hidden="true" />

        <div className="med3d-fallback" aria-hidden="true">
          <div className="med3d-fallback-capsule">
            <span className="med3d-fallback-half fb-left" />
            <span className="med3d-fallback-half fb-right" />
          </div>
        </div>

        <div className="med3d-copy">
          <div className="med3d-phase med3d-phase-1">
            <p className="med3d-kicker">Medi World Pharmacy · The care ritual</p>
            <h2 className="med3d-heading">Every dose, a small act of care.</h2>
            <p className="med3d-sub">Scroll to open the capsule. Every part tells a story.</p>
          </div>
          <div className="med3d-phase med3d-phase-2">
            <p className="med3d-kicker">Part by part</p>
            <h2 className="med3d-heading">Unboxed with precision.</h2>
            <p className="med3d-sub">Each shell, each granule, each seal is checked and traced.</p>
          </div>
          <div className="med3d-phase med3d-phase-3">
            <p className="med3d-kicker">Reassembled for you</p>
            <h2 className="med3d-heading">Sealed, safe, ready for home.</h2>
            <p className="med3d-sub">
              From our pharmacy shelf to your door — every seal checked, every batch traceable.
            </p>
          </div>
        </div>

        <div className="med3d-scroll-hint">
          <span>Scroll to unpack</span>
          <span className="med3d-mouse" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
