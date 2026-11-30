export const metadata = { title: "Return Policy" };

export default function ReturnsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold">Return Policy</h1>

      <div className="prose prose-sm mt-8 max-w-none space-y-6 text-sm text-[color:var(--color-muted)]">
        <section>
          <h2 className="text-base font-semibold text-[color:var(--color-foreground)]">
            Medicines are final sale
          </h2>
          <p className="mt-2">
            For patient safety, prescription medicines, over-the-counter medicines, and
            vitamins &amp; supplements cannot be returned once they have left the
            pharmacy. This is a legal requirement for pharmacy sales.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[color:var(--color-foreground)]">
            What can be returned
          </h2>
          <p className="mt-2">
            Baby care, personal care (including fairness creams), beverages,
            first aid, health devices, and mother care products can be returned
            when they are unused and in their original sealed pack, together
            with the receipt.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[color:var(--color-foreground)]">
            Wrong or damaged products
          </h2>
          <p className="mt-2">
            If you receive a wrong, damaged, or expired product — including a medicine —
            contact us within 48 hours of delivery with photos. We will arrange a
            replacement or refund at no cost.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[color:var(--color-foreground)]">
            Refunds
          </h2>
          <p className="mt-2">
            Approved refunds are paid back by cash, card reversal, or the original
            payment method. Our staff process the refund and return the item to
            stock at the counter.
          </p>
        </section>

        <section>
          <h2 className="text-base font-semibold text-[color:var(--color-foreground)]">
            How to start a return
          </h2>
          <p className="mt-2">
            Bring the item and your receipt to the counter, or email
            support@pharmacare.example with your order number and photos of the
            issue. Our team will respond within 24 hours.
          </p>
        </section>
      </div>
    </div>
  );
}