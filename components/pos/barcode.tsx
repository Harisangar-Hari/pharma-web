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
  fit = false,
  displayValue = true,
}: {
  value: string;
  height?: number;
  width?: number;
  fontSize?: number;
  margin?: number;
  /** Scale the SVG to its box and center it. Use inside a fixed box. */
  fit?: boolean;
  /** Show the encoded number under the bars. */
  displayValue?: boolean;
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
        displayValue,
        fontSize,
        margin,
      });
      if (fit) {
        // Set the size as attributes too, so the barcode cannot overflow its
        // box and get cut off on the right, even without the label CSS.
        el.setAttribute("width", "100%");
        el.setAttribute("height", "100%");
        el.setAttribute("preserveAspectRatio", "xMidYMid meet");
      }
    } catch {
      // A value the encoder rejects should never take the screen down.
      el.innerHTML = "";
    }
  }, [value, height, width, fontSize, margin, fit, displayValue]);

  return <svg ref={ref} className="mx-auto block max-w-full" />;
}
