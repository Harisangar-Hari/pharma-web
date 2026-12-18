"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

/**
 * Code 128 barcode rendered into an inline SVG, so it prints crisply and needs
 * no network request at the counter.
 */
export function Barcode({
  value,
  height = 48,
  width = 1.6,
  fontSize = 14,
  margin = 6,
}: {
  value: string;
  height?: number;
  width?: number;
  fontSize?: number;
  margin?: number;
}) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    try {
      JsBarcode(el, value, {
        format: "CODE128",
        height,
        width,
        displayValue: true,
        fontSize,
        margin,
      });
    } catch {
      // A value the encoder rejects should never take the screen down.
      el.innerHTML = "";
    }
  }, [value, height, width, fontSize, margin]);

  return <svg ref={ref} className="mx-auto block max-w-full" />;
}
