import Link from "next/link";
import { Upload, FileCheck, ShieldCheck, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/animations/reveal";

export function PrescriptionCta() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12">
      <Reveal direction="up">
        <div className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#071e40_0%,#123a72_42%,#1d4e9e_74%,#3d7bd0_100%)] p-6 text-white shadow-[0_30px_60px_-38px_rgba(7,30,64,0.8)] sm:p-8 md:p-12">
          <div className="metal-sheen pointer-events-none absolute inset-0" />
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-sky-300/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-blue-200/10 blur-3xl" />
          <div className="metal-hairline pointer-events-none absolute inset-x-8 top-0" />
          <div className="relative grid gap-8 md:grid-cols-[1.4fr_0.6fr] md:items-center">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-sky-200">
                Pharmacist support
              </p>
              <h2 className="page-heading text-2xl sm:text-3xl">Have a prescription?</h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-sky-50/80">
                Upload it and our licensed pharmacists will verify it within a few hours. Order
                prescription medicines easily and safely.
              </p>
              <ol className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
                <li className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                    <Upload className="h-4 w-4 text-sky-100" />
                  </span>
                  Upload
                </li>
                <li className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                    <FileCheck className="h-4 w-4 text-sky-100" />
                  </span>
                  Pharmacist review
                </li>
                <li className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                    <ShieldCheck className="h-4 w-4 text-sky-100" />
                  </span>
                  Safe delivery
                </li>
              </ol>
            </div>
            <Link href="/prescription" className="md:justify-self-end">
              <Button
                size="lg"
                className="w-full bg-none bg-white text-[color:var(--color-primary)] shadow-[0_14px_30px_-16px_rgba(0,0,0,0.5)] hover:bg-sky-50 md:w-auto"
              >
                Upload prescription
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
