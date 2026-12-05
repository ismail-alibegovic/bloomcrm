import type { OdontogramSnapshot } from "./snapshot";

export type OdontogramLocale = "bs" | "en";

export interface LocalizedOption<V extends string | number = string> {
  value: V;
  label: { bs: string; en: string };
}

export interface ToothFindingBadge {
  label: string;
  tone: "danger" | "warning" | "info" | "oak" | "primary" | "neutral";
}

export interface ToothFindingSummary {
  toothNo: number;
  toothName: string;
  badges: ToothFindingBadge[];
  hasPathology: boolean;
  hasRestorative: boolean;
}

export interface ChartOverviewSummary {
  presentCount: number;
  missingCount: number;
  pathologyCount: number;
  restorativeCount: number;
  teethWithFindings: ToothFindingSummary[];
}

export const FDI_CLINICAL_ORDER = [
  18, 17, 16, 15, 14, 13, 12, 11,
  21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38,
] as const;

const QUADRANT_NAMES: Record<number, { bs: string; en: string }> = {
  1: { bs: "Gornji desni", en: "Upper right" },
  2: { bs: "Gornji lijevi", en: "Upper left" },
  3: { bs: "Donji lijevi", en: "Lower left" },
  4: { bs: "Donji desni", en: "Lower right" },
};

const POSITION_NAMES: Record<number, { bs: string; en: string }> = {
  1: { bs: "centralni sjekutić", en: "central incisor" },
  2: { bs: "lateralni sjekutić", en: "lateral incisor" },
  3: { bs: "očnjak", en: "canine" },
  4: { bs: "prvi premolar", en: "first premolar" },
  5: { bs: "drugi premolar", en: "second premolar" },
  6: { bs: "prvi molar", en: "first molar" },
  7: { bs: "drugi molar", en: "second molar" },
  8: { bs: "umnjak", en: "wisdom tooth" },
};

export function getFdiToothName(toothNo: number, locale: OdontogramLocale): string {
  const quadrant = Math.floor(toothNo / 10);
  const position = toothNo % 10;
  const qName = QUADRANT_NAMES[quadrant]?.[locale];
  const pName = POSITION_NAMES[position]?.[locale];
  if (!qName || !pName) return `#${toothNo}`;
  return `${qName} ${pName}`;
}

export const TOOTH_PRESENCE_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "tooth-base", label: { bs: "Stalni", en: "Permanent" } },
  { value: "none", label: { bs: "Nedostaje", en: "Missing" } },
  { value: "implant", label: { bs: "Implantat", en: "Implant" } },
  { value: "milktooth", label: { bs: "Mliječni", en: "Primary" } },
  { value: "tooth-under-gum", label: { bs: "Neiznikao", en: "Unerupted" } },
];

export const SUBSTRATE_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "natural", label: { bs: "Prirodna kruna", en: "Natural crown" } },
  { value: "radix", label: { bs: "Zaostali korijen (radix)", en: "Retained root (radix)" } },
  { value: "broken", label: { bs: "Fraktura krune", en: "Fractured crown" } },
  { value: "crownprep", label: { bs: "Brušen za krunicu", en: "Crown preparation" } },
];

export const CARIES_DEPTH_OPTIONS: ReadonlyArray<LocalizedOption<number>> = [
  { value: 2, label: { bs: "Površinski (caklina)", en: "Superficial (enamel)" } },
  { value: 4, label: { bs: "Srednji (dentin)", en: "Moderate (dentin)" } },
  { value: 6, label: { bs: "Duboki (blizu pulpe)", en: "Deep (near pulp)" } },
];

export const FILLING_MATERIAL_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "none", label: { bs: "Bez ispune", en: "No filling" } },
  { value: "composite", label: { bs: "Kompozit", en: "Composite" } },
  { value: "amalgam", label: { bs: "Amalgam", en: "Amalgam" } },
  { value: "gic", label: { bs: "Glas-jonomer (GIC)", en: "Glass ionomer (GIC)" } },
  { value: "temporary", label: { bs: "Privremena ispuna", en: "Temporary filling" } },
];

export const RESTORATION_TYPE_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "none", label: { bs: "Bez protetike", en: "No prosthetics" } },
  { value: "crown", label: { bs: "Krunica", en: "Crown" } },
  { value: "bridge", label: { bs: "Most", en: "Bridge" } },
  { value: "veneer", label: { bs: "Ljuskica (Veneer)", en: "Veneer" } },
  { value: "inlay", label: { bs: "Inlay", en: "Inlay" } },
  { value: "onlay", label: { bs: "Onlay", en: "Onlay" } },
  { value: "prosthesis|removable-partial", label: { bs: "Djelimična proteza", en: "Partial denture" } },
  { value: "prosthesis|removable-full", label: { bs: "Totalna proteza", en: "Full denture" } },
];

export const RESTORATION_MATERIAL_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "zircon", label: { bs: "Cirkon-keramika", en: "Zirconia" } },
  { value: "emax", label: { bs: "E.max keramika", en: "E.max ceramic" } },
  { value: "metal-ceramic", label: { bs: "Metal-keramika", en: "Metal-ceramic" } },
  { value: "temporary", label: { bs: "Privremena", en: "Temporary" } },
  { value: "metal", label: { bs: "Metal", en: "Metal" } },
  { value: "gold", label: { bs: "Zlato", en: "Gold" } },
  { value: "gradia", label: { bs: "Kompozitna (Gradia)", en: "Composite (Gradia)" } },
  { value: "telescope", label: { bs: "Teleskop", en: "Telescopic" } },
];

export const PULP_VITAL_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "normal", label: { bs: "Vitalna / normalna pulpa", en: "Normal / vital pulp" } },
  { value: "reversible-pulpitis", label: { bs: "Reverzibilni pulpitis", en: "Reversible pulpitis" } },
  { value: "irreversible-pulpitis", label: { bs: "Ireverzibilni pulpitis", en: "Irreversible pulpitis" } },
  { value: "necrosis", label: { bs: "Nekroza pulpe", en: "Pulp necrosis" } },
];

export const ENDO_TREATMENT_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "endo-medical-filling", label: { bs: "Medikamentozni uložak", en: "Medicament dressing" } },
  { value: "endo-filling", label: { bs: "Endodontski napunjen kanal", en: "Root canal filling" } },
  { value: "endo-filling-incomplete", label: { bs: "Nepotpun kanalni ispun", en: "Incomplete root filling" } },
  { value: "endo-glass-pin", label: { bs: "Fiberglass kočić + punjenje", en: "Fiber post + root filling" } },
  { value: "endo-metal-pin", label: { bs: "Liveni / metalni kočić", en: "Cast / metal post" } },
];

export const APICAL_DX_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "normal", label: { bs: "Bez periapikalnog nalaza", en: "No apical pathology" } },
  {
    value: "symptomatic-apical-periodontitis",
    label: { bs: "Simptomatski apikalni parodontitis", en: "Symptomatic apical periodontitis" },
  },
  {
    value: "asymptomatic-apical-periodontitis",
    label: { bs: "Asimptomatski apikalni parodontitis", en: "Asymptomatic apical periodontitis" },
  },
  { value: "acute-apical-abscess", label: { bs: "Akutni apikalni apsces", en: "Acute apical abscess" } },
  { value: "chronic-apical-abscess", label: { bs: "Hronični apikalni apsces", en: "Chronic apical abscess" } },
  { value: "condensing-osteitis", label: { bs: "Kondenzirajući osteitis", en: "Condensing osteitis" } },
];

export const MOBILITY_OPTIONS: ReadonlyArray<LocalizedOption<string>> = [
  { value: "none", label: { bs: "Bez", en: "None" } },
  { value: "m1", label: { bs: "I stepen", en: "Grade I" } },
  { value: "m2", label: { bs: "II stepen", en: "Grade II" } },
  { value: "m3", label: { bs: "III stepen", en: "Grade III" } },
];

export type OdontogramSurfaceKey = "buccal" | "mesial" | "occlusal" | "distal" | "lingual";

const ANTERIOR_TEETH = new Set([13, 12, 11, 21, 22, 23, 33, 32, 31, 41, 42, 43]);

export function getSurfaceLabel(
  surface: OdontogramSurfaceKey,
  toothNo: number | null,
  locale: OdontogramLocale,
): { short: string; full: string } {
  const isAnterior = toothNo !== null && ANTERIOR_TEETH.has(toothNo);
  const isUpper = toothNo !== null && Math.floor(toothNo / 10) <= 2;

  switch (surface) {
    case "buccal":
      if (isAnterior) {
        return locale === "bs"
          ? { short: "L", full: "Labijalno" }
          : { short: "B", full: "Labial" };
      }
      return locale === "bs"
        ? { short: "V", full: "Vestibularno" }
        : { short: "B", full: "Buccal" };
    case "mesial":
      return { short: "M", full: locale === "bs" ? "Mezijalno" : "Mesial" };
    case "occlusal":
      if (isAnterior) {
        return { short: "I", full: locale === "bs" ? "Incizalno" : "Incisal" };
      }
      return { short: "O", full: locale === "bs" ? "Okluzalno" : "Occlusal" };
    case "distal":
      return { short: "D", full: locale === "bs" ? "Distalno" : "Distal" };
    case "lingual":
      if (isUpper) {
        return { short: "P", full: locale === "bs" ? "Palatinalno" : "Palatal" };
      }
      return { short: "L", full: locale === "bs" ? "Lingvalno" : "Lingual" };
  }
}

function findLabel<T extends string | number>(
  options: ReadonlyArray<LocalizedOption<T>>,
  value: T,
  locale: OdontogramLocale,
): string | null {
  return options.find((opt) => opt.value === value)?.label[locale] ?? null;
}

export function summarizeToothFindings(
  toothNo: number,
  state: Record<string, unknown>,
  locale: OdontogramLocale,
): ToothFindingBadge[] {
  const badges: ToothFindingBadge[] = [];
  const presence = typeof state.toothSelection === "string" ? state.toothSelection : "tooth-base";

  if (presence === "none") {
    badges.push({ label: locale === "bs" ? "Nedostaje" : "Missing", tone: "neutral" });
  } else if (presence === "implant") {
    badges.push({ label: locale === "bs" ? "Implantat" : "Implant", tone: "oak" });
  } else if (presence === "milktooth") {
    badges.push({ label: locale === "bs" ? "Mliječni zub" : "Primary tooth", tone: "info" });
  } else if (presence === "tooth-under-gum") {
    badges.push({ label: locale === "bs" ? "Neiznikao" : "Unerupted", tone: "info" });
  }

  const substrate = typeof state.toothSubstrate === "string" ? state.toothSubstrate : "natural";
  if (substrate !== "natural") {
    const subLabel = findLabel(SUBSTRATE_OPTIONS, substrate, locale);
    if (subLabel) {
      badges.push({
        label: subLabel,
        tone: substrate === "crownprep" ? "oak" : "warning",
      });
    }
  }

  const cariesRaw = Array.isArray(state.caries) ? state.caries : [];
  const cariesSurfaces = cariesRaw
    .filter((entry): entry is string => typeof entry === "string" && entry.startsWith("caries-") && entry !== "caries-subcrown")
    .map((entry) => getSurfaceLabel(entry.replace("caries-", "") as OdontogramSurfaceKey, toothNo, locale).short);

  if (cariesSurfaces.length > 0) {
    badges.push({
      label: `${locale === "bs" ? "Karijes" : "Caries"} (${cariesSurfaces.join(", ")})`,
      tone: "danger",
    });
  }
  if (cariesRaw.includes("caries-subcrown")) {
    badges.push({
      label: locale === "bs" ? "Sekundarni karijes" : "Subcrown caries",
      tone: "danger",
    });
  }

  const fillingMap =
    state.fillingSurfaceMaterials && typeof state.fillingSurfaceMaterials === "object"
      ? (state.fillingSurfaceMaterials as Record<string, unknown>)
      : null;
  if (fillingMap && Object.keys(fillingMap).length > 0) {
    const surfaces = Object.keys(fillingMap).map(
      (surf) => getSurfaceLabel(surf as OdontogramSurfaceKey, toothNo, locale).short,
    );
    const firstMaterial = String(Object.values(fillingMap)[0] ?? "composite");
    const matLabel = findLabel(FILLING_MATERIAL_OPTIONS, firstMaterial, locale);
    badges.push({
      label: `${locale === "bs" ? "Ispuna" : "Filling"}${matLabel ? ` · ${matLabel}` : ""} (${surfaces.join(", ")})`,
      tone: "info",
    });
  }

  if (state.fissureSealing === true) {
    badges.push({
      label: locale === "bs" ? "Zalijevanje fisura" : "Fissure sealing",
      tone: "primary",
    });
  }

  const prosthesis = typeof state.prosthesis === "string" ? state.prosthesis : "none";
  const restType = typeof state.restorationType === "string" ? state.restorationType : "none";
  const restMat = typeof state.restorationMaterial === "string" ? state.restorationMaterial : "none";
  if (prosthesis !== "none" && prosthesis !== "") {
    const prostLabel = findLabel(RESTORATION_TYPE_OPTIONS, `prosthesis|${prosthesis}`, locale);
    if (prostLabel) badges.push({ label: prostLabel, tone: "oak" });
  } else if (restType !== "none" && restType !== "") {
    const typeLabel = findLabel(RESTORATION_TYPE_OPTIONS, restType, locale) ?? restType;
    const matLabel = findLabel(RESTORATION_MATERIAL_OPTIONS, restMat, locale);
    badges.push({
      label: matLabel ? `${typeLabel} · ${matLabel}` : typeLabel,
      tone: "oak",
    });
  }

  if (state.crownLeakage === true) {
    badges.push({
      label: locale === "bs" ? "Rubna propusnost" : "Marginal leakage",
      tone: "warning",
    });
  }

  const endo = typeof state.endo === "string" ? state.endo : "none";
  const pulpDx = typeof state.pulpDx === "string" ? state.pulpDx : "normal";
  if (endo !== "none" && endo !== "") {
    const endoLabel = findLabel(ENDO_TREATMENT_OPTIONS, endo, locale);
    if (endoLabel) {
      badges.push({
        label: endoLabel,
        tone: endo === "endo-filling-incomplete" ? "warning" : "primary",
      });
    }
  } else if (pulpDx !== "normal" && pulpDx !== "") {
    const pulpLabel = findLabel(PULP_VITAL_OPTIONS, pulpDx, locale);
    if (pulpLabel) badges.push({ label: pulpLabel, tone: "danger" });
  }

  const apicalDx = typeof state.apicalDx === "string" ? state.apicalDx : "normal";
  if (apicalDx !== "normal" && apicalDx !== "") {
    const apicalLabel = findLabel(APICAL_DX_OPTIONS, apicalDx, locale);
    if (apicalLabel) badges.push({ label: apicalLabel, tone: "danger" });
  }

  if (state.endoResection === true) {
    badges.push({
      label: locale === "bs" ? "Apikotomija" : "Apicoectomy",
      tone: "primary",
    });
  }

  const mobility = typeof state.mobility === "string" ? state.mobility : "none";
  if (mobility !== "none" && mobility !== "") {
    const mobLabel = findLabel(MOBILITY_OPTIONS, mobility, locale);
    if (mobLabel) {
      badges.push({
        label: `${locale === "bs" ? "Klimavost" : "Mobility"}: ${mobLabel}`,
        tone: "warning",
      });
    }
  }

  const mods = Array.isArray(state.mods) ? state.mods : [];
  if (mods.includes("parodontal")) {
    badges.push({
      label: locale === "bs" ? "Parodontalna upala" : "Periodontal inflammation",
      tone: "warning",
    });
  }
  if (mods.includes("inflammation")) {
    badges.push({
      label: locale === "bs" ? "Periapikalna upala" : "Periapical inflammation",
      tone: "danger",
    });
  }
  if (state.calculus === true) {
    badges.push({
      label: locale === "bs" ? "Kamenac" : "Calculus",
      tone: "warning",
    });
  }
  if (state.extractionPlan === true) {
    badges.push({
      label: locale === "bs" ? "Planirana ekstrakcija" : "Planned extraction",
      tone: "danger",
    });
  }
  if (state.crownNeeded === true) {
    badges.push({
      label: locale === "bs" ? "Potrebna krunica" : "Crown needed",
      tone: "oak",
    });
  }
  if (state.crownReplace === true) {
    badges.push({
      label: locale === "bs" ? "Zamjena krunice" : "Crown replacement",
      tone: "warning",
    });
  }
  if (state.bridgePillar === true) {
    badges.push({
      label: locale === "bs" ? "Nosač mosta" : "Bridge abutment",
      tone: "info",
    });
  }

  return badges;
}

export function summarizeChartOverview(
  snapshot: OdontogramSnapshot,
  locale: OdontogramLocale,
): ChartOverviewSummary {
  let missingCount = 0;
  let pathologyCount = 0;
  let restorativeCount = 0;
  const teethWithFindings: ToothFindingSummary[] = [];

  for (const toothNo of FDI_CLINICAL_ORDER) {
    const state = snapshot.teeth[String(toothNo)];
    if (!state || typeof state !== "object") continue;

    if (state.toothSelection === "none") {
      missingCount += 1;
    }

    const badges = summarizeToothFindings(toothNo, state, locale);
    if (badges.length === 0) continue;

    const cariesArr = Array.isArray(state.caries) ? state.caries : [];
    const modsArr = Array.isArray(state.mods) ? state.mods : [];
    const hasPathology =
      cariesArr.length > 0 ||
      (typeof state.pulpDx === "string" && state.pulpDx !== "normal") ||
      (typeof state.apicalDx === "string" && state.apicalDx !== "normal") ||
      modsArr.length > 0 ||
      state.calculus === true ||
      state.crownLeakage === true ||
      state.extractionPlan === true ||
      state.toothSubstrate === "broken" ||
      state.toothSubstrate === "radix";

    const fillingMap =
      state.fillingSurfaceMaterials && typeof state.fillingSurfaceMaterials === "object"
        ? (state.fillingSurfaceMaterials as Record<string, unknown>)
        : null;
    const hasRestorative =
      (fillingMap !== null && Object.keys(fillingMap).length > 0) ||
      (typeof state.restorationType === "string" && state.restorationType !== "none") ||
      (typeof state.prosthesis === "string" && state.prosthesis !== "none") ||
      state.toothSelection === "implant";

    if (hasPathology) pathologyCount += 1;
    if (hasRestorative) restorativeCount += 1;

    teethWithFindings.push({
      toothNo,
      toothName: getFdiToothName(toothNo, locale),
      badges,
      hasPathology,
      hasRestorative,
    });
  }

  return {
    presentCount: Math.max(0, 32 - missingCount),
    missingCount,
    pathologyCount,
    restorativeCount,
    teethWithFindings,
  };
}
