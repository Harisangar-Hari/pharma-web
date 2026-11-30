/** The app trades in Sri Lankan rupees only. */
export const CURRENCY_CODE = "LKR";

/**
 * Formats an amount as Sri Lankan rupees, e.g. `LKR 1,250.00`.
 *
 * Hand-rolled instead of `Intl.NumberFormat` so server-rendered and
 * client-rendered prices are always byte-identical (no ICU/locale drift
 * between the Node server and the browser).
 */
export function formatLKR(value: number, decimals = 2): string {
  const amount = Number.isFinite(value) ? value : 0;
  const [whole, fraction] = Math.abs(amount).toFixed(decimals).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = amount < 0 ? "-" : "";
  return `${sign}LKR ${grouped}${fraction ? `.${fraction}` : ""}`;
}
