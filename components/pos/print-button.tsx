"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

// Printable width of an 80 mm thermal roll (the paper is 80 mm, the print
// area is 72 mm). A wider page clips the right side of the bill.
const RECEIPT_WIDTH_MM = 72;
const PX_PER_MM = 96 / 25.4;
const STYLE_ID = "receipt-page-size";

function removeReceiptPageStyle() {
  document.getElementById(STYLE_ID)?.remove();
}

/**
 * Set the receipt page height to the bill height. This makes the print
 * preview and the printer cut match the bill, not the 500 mm roll length.
 */
function fitReceiptPageToBill() {
  if (typeof document === "undefined") return;
  const receipt = document.querySelector<HTMLElement>(".receipt-print");
  if (!receipt) {
    removeReceiptPageStyle();
    return;
  }

  const clone = receipt.cloneNode(true) as HTMLElement;
  clone.style.setProperty("position", "fixed", "important");
  clone.style.setProperty("left", "-10000px", "important");
  clone.style.setProperty("top", "0", "important");
  clone.style.setProperty("visibility", "hidden", "important");
  clone.style.setProperty("width", `${RECEIPT_WIDTH_MM}mm`, "important");
  clone.style.setProperty("max-width", "none", "important");
  clone.style.setProperty("margin", "0", "important");
  clone.style.setProperty("padding", "0 1mm", "important");
  clone.style.setProperty("border", "0", "important");
  clone.style.setProperty("border-radius", "0", "important");
  clone.style.setProperty("box-shadow", "none", "important");
  clone.style.setProperty("box-sizing", "border-box", "important");
  clone.style.setProperty("overflow-wrap", "anywhere", "important");
  // Print text is weight 800 with a light stroke. Measure with the same
  // weight and stroke so the page height matches the printed bill.
  clone.style.setProperty("font-weight", "800", "important");
  clone.style.setProperty("-webkit-text-stroke", "0.15px #000000", "important");
  clone.querySelectorAll<HTMLElement>("*").forEach((el) => {
    el.style.setProperty("font-weight", "800", "important");
    el.style.setProperty("-webkit-text-stroke", "0.15px #000000", "important");
  });

  // Keep the clone in the same shell as the bill so shell table rules apply
  // exactly as they do when printed.
  (receipt.parentElement ?? document.body).appendChild(clone);
  const heightPx = clone.getBoundingClientRect().height;
  clone.remove();

  // Add 4 mm so a line cannot fall to a second page.
  const heightMm = Math.max(60, Math.ceil(heightPx / PX_PER_MM) + 4);

  let style = document.getElementById(STYLE_ID);
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = `@page { size: ${RECEIPT_WIDTH_MM}mm ${heightMm}mm; margin: 0; } @page receipt { size: ${RECEIPT_WIDTH_MM}mm ${heightMm}mm; margin: 0; }`;
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  useEffect(() => {
    const onBeforePrint = () => fitReceiptPageToBill();
    window.addEventListener("beforeprint", onBeforePrint);

    // Set the page size early so the preview never uses the 500 mm roll.
    const receipt = document.querySelector<HTMLElement>(".receipt-print");
    if (receipt) {
      fitReceiptPageToBill();
      const raf = requestAnimationFrame(fitReceiptPageToBill);
      void document.fonts?.ready.then(() => fitReceiptPageToBill());
      const observer = new ResizeObserver(() => fitReceiptPageToBill());
      observer.observe(receipt);
      return () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
        window.removeEventListener("beforeprint", onBeforePrint);
        removeReceiptPageStyle();
      };
    }

    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      removeReceiptPageStyle();
    };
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
