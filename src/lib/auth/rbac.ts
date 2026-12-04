import type { ClinicRole } from "@prisma/client";

export type Permission =
  | "dashboard:read"
  | "patients:read"
  | "patients:write"
  | "patients:archive"
  | "patients:export"
  | "appointments:read"
  | "appointments:write"
  | "appointments:override"
  | "medical_history:read"
  | "medical_history:write"
  | "odontogram:read"
  | "odontogram:write"
  | "clinical_notes:read"
  | "clinical_notes:write"
  | "clinical_notes:finalize"
  | "treatment_plans:read"
  | "treatment_plans:write"
  | "documents:read"
  | "documents:write"
  | "documents:delete"
  | "billing:read"
  | "billing:write"
  | "billing:adjust"
  | "reports:read"
  | "team:read"
  | "team:manage"
  | "settings:read"
  | "settings:manage";

const ALL_CLINIC_PERMISSIONS: Permission[] = [
  "dashboard:read",
  "patients:read",
  "patients:write",
  "patients:archive",
  "patients:export",
  "appointments:read",
  "appointments:write",
  "appointments:override",
  "medical_history:read",
  "medical_history:write",
  "odontogram:read",
  "odontogram:write",
  "clinical_notes:read",
  "clinical_notes:write",
  "clinical_notes:finalize",
  "treatment_plans:read",
  "treatment_plans:write",
  "documents:read",
  "documents:write",
  "documents:delete",
  "billing:read",
  "billing:write",
  "billing:adjust",
  "reports:read",
  "team:read",
  "team:manage",
  "settings:read",
  "settings:manage",
];

export const ROLE_PERMISSIONS: Record<ClinicRole, ReadonlyArray<Permission>> = {
  OWNER: ALL_CLINIC_PERMISSIONS,
  ADMIN: [
    "dashboard:read",
    "patients:read",
    "patients:write",
    "patients:archive",
    "patients:export",
    "appointments:read",
    "appointments:write",
    "appointments:override",
    "treatment_plans:read",
    "documents:read",
    "documents:write",
    "billing:read",
    "billing:write",
    "billing:adjust",
    "reports:read",
    "team:read",
    "team:manage",
    "settings:read",
    "settings:manage",
  ],
  DENTIST: [
    "dashboard:read",
    "patients:read",
    "patients:write",
    "appointments:read",
    "appointments:write",
    "appointments:override",
    "medical_history:read",
    "medical_history:write",
    "odontogram:read",
    "odontogram:write",
    "clinical_notes:read",
    "clinical_notes:write",
    "clinical_notes:finalize",
    "treatment_plans:read",
    "treatment_plans:write",
    "documents:read",
    "documents:write",
    "billing:read",
    "reports:read",
    "team:read",
    "settings:read",
  ],
  ASSISTANT: [
    "dashboard:read",
    "patients:read",
    "patients:write",
    "appointments:read",
    "appointments:write",
    "medical_history:read",
    "odontogram:read",
    "clinical_notes:read",
    "clinical_notes:write",
    "treatment_plans:read",
    "documents:read",
    "documents:write",
    "settings:read",
  ],
  RECEPTIONIST: [
    "dashboard:read",
    "patients:read",
    "patients:write",
    "appointments:read",
    "appointments:write",
    "treatment_plans:read",
    "billing:read",
    "billing:write",
    "team:read",
    "settings:read",
  ],
  ACCOUNTANT: [
    "dashboard:read",
    "patients:read",
    "billing:read",
    "billing:write",
    "billing:adjust",
    "reports:read",
    "settings:read",
  ],
};

export function hasPermission(
  role: ClinicRole | null | undefined,
  permission: Permission,
  customPermissions: string[] = [],
): boolean {
  if (!role) return false;
  if (customPermissions.includes(permission)) return true;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getEffectivePermissions(
  role: ClinicRole | null | undefined,
  customPermissions: string[] = [],
): Permission[] {
  if (!role) return [];
  const base = ROLE_PERMISSIONS[role] ?? [];
  const combined = new Set<Permission>([...base]);
  for (const p of customPermissions) {
    if (ALL_CLINIC_PERMISSIONS.includes(p as Permission)) {
      combined.add(p as Permission);
    }
  }
  return Array.from(combined);
}
