"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  createCouponAction,
  updateCouponAction,
} from "@/lib/actions/coupons";

type Coupon = {
  id: string;
  code: string;
  description: string | null;
  type: "PERCENT" | "FIXED";
  value: number;
  minSubtotal: number;
  maxDiscount: number | null;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  perUserLimit: number;
  isActive: boolean;
};

export function CouponForm({ coupon }: { coupon?: Coupon }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    code: coupon?.code ?? "",
    description: coupon?.description ?? "",
    type: coupon?.type ?? ("PERCENT" as "PERCENT" | "FIXED"),
    value: coupon ? String(coupon.value) : "10",
    minSubtotal: coupon ? String(coupon.minSubtotal) : "0",
    maxDiscount: coupon?.maxDiscount !== null && coupon ? String(coupon.maxDiscount) : "",
    startsAt: coupon?.startsAt ?? "",
    endsAt: coupon?.endsAt ?? "",
    usageLimit: coupon?.usageLimit !== null && coupon ? String(coupon.usageLimit) : "",
    perUserLimit: coupon ? String(coupon.perUserLimit) : "1",
    isActive: coupon?.isActive ?? true,
  });
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    const payload = {
      code: form.code,
      description: form.description || undefined,
      type: form.type,
      value: Number(form.value) || 0,
      minSubtotal: Number(form.minSubtotal) || 0,
      maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
      startsAt: form.startsAt || undefined,
      endsAt: form.endsAt || undefined,
      usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
      perUserLimit: Number(form.perUserLimit) || 1,
      isActive: form.isActive,
    };

    setBusy(true);
    const result = coupon
      ? await updateCouponAction(coupon.id, payload)
      : await createCouponAction(payload);
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(coupon ? "Coupon updated" : "Coupon created");
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant={coupon ? "ghost" : "default"} size={coupon ? "xs" : "default"} />}
      >
        {coupon ? "Edit" : "+ New coupon"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{coupon ? "Edit coupon" : "New coupon"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-medium">
              Code
              <Input value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className="mt-1" />
            </label>
            <label className="text-xs font-medium">
              Type
              <select
                value={form.type}
                onChange={(e) => set("type", e.target.value as "PERCENT" | "FIXED")}
                className="mt-1 h-8 w-full rounded-lg border border-[color:var(--color-border)] px-2 text-sm"
              >
                <option value="PERCENT">Percent off</option>
                <option value="FIXED">Fixed amount off</option>
              </select>
            </label>
            <label className="text-xs font-medium">
              Value
              <Input type="number" min={0} step="0.01" value={form.value} onChange={(e) => set("value", e.target.value)} className="mt-1" />
            </label>
            <label className="text-xs font-medium">
              Minimum spend
              <Input type="number" min={0} step="0.01" value={form.minSubtotal} onChange={(e) => set("minSubtotal", e.target.value)} className="mt-1" />
            </label>
            <label className="text-xs font-medium">
              Max discount
              <Input type="number" min={0} step="0.01" value={form.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value)} className="mt-1" placeholder="Optional" />
            </label>
            <label className="text-xs font-medium">
              Usage limit
              <Input type="number" min={1} value={form.usageLimit} onChange={(e) => set("usageLimit", e.target.value)} className="mt-1" placeholder="Unlimited" />
            </label>
            <label className="text-xs font-medium">
              Starts
              <Input type="date" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} className="mt-1" />
            </label>
            <label className="text-xs font-medium">
              Ends
              <Input type="date" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} className="mt-1" />
            </label>
            <label className="text-xs font-medium">
              Uses per customer
              <Input type="number" min={1} value={form.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} className="mt-1" />
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-medium">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              Active
            </label>
          </div>
          <label className="block text-xs font-medium">
            Description
            <Input value={form.description} onChange={(e) => set("description", e.target.value)} className="mt-1" placeholder="Shown to staff" />
          </label>
          <Button type="button" onClick={submit} disabled={busy} className="w-full">
            {busy ? "Saving…" : "Save coupon"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CouponRowActions({
  couponId,
  isActive,
  used,
}: {
  couponId: string;
  isActive: boolean;
  used: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async (action: "toggle" | "delete") => {
    setBusy(true);
    const { toggleCouponAction, deleteCouponAction } = await import("@/lib/actions/coupons");
    const result =
      action === "toggle"
        ? await toggleCouponAction(couponId)
        : await deleteCouponAction(couponId);
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex justify-end gap-1">
      <Button type="button" variant="ghost" size="xs" onClick={() => run("toggle")} disabled={busy}>
        {isActive ? "Deactivate" : "Activate"}
      </Button>
      {used === 0 && (
        <Button type="button" variant="ghost" size="xs" onClick={() => run("delete")} disabled={busy}>
          Delete
        </Button>
      )}
    </div>
  );
}
