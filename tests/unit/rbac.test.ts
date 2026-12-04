import { describe, it, expect } from "vitest";
import { hasPermission } from "@/lib/auth/rbac";

describe("RBAC permission matrix", () => {
  it("denies clinical records and medical history to receptionists", () => {
    expect(hasPermission("RECEPTIONIST", "patients:read")).toBe(true);
    expect(hasPermission("RECEPTIONIST", "appointments:write")).toBe(true);
    expect(hasPermission("RECEPTIONIST", "billing:write")).toBe(true);
    expect(hasPermission("RECEPTIONIST", "medical_history:read")).toBe(false);
    expect(hasPermission("RECEPTIONIST", "odontogram:read")).toBe(false);
    expect(hasPermission("RECEPTIONIST", "clinical_notes:read")).toBe(false);
    expect(hasPermission("RECEPTIONIST", "documents:read")).toBe(false);
  });

  it("denies clinical access to accountants while allowing billing/reports", () => {
    expect(hasPermission("ACCOUNTANT", "billing:read")).toBe(true);
    expect(hasPermission("ACCOUNTANT", "billing:adjust")).toBe(true);
    expect(hasPermission("ACCOUNTANT", "reports:read")).toBe(true);
    expect(hasPermission("ACCOUNTANT", "medical_history:read")).toBe(false);
    expect(hasPermission("ACCOUNTANT", "odontogram:write")).toBe(false);
    expect(hasPermission("ACCOUNTANT", "clinical_notes:read")).toBe(false);
  });

  it("prevents assistants from finalizing clinical notes or managing team", () => {
    expect(hasPermission("ASSISTANT", "clinical_notes:write")).toBe(true);
    expect(hasPermission("ASSISTANT", "clinical_notes:finalize")).toBe(false);
    expect(hasPermission("ASSISTANT", "team:manage")).toBe(false);
  });

  it("grants dentists full clinical permissions", () => {
    expect(hasPermission("DENTIST", "medical_history:write")).toBe(true);
    expect(hasPermission("DENTIST", "odontogram:write")).toBe(true);
    expect(hasPermission("DENTIST", "clinical_notes:finalize")).toBe(true);
    expect(hasPermission("DENTIST", "treatment_plans:write")).toBe(true);
  });
});
