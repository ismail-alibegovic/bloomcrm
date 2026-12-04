export interface OdontogramSnapshot {
  version: string;
  globals?: Record<string, unknown>;
  teeth: Record<string, Record<string, unknown>>;
  plan?: {
    teeth?: Record<string, Record<string, unknown>>;
    globals?: Record<string, unknown>;
  };
}

export function createEmptyOdontogramSnapshot(): OdontogramSnapshot {
  return {
    version: "2.20",
    globals: {},
    teeth: {},
  };
}

export function isValidOdontogramSnapshot(value: unknown): value is OdontogramSnapshot {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (typeof obj.teeth !== "object" || obj.teeth === null || Array.isArray(obj.teeth)) {
    return false;
  }
  return true;
}

export function normalizeOdontogramSnapshot(value: unknown): OdontogramSnapshot {
  if (!isValidOdontogramSnapshot(value)) {
    return createEmptyOdontogramSnapshot();
  }
  const obj = value as unknown as Record<string, unknown>;
  return {
    version: typeof obj.version === "string" ? obj.version : "2.20",
    globals:
      obj.globals && typeof obj.globals === "object" && !Array.isArray(obj.globals)
        ? (obj.globals as Record<string, unknown>)
        : {},
    teeth: obj.teeth as Record<string, Record<string, unknown>>,
    ...(obj.plan && typeof obj.plan === "object"
      ? { plan: obj.plan as OdontogramSnapshot["plan"] }
      : {}),
  };
}

export function summarizeOdontogramSnapshot(snapshot: OdontogramSnapshot): {
  chartedTeethCount: number;
  missingTeeth: string[];
  implantTeeth: string[];
  cariesTeeth: string[];
  restorationTeeth: string[];
} {
  const missingTeeth: string[] = [];
  const implantTeeth: string[] = [];
  const cariesTeeth: string[] = [];
  const restorationTeeth: string[] = [];

  for (const [tooth, state] of Object.entries(snapshot.teeth)) {
    if (!state || typeof state !== "object") continue;
    if (state.toothSelection === "none") missingTeeth.push(tooth);
    if (state.toothSelection === "implant") implantTeeth.push(tooth);
    if (Array.isArray(state.caries) && state.caries.length > 0) cariesTeeth.push(tooth);
    if (
      (typeof state.restorationType === "string" && state.restorationType !== "none") ||
      (state.fillingSurfaceMaterials &&
        typeof state.fillingSurfaceMaterials === "object" &&
        Object.keys(state.fillingSurfaceMaterials as Record<string, unknown>).length > 0)
    ) {
      restorationTeeth.push(tooth);
    }
  }

  return {
    chartedTeethCount: Object.keys(snapshot.teeth).length,
    missingTeeth,
    implantTeeth,
    cariesTeeth,
    restorationTeeth,
  };
}
