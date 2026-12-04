import { describe, it, expect } from "vitest";
import {
  isValidOdontogramSnapshot,
  normalizeOdontogramSnapshot,
  summarizeOdontogramSnapshot,
} from "@/lib/odontogram/snapshot";

describe("odontogram snapshot validation & summary", () => {
  it("validates and normalizes valid snapshots", () => {
    expect(isValidOdontogramSnapshot(null)).toBe(false);
    expect(isValidOdontogramSnapshot({ teeth: [] })).toBe(false);
    expect(isValidOdontogramSnapshot({ teeth: { "16": { caries: ["caries-occlusal"] } } })).toBe(true);

    const normalized = normalizeOdontogramSnapshot({
      teeth: {
        "16": { toothSelection: "tooth-base", caries: ["caries-occlusal"] },
        "36": { toothSelection: "implant" },
        "48": { toothSelection: "none" },
      },
    });
    expect(normalized.version).toBe("2.20");
    const summary = summarizeOdontogramSnapshot(normalized);
    expect(summary.chartedTeethCount).toBe(3);
    expect(summary.cariesTeeth).toEqual(["16"]);
    expect(summary.implantTeeth).toEqual(["36"]);
    expect(summary.missingTeeth).toEqual(["48"]);
  });
});
