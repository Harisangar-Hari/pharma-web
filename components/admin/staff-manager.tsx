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
import { STAFF_ROLES, type StaffRoleValue } from "@/lib/permissions-shared";
import {
  createStaffAction,
  resetStaffPasswordAction,
  updateStaffAction,
} from "@/lib/actions/staff";

export type StaffMember = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
};

export function StaffForm({ member }: { member?: StaffMember }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [role, setRole] = useState<StaffRoleValue>(
    (member?.role as StaffRoleValue) ?? "PHARMACIST"
  );
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = member
      ? await updateStaffAction({
          userId: member.id,
          name: name.trim(),
          phone: phone.trim() || undefined,
          role,
        })
      : await createStaffAction({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          role,
          password,
        });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(member ? "Staff account updated" : "Staff account created");
    setPassword("");
    if (!member) {
      setName("");
      setEmail("");
      setPhone("");
    }
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={member ? "ghost" : "default"}
            size={member ? "xs" : "default"}
          />
        }
      >
        {member ? "Edit" : "+ Add staff"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {member ? "Edit staff account" : "Add staff account"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs font-medium">
            Name
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1"
              placeholder="Full name"
            />
          </label>
          <label className="block text-xs font-medium">
            Email
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={Boolean(member)}
              className="mt-1"
              placeholder="name@example.com"
            />
            {member && (
              <span className="mt-1 block text-[11px] font-normal text-[color:var(--color-muted)]">
                Email is the login name and cannot be changed here.
              </span>
            )}
          </label>
          <label className="block text-xs font-medium">
            Phone
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1"
              placeholder="Optional"
            />
          </label>
          <label className="block text-xs font-medium">
            Role
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRoleValue)}
              className="mt-1 h-10 w-full rounded-xl border border-[color:var(--color-border)] bg-white px-2 text-sm"
            >
              {STAFF_ROLES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] font-normal text-[color:var(--color-muted)]">
              {STAFF_ROLES.find((option) => option.value === role)?.description}
            </span>
          </label>
          {!member && (
            <label className="block text-xs font-medium">
              Password
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1"
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            </label>
          )}
          <Button type="button" onClick={submit} disabled={busy} className="w-full">
            {busy
              ? "Saving…"
              : member
                ? "Save changes"
                : "Create staff account"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ResetStaffPasswordForm({ member }: { member: StaffMember }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const result = await resetStaffPasswordAction({
      userId: member.id,
      password,
    });
    setBusy(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(`Password reset for ${member.name}`);
    setPassword("");
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="xs" />}>
        Reset password
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset password</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-[color:var(--color-muted)]">
            Set a new password for {member.name}. Existing sign-ins stay active
            until they expire or the user logs out.
          </p>
          <label className="block text-xs font-medium">
            New password
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1"
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
          </label>
          <Button type="button" onClick={submit} disabled={busy} className="w-full">
            {busy ? "Saving…" : "Set new password"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
