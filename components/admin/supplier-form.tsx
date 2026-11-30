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
  createSupplierAction,
  updateSupplierAction,
} from "@/lib/actions/purchases";

type Supplier = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
};

export function SupplierForm({ supplier }: { supplier?: Supplier }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(supplier?.name ?? "");
  const [phone, setPhone] = useState(supplier?.phone ?? "");
  const [email, setEmail] = useState(supplier?.email ?? "");
  const [address, setAddress] = useState(supplier?.address ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const payload = {
      name: name.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      address: address.trim() || undefined,
    };
    const result = supplier
      ? await updateSupplierAction(supplier.id, payload)
      : await createSupplierAction(payload);
    setBusy(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(supplier ? "Supplier updated" : "Supplier added");
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant={supplier ? "ghost" : "default"} size={supplier ? "xs" : "default"} />
        }
      >
        {supplier ? "Edit" : "+ New supplier"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{supplier ? "Edit supplier" : "New supplier"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs font-medium">
            Name
            <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs font-medium">
            Phone
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs font-medium">
            Email
            <Input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs font-medium">
            Address
            <Input value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1" />
          </label>
          <Button type="button" onClick={submit} disabled={busy} className="w-full">
            {busy ? "Saving…" : "Save supplier"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
