import { describe, expect, it } from "vitest";
import { getFdiToothName, summarizeChartOverview } from "@/lib/odontogram/labels";
import { normalizeOdontogramSnapshot } from "@/lib/odontogram/snapshot";

describe("odontogram labels and structured clinical summary", () => {
  it("resolves anatomical FDI tooth names in BS and EN", () => {
    expect(getFdiToothName(22, "bs")).toBe("Gornji lijevi lateralni sjekutić");
    expect(getFdiToothName(22, "en")).toBe("Upper left lateral incisor");
    expect(getFdiToothName(46, "bs")).toBe("Donji desni prvi molar");
  });

  it("summarizes only teeth with findings in pure Bosnian without English leakage", () => {
    const snapshot = normalizeOdontogramSnapshot({
      version: "2.22",
      teeth: {
        "18": { toothSelection: "tooth-base", pulpDx: "normal", apicalDx: "normal", caries: [] },
        "22": {
          toothSelection: "tooth-base",
          restorationType: "crown",
          restorationMaterial: "emax",
          caries: ["caries-subcrown"],
        },
        "16": {
          toothSelection: "tooth-base",
          caries: ["caries-occlusal"],
          fillingSurfaceMaterials: { mesial: "composite" },
        },
        "46": {
          toothSelection: "none",
        },
      },
    });

    const summary = summarizeChartOverview(snapshot, "bs");
    expect(summary.presentCount).toBe(31);
    expect(summary.missingCount).toBe(1);
    expect(summary.pathologyCount).toBe(2);
    expect(summary.restorativeCount).toBe(2);
    expect(summary.teethWithFindings.map((t) => t.toothNo)).toEqual([16, 22, 46]);

    const renderedLabels = summary.teethWithFindings
      .flatMap((t) => [t.toothName, ...t.badges.map((b) => b.label)])
      .join(" | ");
    expect(renderedLabels).toContain("E.max keramika");
    expect(renderedLabels).toContain("Sekundarni karijes");
    expect(renderedLabels).not.toMatch(
      /Planirano changes|Root canal|Periodontal|Mobility|subcrown|Presence|\btooth\b/i,
    );
  });
});
