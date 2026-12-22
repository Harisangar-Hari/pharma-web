import { formatLKR } from "@/lib/currency";

type NewOrderAlert = {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  items: string;
  total: number;
  paymentMethod: string;
  needsPrescription: boolean;
  address: string;
  notes?: string | null;
};

function paymentLabel(method: string): string {
  if (method === "COD") return "Cash on delivery";
  if (method === "STORE_CREDIT") return "Paid with store credit";
  return "Paid with wallet";
}

/**
 * Send an alert to the shop's Telegram chat when a customer places an
 * online order. Needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in .env.
 * TELEGRAM_CHAT_ID can hold one chat ID or several, separated by commas.
 * Never throws, so a failed alert cannot affect the order.
 */
export async function sendNewOrderTelegramAlert(
  alert: NewOrderAlert
): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatIds = (process.env.TELEGRAM_CHAT_ID ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!token || chatIds.length === 0) return;

  const lines = [
    "New online order",
    `Order: ${alert.orderNumber}`,
    `Customer: ${alert.customerName} (${alert.customerPhone})`,
    `Items: ${alert.items}`,
    `Total: ${formatLKR(alert.total)}`,
    `Payment: ${paymentLabel(alert.paymentMethod)}`,
  ];
  if (alert.needsPrescription) {
    lines.push("Status: Pending approval (prescription)");
  }
  lines.push(`Address: ${alert.address}`);
  const note = alert.notes?.trim();
  if (note) lines.push(`Note: ${note.slice(0, 200)}`);

  const text = lines.join("\n");
  await Promise.all(
    chatIds.map(async (chatId) => {
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${token}/sendMessage`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: chatId, text }),
            signal: AbortSignal.timeout(8000),
          }
        );
        if (!res.ok) {
          const body = await res.text().catch(() => "");
          console.error(
            `Telegram order alert failed for chat ${chatId} (${res.status}): ${body.slice(0, 200)}`
          );
        }
      } catch (e) {
        console.error(
          `Telegram order alert failed for chat ${chatId}:`,
          e instanceof Error ? e.message : e
        );
      }
    })
  );
}
