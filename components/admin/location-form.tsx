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
  createLocationAction,
  setDefaultLocationAction,
  toggleLocationAction,
  updateLocationAction,
} from "@/lib/actions/locations";

type Branch = {
  id: string;
  name: string;
  code: string | null;
  address: string | null;
  phone: string | null;
  isDefault: boolean;
  isActive: boolean;
};

export function LocationForm({ branch }: { branch?: Branch }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(branch?.name ?? "");
  const [code, setCode] = useState(branch?.code ?? "");
  const [address, setAddress] = useState(branch?.address ?? "");
  const [phone, setPhone] = useState(branch?.phone ?? "");
  const [isDefault, setIsDefault] = useState(branch?.isDefault ?? false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const payload = {
      name: name.trim(),
      code: code.trim() || undefined,
      address: address.trim() || undefined,
      phone: phone.trim() || undefined,
      isDefault,
    };
    const result = branch
      ? await updateLocationAction(branch.id, payload)
      : await createLocationAction(payload);
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(branch ? "Branch updated" : "Branch added");
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant={branch ? "ghost" : "default"} size={branch ? "xs" : "default"} />}
      >
        {branch ? "Edit" : "+ New branch"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{branch ? "Edit branch" : "New branch"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs font-medium">
            Name
            <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs font-medium">
            Code
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="mt-1" placeholder="e.g. COL-03" />
          </label>
          <label className="block text-xs font-medium">
            Address
            <Input value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1" />
          </label>
          <label className="block text-xs font-medium">
            Phone
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1" />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
            Default counter for POS
          </label>
          <Button type="button" onClick={submit} disabled={busy} className="w-full">
            {busy ? "Saving…" : "Save branch"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LocationActions({
  branchId,
  isDefault,
  isActive,
}: {
  branchId: string;
  isDefault: boolean;
  isActive: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async (action: "default" | "toggle") => {
    setBusy(true);
    const result =
      action === "default"
        ? await setDefaultLocationAction(branchId)
        : await toggleLocationAction(branchId);
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex justify-end gap-1">
      {!isDefault && isActive && (
        <Button type="button" variant="ghost" size="xs" onClick={() => run("default")} disabled={busy}>
          Make default
        </Button>
      )}
      <Button type="button" variant="ghost" size="xs" onClick={() => run("toggle")} disabled={busy}>
        {isActive ? "Disable" : "Enable"}
      </Button>
    </div>
  );
}
