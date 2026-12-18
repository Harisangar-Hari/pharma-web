import { requirePage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { STAFF_ROLES } from "@/lib/permissions-shared";
import { PageHeader } from "@/components/ui/page-header";
import { ShieldCheck } from "lucide-react";
import {
  StaffForm,
  ResetStaffPasswordForm,
} from "@/components/admin/staff-manager";

const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  STAFF_ROLES.map((role) => [role.value, role.label])
);

export default async function StaffPage() {
  await requirePage("staff.manage");

  const staff = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "PHARMACIST", "DISPENSER", "CASHIER"] } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
    },
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Admin"
        title="Staff & roles"
        description="Create staff accounts, assign roles and reset passwords."
        icon={ShieldCheck}
        actions={<StaffForm />}
      />

      <div className="overflow-x-auto rounded-lg border border-[color:var(--color-border)] bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-left text-xs uppercase text-[color:var(--color-muted)]">
            <tr>
              <th className="px-4 py-2">Staff member</th>
              <th className="px-4 py-2">Role</th>
              <th className="px-4 py-2">Phone</th>
              <th className="px-4 py-2">Added</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((member) => (
              <tr
                key={member.id}
                className="border-b border-[color:var(--color-border)] last:border-0"
              >
                <td className="px-4 py-2">
                  <p className="font-medium">{member.name}</p>
                  <p className="text-xs text-[color:var(--color-muted)]">
                    {member.email}
                  </p>
                </td>
                <td className="px-4 py-2 text-xs">
                  <span className="inline-flex rounded-md bg-[color:var(--color-surface)] px-2 py-0.5 font-semibold">
                    {ROLE_LABELS[member.role] ?? member.role}
                  </span>
                </td>
                <td className="px-4 py-2 text-xs">{member.phone ?? "—"}</td>
                <td className="px-4 py-2 text-xs">
                  {member.createdAt.toLocaleDateString("en-GB")}
                </td>
                <td className="px-4 py-2">
                  <div className="flex items-center justify-end gap-1">
                    <ResetStaffPasswordForm
                      member={{
                        id: member.id,
                        name: member.name,
                        email: member.email,
                        phone: member.phone,
                        role: member.role,
                      }}
                    />
                    <StaffForm
                      member={{
                        id: member.id,
                        name: member.name,
                        email: member.email,
                        phone: member.phone,
                        role: member.role,
                      }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {staff.length === 0 && (
          <p className="p-8 text-center text-sm text-[color:var(--color-muted)]">
            No staff accounts yet.
          </p>
        )}
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        {STAFF_ROLES.map((role) => (
          <div
            key={role.value}
            className="rounded-lg border border-[color:var(--color-border)] bg-white p-3"
          >
            <p className="text-sm font-semibold">{role.label}</p>
            <p className="mt-0.5 text-xs text-[color:var(--color-muted)]">
              {role.description}
            </p>
          </div>
        ))}
      </section>

      <p className="text-xs text-[color:var(--color-muted)]">
        Role changes apply after the staff member logs out and logs in again.
        Only admins can open this page. You cannot change your own role, and the
        last admin account cannot be demoted. Customers are managed on the
        Customers page.
      </p>
    </div>
  );
}
