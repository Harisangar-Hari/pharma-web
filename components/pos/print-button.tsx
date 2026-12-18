"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

const RECEIPT_WIDTH_MM = 80;
const PX_PER_MM = 96 / 25.4;

/**
 * Set the receipt page height to the bill height. This makes the print
 * preview and the printer cut match the bill, not the 500 mm roll length.
 */
function fitReceiptPageToBill() {
  if (typeof document === "undefined") return;
  const receipt = document.querySelector<HTMLElement>(".receipt-print");
  if (!receipt) return;

  const clone = receipt.cloneNode(true) as HTMLElement;
  clone.style.setProperty("position", "fixed", "important");
  clone.style.setProperty("left", "-10000px", "important");
  clone.style.setProperty("top", "0", "important");
  clone.style.setProperty("visibility", "hidden", "important");
  clone.style.setProperty("width", `${RECEIPT_WIDTH_MM}mm`, "important");
  clone.style.setProperty("max-width", "none", "important");
  clone.style.setProperty("margin", "0", "important");
  clone.style.setProperty("padding", "0", "important");
  clone.style.setProperty("border", "0", "important");
  clone.style.setProperty("border-radius", "0", "important");
  clone.style.setProperty("box-shadow", "none", "important");
  clone.style.setProperty("box-sizing", "border-box", "important");
  // Print text is weight 800. Measure with the same weight so the height matches.
  clone.style.setProperty("font-weight", "800", "important");
  clone
    .querySelectorAll<HTMLElement>("*")
    .forEach((el) => el.style.setProperty("font-weight", "800", "important"));

  document.body.appendChild(clone);
  const heightPx = clone.getBoundingClientRect().height;
  clone.remove();

  // Add 4 mm so a line cannot fall to a second page.
  const heightMm = Math.max(
    60,
    Math.ceil(heightPx / PX_PER_MM) + 4,
  );

  let style = document.getElementById("receipt-page-size");
  if (!style) {
    style = document.createElement("style");
    style.id = "receipt-page-size";
    document.head.appendChild(style);
  }
  style.textContent = `@page receipt { size: ${RECEIPT_WIDTH_MM}mm ${heightMm}mm; margin: 0; }`;
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  useEffect(() => {
    const onBeforePrint = () => fitReceiptPageToBill();
    window.addEventListener("beforeprint", onBeforePrint);
    return () => window.removeEventListener("beforeprint", onBeforePrint);
  }, []);

  return (
    <Button
      type="button"
      onClick={() => {
        fitReceiptPageToBill();
        window.print();
      }}
    >
      <Printer className="mr-1 h-4 w-4" />
      {label}
    </Button>
  );
}
