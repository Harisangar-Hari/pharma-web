"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Truck, Clock, Sparkles, ArrowRight } from "lucide-react";
import { gsap, prefersReducedMotion } from "@/lib/gsap";
import type { Dict } from "@/lib/i18n";

export function Hero({ dict }: { dict: Dict }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const t = (key: string, fallback: string) => dict[key] ?? fallback;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      gsap.from(".hero-badge", { opacity: 0, y: 20, duration: 0.6, ease: "power3.out" });
      gsap.from(".hero-title", {
        opacity: 0,
        y: 30,
        duration: 0.8,
        delay: 0.1,
        ease: "power3.out",
      });
      gsap.from(".hero-sub", {
        opacity: 0,
        y: 20,
        duration: 0.7,
        delay: 0.25,
        ease: "power3.out",
      });
      gsap.from(".hero-cta > *", {
        opacity: 0,
        y: 16,
        duration: 0.5,
        delay: 0.4,
        stagger: 0.08,
        ease: "power3.out",
      });
      gsap.from(".hero-card", {
        opacity: 0,
        y: 24,
        duration: 0.6,
        delay: 0.5,
        stagger: 0.1,
        ease: "power3.out",
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section className="relative overflow-hidden bg-[linear-gradient(135deg,#061a36_0%,#0e3468_32%,#1b55a8_66%,#4b85d9_100%)] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(191,219,254,0.26),transparent_30%),radial-gradient(circle_at_85%_10%,rgba(226,238,255,0.2),transparent_28%),radial-gradient(circle_at_70%_90%,rgba(59,130,246,0.28),transparent_32%)]" />
      <div className="metal-sheen pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-sky-300/10 blur-3xl animate-float-soft" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-72 w-72 rounded-full bg-blue-300/10 blur-3xl" />
      <div className="metal-hairline pointer-events-none absolute inset-x-0 bottom-0" />

      <div
        ref={containerRef}
        className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:py-20 md:grid-cols-[1.15fr_0.85fr] md:items-center md:py-24"
      >
        <div>
          <p className="hero-badge mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-sky-200" />
            {t("hero.badge", "Trusted by 50,000+ customers")}
          </p>
          <h1 className="hero-title font-royal text-[2.1rem] font-bold leading-[1.14] sm:text-5xl md:text-[3.4rem]">
            {t("hero.title", "Your trusted online pharmacy")}
          </h1>
          <p className="hero-sub mt-5 max-w-xl text-base leading-relaxed text-sky-50/85 sm:text-lg">
            {t(
              "hero.sub",
              "Genuine medicines, vitamins, baby care and health essentials — delivered to your door with pharmacist support."
            )}
          </p>
          <div className="hero-cta mt-8 flex flex-wrap gap-3">
            <Link href="/shop">
              <Button
                size="lg"
                className="bg-none bg-white text-[color:var(--color-primary)] shadow-[0_14px_30px_-16px_rgba(0,0,0,0.55)] hover:bg-sky-50"
              >
                {t("hero.shopNow", "Shop now")}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/prescription">
              <Button
                size="lg"
                variant="outline"
                className="border-white/35 bg-white/10 text-white shadow-none hover:border-white/60 hover:bg-white/15 hover:text-white"
              >
                {t("hero.uploadRx", "Upload prescription")}
              </Button>
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-sky-50/75">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-sky-200" />
              100% genuine medicines
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-4 w-4 text-sky-200" />
              Free delivery over LKR 499
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center text-sm sm:gap-4">
          <div className="hero-card rounded-2xl border border-white/20 bg-white/10 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-md transition-transform duration-300 hover:-translate-y-1 sm:p-5">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <ShieldCheck className="h-5 w-5 text-sky-100" />
            </span>
            <p className="font-semibold">{t("hero.genuine", "100% Genuine")}</p>
            <p className="mt-1 hidden text-[11px] text-sky-50/70 sm:block">Verified stock</p>
          </div>
          <div className="hero-card rounded-2xl border border-white/20 bg-white/10 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-md transition-transform duration-300 hover:-translate-y-1 sm:p-5">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <Truck className="h-5 w-5 text-sky-100" />
            </span>
            <p className="font-semibold">{t("hero.fast", "Fast Delivery")}</p>
            <p className="mt-1 hidden text-[11px] text-sky-50/70 sm:block">Island-wide</p>
          </div>
          <div className="hero-card rounded-2xl border border-white/20 bg-white/10 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] backdrop-blur-md transition-transform duration-300 hover:-translate-y-1 sm:p-5">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <Clock className="h-5 w-5 text-sky-100" />
            </span>
            <p className="font-semibold">{t("hero.support", "24/7 Support")}</p>
            <p className="mt-1 hidden text-[11px] text-sky-50/70 sm:block">Pharmacist help</p>
          </div>
        </div>
      </div>
    </section>
  );
}
