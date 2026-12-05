"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "react-advanced-odontogram/style.css";
import {
  OdontogramProvider,
  OdontogramChartSurface,
  disablePersistence,
  clearPersistedState,
  resetMouth,
  resetTooth,
  importStatus,
  getStatusChart,
  getSelectedTeeth,
  clearSelection,
  onStateChange,
  setChartMode,
  setOcclusalVisible,
  setWisdomVisible,
  setHealthyPulpVisible,
  getActiveToothDetails,
  getActiveCaries,
  getActiveFillings,
  getActiveRootPerio,
  setToothSelectionForSelection,
  setSubstrateForSelection,
  setExtractionPlanForSelection,
  setExtractionWoundForSelection,
  setMissingClosedForSelection,
  setCrownNeededForSelection,
  setCrownReplaceForSelection,
  setCrownLeakageForSelection,
  setBridgePillarForSelection,
  setCariesSurfaceForSelection,
  setCariesActiveDepthForSelection,
  setFillingMaterialForSelection,
  setFillingSurfaceForSelection,
  setFissureSealingForSelection,
  setRestorationForSelection,
  setPulpEndoForSelection,
  setApicalDxForSelection,
  setMobilityForSelection,
  setModForSelection,
  setCalculusForSelection,
  setEndoResectionForSelection,
  setParapulpalPinForSelection,
  type OdontogramThemeConfig,
} from "react-advanced-odontogram";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  History,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatClinicDate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import {
  APICAL_DX_OPTIONS,
  CARIES_DEPTH_OPTIONS,
  ENDO_TREATMENT_OPTIONS,
  FILLING_MATERIAL_OPTIONS,
  MOBILITY_OPTIONS,
  PULP_VITAL_OPTIONS,
  RESTORATION_MATERIAL_OPTIONS,
  RESTORATION_TYPE_OPTIONS,
  SUBSTRATE_OPTIONS,
  TOOTH_PRESENCE_OPTIONS,
  getFdiToothName,
  getSurfaceLabel,
  summarizeChartOverview,
  type OdontogramLocale,
  type OdontogramSurfaceKey,
} from "@/lib/odontogram/labels";
import {
  createEmptyOdontogramSnapshot,
  normalizeOdontogramSnapshot,
  type OdontogramSnapshot,
} from "@/lib/odontogram/snapshot";

export interface RevisionSummary {
  id: string;
  revisionNumber: number;
  numberingSystem: string;
  clinicalContext: string | null;
  author: { id: string; fullName: string };
  createdAt: string;
}

type InspectorTab = "status" | "caries_fillings" | "prosthetics" | "endo_perio";

const DENTORA_ODONTOGRAM_THEME: OdontogramThemeConfig = {
  colors: {
    background: "#F5F4EF",
    panel: "#FFFFFF",
    card: "#FFFFFF",
    text: "#252A22",
    muted: "#697064",
    line: "#DFE3D8",
    accent: "#65744D",
    accent2: "#3E6B48",
  },
};

const SURFACE_VALUES: Array<{ key: OdontogramSurfaceKey; gridClass: string }> = [
  { key: "buccal", gridClass: "col-start-2 row-start-1" },
  { key: "mesial", gridClass: "col-start-1 row-start-2" },
  { key: "occlusal", gridClass: "col-start-2 row-start-2" },
  { key: "distal", gridClass: "col-start-3 row-start-2" },
  { key: "lingual", gridClass: "col-start-2 row-start-3" },
];

function stripPlanFromSnapshot(snapshot: OdontogramSnapshot): OdontogramSnapshot {
  return {
    version: snapshot.version || "2.22",
    globals: snapshot.globals ?? {},
    teeth: snapshot.teeth ?? {},
  };
}

function SurfaceCrossSelector({
  toothNo,
  locale,
  activeSurfaces,
  disabled,
  tone,
  onToggle,
}: {
  toothNo: number | null;
  locale: OdontogramLocale;
  activeSurfaces: Set<OdontogramSurfaceKey>;
  disabled: boolean;
  tone: "danger" | "info";
  onToggle: (surface: OdontogramSurfaceKey, nextChecked: boolean) => void;
}) {
  return (
    <div className="inline-grid grid-cols-3 grid-rows-3 gap-1.5">
      {SURFACE_VALUES.map(({ key, gridClass }) => {
        const checked = activeSurfaces.has(key);
        const { short, full } = getSurfaceLabel(key, toothNo, locale);
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            title={full}
            aria-label={full}
            aria-pressed={checked}
            onClick={() => onToggle(key, !checked)}
            className={cn(
              gridClass,
              "flex h-10 w-10 items-center justify-center rounded-control border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-45",
              checked && tone === "danger" && "border-danger bg-danger text-white",
              checked && tone === "info" && "border-info bg-info text-white",
              !checked && "border-border bg-surface text-text-primary hover:bg-surface-elevated",
            )}
          >
            {short}
          </button>
        );
      })}
    </div>
  );
}

function ToggleChip({
  checked,
  disabled,
  label,
  tone = "primary",
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  tone?: "primary" | "danger" | "warning" | "oak";
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-[40px] w-full items-center justify-between gap-2 rounded-control border px-3 py-2 text-left text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        checked && tone === "primary" && "border-primary bg-olive-soft text-text-primary",
        checked && tone === "danger" && "border-danger/50 bg-danger-subtle text-danger",
        checked && tone === "warning" && "border-warning/50 bg-warning-subtle text-warning",
        checked && tone === "oak" && "border-oak bg-oak-subtle text-text-primary",
        !checked && "border-border bg-surface text-text-secondary hover:bg-surface-elevated",
      )}
    >
      <span className="leading-snug">{label}</span>
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
          checked ? "border-current bg-current/15" : "border-border bg-surface",
        )}
      >
        {checked && <Check className="h-3 w-3" />}
      </span>
    </button>
  );
}

export function DentoraOdontogramAdapter({
  clinicId,
  patientId,
  initialSnapshot,
  revisions,
  canEdit,
  onSaveRevision,
  onAddPlannedProcedure,
}: {
  clinicId: string;
  patientId: string;
  initialSnapshot: OdontogramSnapshot;
  revisions: RevisionSummary[];
  canEdit: boolean;
  onSaveRevision: (payload: {
    snapshot: OdontogramSnapshot;
    clinicalContext: string;
  }) => Promise<void>;
  onAddPlannedProcedure?: (toothFdi: string | null) => void;
}) {
  const { locale, t } = useI18n();
  const odonLocale: OdontogramLocale = locale === "en" ? "en" : "bs";

  const [selectedRevisionId, setSelectedRevisionId] = useState<string>("current");
  const [activeSnapshot, setActiveSnapshot] = useState<OdontogramSnapshot>(() =>
    stripPlanFromSnapshot(normalizeOdontogramSnapshot(initialSnapshot)),
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clinicalContext, setClinicalContext] = useState("");
  const [selectedTeeth, setSelectedTeeth] = useState<number[]>([]);
  const [mountNonce, setMountNonce] = useState(0);
  const [engineVersion, setEngineVersion] = useState(0);
  const [zoom, setZoom] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<InspectorTab>("status");

  // View toggles synced cleanly with engine
  const [showOcclusal, setShowOcclusal] = useState(true);
  const [showWisdom, setShowWisdom] = useState(true);
  const [showHealthyPulp, setShowHealthyPulp] = useState(true);

  const isHydratingRef = useRef(true);
  const hostRef = useRef<HTMLDivElement>(null);

  const isHistoricalView = selectedRevisionId !== "current";
  const effectiveReadOnly = !canEdit || isHistoricalView;

  // Keep snapshot synchronized when switching patients or saving a new revision
  useEffect(() => {
    setSelectedRevisionId("current");
    setActiveSnapshot(stripPlanFromSnapshot(normalizeOdontogramSnapshot(initialSnapshot)));
    setDirty(false);
    setMountNonce((n) => n + 1);
  }, [clinicId, patientId, initialSnapshot]);

  // Strict state isolation: never allow library localStorage persistence,
  // hydrate clean status chart, and sync engine state via onStateChange.
  useEffect(() => {
    disablePersistence();
    clearPersistedState();
    isHydratingRef.current = true;

    const timer = setTimeout(() => {
      try {
        resetMouth();
        clearSelection();
        setChartMode("status");
        importStatus(stripPlanFromSnapshot(activeSnapshot));
        setChartMode("status");
        setSelectedTeeth([]);
        setEngineVersion((v) => v + 1);
      } finally {
        isHydratingRef.current = false;
      }
    }, 80);

    const unsubscribe = onStateChange(() => {
      setSelectedTeeth(getSelectedTeeth());
      setEngineVersion((v) => v + 1);
      if (!isHydratingRef.current && !effectiveReadOnly) {
        setDirty(true);
      }
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
      try {
        clearSelection();
        resetMouth();
      } catch {
        // Ignore teardown if engine DOM already unmounted
      }
    };
  }, [clinicId, patientId, selectedRevisionId, mountNonce, activeSnapshot, effectiveReadOnly]);

  const handleSelectRevision = async (revId: string) => {
    if (dirty && !window.confirm(t.odontogram.unsavedChanges)) {
      return;
    }
    if (revId === "current") {
      setSelectedRevisionId("current");
      setActiveSnapshot(stripPlanFromSnapshot(normalizeOdontogramSnapshot(initialSnapshot)));
      setDirty(false);
      return;
    }

    const res = await fetch(`/api/patients/${patientId}/odontogram/revisions/${revId}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedRevisionId(revId);
      setActiveSnapshot(
        stripPlanFromSnapshot(normalizeOdontogramSnapshot(data.revision?.snapshot ?? createEmptyOdontogramSnapshot())),
      );
      setDirty(false);
    }
  };

  const handleDiscardUnsaved = () => {
    setDirty(false);
    setMountNonce((n) => n + 1);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const captured = stripPlanFromSnapshot(normalizeOdontogramSnapshot(getStatusChart()));
      await onSaveRevision({
        snapshot: captured,
        clinicalContext: clinicalContext.trim(),
      });
      setDirty(false);
      setClinicalContext("");
    } finally {
      setSaving(false);
    }
  };

  const selectToothInGrid = useCallback((toothNo: number) => {
    const tile = hostRef.current?.querySelector<HTMLElement>(
      `#toothGrid .tooth-tile.side-view[data-tooth="${toothNo}"]`,
    );
    if (tile) {
      tile.click();
      tile.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, []);

  const chartKey = useMemo(
    () => `${clinicId}:${patientId}:${selectedRevisionId}:${mountNonce}`,
    [clinicId, patientId, selectedRevisionId, mountNonce],
  );

  // Live view-models read directly from RAO engine on every state/selection change
  const { details, caries, fillings, rootPerio, liveOverview } = useMemo(() => {
    // engineVersion ties memo cleanly to live RAO updates
    void engineVersion;
    const rawChart = normalizeOdontogramSnapshot(getStatusChart());
    return {
      details: getActiveToothDetails(),
      caries: getActiveCaries(),
      fillings: getActiveFillings(),
      rootPerio: getActiveRootPerio(),
      liveOverview: summarizeChartOverview(rawChart, odonLocale),
    };
  }, [engineVersion, odonLocale]);

  const activeToothNo = selectedTeeth.length > 0 ? selectedTeeth[0] : null;
  const activeToothLabel = activeToothNo !== null ? String(activeToothNo) : null;

  const isMissingOrImplant =
    details.toothSelectValue === "none" ||
    details.toothSelectValue === "implant" ||
    details.toothSelectValue === "tooth-under-gum";

  // Caries active surfaces Set
  const activeCariesSet = useMemo(() => {
    const s = new Set<OdontogramSurfaceKey>();
    for (const item of caries.surfaces) {
      if (item.checked) s.add(item.surface as OdontogramSurfaceKey);
    }
    return s;
  }, [caries.surfaces]);

  // Filling active surfaces Set
  const activeFillingSet = useMemo(() => {
    const s = new Set<OdontogramSurfaceKey>();
    for (const item of fillings.surfaces) {
      if (item.checked) s.add(item.surface as OdontogramSurfaceKey);
    }
    return s;
  }, [fillings.surfaces]);

  // Parse current restoration `type|material` or `prosthesis|...`
  const currentRestType = useMemo(() => {
    const val = details.restorationValue || "none|none";
    if (val.startsWith("none")) return "none";
    if (val.startsWith("prosthesis|")) return val;
    return val.split("|")[0] || "none";
  }, [details.restorationValue]);

  const currentRestMaterial = useMemo(() => {
    const val = details.restorationValue || "none|none";
    if (val.startsWith("none") || val.startsWith("prosthesis|")) return "zircon";
    return val.split("|")[1] || "zircon";
  }, [details.restorationValue]);

  const availableRestorationTypes = useMemo(() => {
    const engineOpts = details.restorationOptions.map((o) => o.value);
    return RESTORATION_TYPE_OPTIONS.filter((opt) => {
      if (opt.value === "none") return true;
      if (opt.value.startsWith("prosthesis|")) {
        return engineOpts.includes(opt.value);
      }
      return engineOpts.some((v) => v.startsWith(`${opt.value}|`));
    });
  }, [details.restorationOptions]);

  const availableRestorationMaterials = useMemo(() => {
    if (currentRestType === "none" || currentRestType.startsWith("prosthesis|")) {
      return RESTORATION_MATERIAL_OPTIONS;
    }
    const prefix = `${currentRestType}|`;
    const allowedMats = new Set(
      details.restorationOptions
        .filter((o) => o.value.startsWith(prefix))
        .map((o) => o.value.slice(prefix.length)),
    );
    return RESTORATION_MATERIAL_OPTIONS.filter((m) => allowedMats.has(m.value));
  }, [currentRestType, details.restorationOptions]);

  const handleToggleOcclusal = () => {
    const next = !showOcclusal;
    setShowOcclusal(next);
    setOcclusalVisible(next);
  };

  const handleToggleWisdom = () => {
    const next = !showWisdom;
    setShowWisdom(next);
    setWisdomVisible(next);
  };

  const handleToggleHealthyPulp = () => {
    const next = !showHealthyPulp;
    setShowHealthyPulp(next);
    setHealthyPulpVisible(next);
  };

  const handleFillingSurfaceToggle = (surface: OdontogramSurfaceKey, nextChecked: boolean) => {
    if (nextChecked && fillings.fillingMaterial === "none") {
      setFillingMaterialForSelection("composite");
    }
    setFillingSurfaceForSelection(surface, nextChecked);
  };

  const handleRestorationTypeChange = (nextType: string) => {
    if (nextType === "none") {
      setRestorationForSelection("none|none");
      return;
    }
    if (nextType.startsWith("prosthesis|")) {
      setRestorationForSelection(nextType);
      return;
    }
    const candidate = `${nextType}|${currentRestMaterial}`;
    const validExact = details.restorationOptions.some((o) => o.value === candidate);
    if (validExact) {
      setRestorationForSelection(candidate);
      return;
    }
    const firstValid = details.restorationOptions.find((o) => o.value.startsWith(`${nextType}|`));
    if (firstValid) {
      setRestorationForSelection(firstValid.value);
    }
  };

  const handleRestorationMaterialChange = (nextMat: string) => {
    if (currentRestType === "none" || currentRestType.startsWith("prosthesis|")) return;
    setRestorationForSelection(`${currentRestType}|${nextMat}`);
  };

  const hasSelectedRestoration =
    currentRestType !== "none" && !currentRestType.startsWith("prosthesis|");

  return (
    <div className="space-y-4">
      {/* Top Revision & Action Toolbar */}
      <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-text-secondary">
            <History className="h-4 w-4 text-primary" />
            <span>{t.odontogram.revisionHistory}:</span>
          </div>
          <select
            aria-label={t.odontogram.revisionHistory}
            value={selectedRevisionId}
            onChange={(e) => void handleSelectRevision(e.target.value)}
            className="min-h-[44px] sm:min-h-0 h-11 sm:h-8 rounded-control border border-border bg-surface px-2.5 text-base sm:text-xs text-text-primary focus:border-primary focus:outline-none"
          >
            <option value="current">
              {t.odontogram.currentChart} ({revisions.length > 0 ? `v${revisions[0].revisionNumber}` : "v0"})
            </option>
            {revisions.map((rev) => (
              <option key={rev.id} value={rev.id}>
                v{rev.revisionNumber} — {formatClinicDate(rev.createdAt, locale)} ({rev.author.fullName})
              </option>
            ))}
          </select>

          {isHistoricalView && (
            <div className="flex items-center gap-2">
              <Badge tone="warning">{t.odontogram.viewingSnapshot}</Badge>
              <Button size="sm" variant="secondary" onClick={() => void handleSelectRevision("current")}>
                {t.odontogram.returnToCurrent}
              </Button>
            </div>
          )}

          {activeToothLabel && (
            <Badge tone="olive">
              {t.odontogram.selectedTooth}: #{activeToothLabel}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onAddPlannedProcedure && canEdit && !isHistoricalView && (
            <Button
              size="sm"
              variant="subtle"
              onClick={() => onAddPlannedProcedure(activeToothLabel)}
            >
              <Plus className="h-3.5 w-3.5" />
              {t.odontogram.addPlannedProcedure}
              {activeToothLabel ? ` (#${activeToothLabel})` : ""}
            </Button>
          )}

          {canEdit && !isHistoricalView && (
            <>
              <Input
                value={clinicalContext}
                onChange={(e) => setClinicalContext(e.target.value)}
                placeholder={t.odontogram.clinicalContext}
                className="w-full sm:w-56 sm:h-8 sm:text-xs"
              />
              {dirty && (
                <Button size="sm" variant="secondary" onClick={handleDiscardUnsaved}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.odontogram.undoUnsaved}
                </Button>
              )}
              <Button size="sm" variant="primary" disabled={saving} onClick={() => void handleSave()}>
                <Save className="h-3.5 w-3.5" />
                {saving ? t.common.loading : t.odontogram.saveRevision}
              </Button>
            </>
          )}
        </div>
      </div>

      {dirty && (
        <div className="flex items-center gap-2 rounded-control border border-warning/30 bg-warning-subtle px-3 py-2 text-xs font-medium text-warning">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{t.odontogram.unsavedChanges}</span>
        </div>
      )}

      {/* Isolated Odontogram Chart Engine (SVG Tooth Grid + Native BS/EN UI) */}
      <div ref={hostRef} className="dentora-odontogram-host" data-patient-id={patientId}>
        <OdontogramProvider
          key={chartKey}
          language="en"
          numberingSystem="FDI"
          darkMode={false}
          readOnly={effectiveReadOnly}
          enableNotes={false}
          themeConfig={DENTORA_ODONTOGRAM_THEME}
          showStatusCard={false}
          showOrthoCard={false}
          toothInfo={false}
        >
          <div className="grid gap-4 lg:grid-cols-12 items-start">
            {/* LEFT COLUMN: Anatomical Chart + Clean Clinical Summary */}
            <div className="lg:col-span-8 space-y-4 min-w-0">
              {/* Anatomical Tooth Chart Card */}
              <div className="rounded-card border border-border bg-surface shadow-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-text-primary">
                      {t.odontogram.chartTitle}
                    </h3>
                    <p className="text-[11px] text-text-muted">{t.odontogram.chartHint}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={showOcclusal}
                      onClick={handleToggleOcclusal}
                      className={cn(
                        "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        showOcclusal
                          ? "border-primary/40 bg-olive-soft text-text-primary"
                          : "border-border bg-surface text-text-muted hover:bg-surface-elevated",
                      )}
                    >
                      <Eye className="h-3 w-3" />
                      {t.odontogram.toggleOcclusal}
                    </button>
                    <button
                      type="button"
                      aria-pressed={showWisdom}
                      onClick={handleToggleWisdom}
                      className={cn(
                        "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        showWisdom
                          ? "border-primary/40 bg-olive-soft text-text-primary"
                          : "border-border bg-surface text-text-muted hover:bg-surface-elevated",
                      )}
                    >
                      {t.odontogram.toggleWisdom}
                    </button>
                    <button
                      type="button"
                      aria-pressed={showHealthyPulp}
                      onClick={handleToggleHealthyPulp}
                      className={cn(
                        "inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        showHealthyPulp
                          ? "border-primary/40 bg-olive-soft text-text-primary"
                          : "border-border bg-surface text-text-muted hover:bg-surface-elevated",
                      )}
                    >
                      {t.odontogram.togglePulp}
                    </button>

                    <div className="mx-0.5 h-5 w-px bg-border max-sm:hidden sm:block" />

                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      aria-label={t.odontogram.zoomOut}
                      onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      aria-label={t.odontogram.resetZoom}
                      onClick={() => setZoom(1)}
                      className="tabular-nums"
                    >
                      {Math.round(zoom * 100)}%
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      aria-label={t.odontogram.zoomIn}
                      onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.15).toFixed(2))))}
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </Button>

                    {selectedTeeth.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => clearSelection()}
                      >
                        {t.odontogram.clearSelection}
                      </Button>
                    )}
                  </div>
                </div>

                <div className="px-4 pt-2 md:hidden">
                  <p className="text-[11px] text-text-muted">{t.odontogram.mobileScrollHint}</p>
                </div>

                <div className="overflow-x-auto touch-pan-x px-3 py-3 sm:px-4">
                  <div style={{ minWidth: `${Math.round(680 * zoom)}px` }}>
                    <OdontogramChartSurface />
                  </div>
                </div>

                {/* Clean Color Legend */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border bg-surface-elevated/45 px-4 py-2.5 text-[11px] text-text-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full border border-border bg-surface" />
                    {t.odontogram.legendHealthy}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-danger" />
                    {t.odontogram.legendCaries}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-info" />
                    {t.odontogram.legendFilling}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-oak" />
                    {t.odontogram.legendProsthetic}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                    {t.odontogram.legendEndo}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-text-muted" />
                    {t.odontogram.legendMissing}
                  </span>
                </div>
              </div>

              {/* Structured Clinical Findings Summary Card */}
              <div className="rounded-card border border-border bg-surface p-4 sm:p-5 shadow-card space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-text-primary">
                    {t.odontogram.summaryTitle}
                  </h3>
                  <Badge tone="neutral">{liveOverview.teethWithFindings.length}</Badge>
                </div>

                {/* 4 KPI tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-panel border border-border bg-surface-elevated/50 px-3 py-2.5">
                    <p className="text-[11px] text-text-muted">{t.odontogram.kpiPresent}</p>
                    <p className="mt-0.5 font-display text-lg font-semibold text-text-primary tabular-nums">
                      {liveOverview.presentCount}
                    </p>
                  </div>
                  <div className="rounded-panel border border-border bg-surface-elevated/50 px-3 py-2.5">
                    <p className="text-[11px] text-text-muted">{t.odontogram.kpiMissing}</p>
                    <p className="mt-0.5 font-display text-lg font-semibold text-text-primary tabular-nums">
                      {liveOverview.missingCount}
                    </p>
                  </div>
                  <div className="rounded-panel border border-border bg-danger-subtle/50 px-3 py-2.5">
                    <p className="text-[11px] text-danger">{t.odontogram.kpiPathology}</p>
                    <p className="mt-0.5 font-display text-lg font-semibold text-danger tabular-nums">
                      {liveOverview.pathologyCount}
                    </p>
                  </div>
                  <div className="rounded-panel border border-oak/30 bg-oak-subtle/60 px-3 py-2.5">
                    <p className="text-[11px] text-text-secondary">{t.odontogram.kpiRestorative}</p>
                    <p className="mt-0.5 font-display text-lg font-semibold text-text-primary tabular-nums">
                      {liveOverview.restorativeCount}
                    </p>
                  </div>
                </div>

                {/* Per-tooth findings list */}
                {liveOverview.teethWithFindings.length === 0 ? (
                  <div className="flex items-center gap-2.5 rounded-panel border border-dashed border-border bg-surface-elevated/35 px-4 py-4 text-xs text-text-muted">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    <span>{t.odontogram.summaryHealthyEmpty}</span>
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-panel border border-border bg-surface">
                    {liveOverview.teethWithFindings.map((item) => {
                      const isSelected = selectedTeeth.includes(item.toothNo);
                      return (
                        <div
                          key={item.toothNo}
                          className={cn(
                            "flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors",
                            isSelected && "bg-olive-soft/35",
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => selectToothInGrid(item.toothNo)}
                              className={cn(
                                "inline-flex h-7 min-w-[44px] items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums transition-colors",
                                isSelected
                                  ? "border-primary bg-primary text-white"
                                  : "border-border bg-surface-elevated text-text-primary hover:border-primary/50",
                              )}
                            >
                              #{item.toothNo}
                            </button>
                            <span className="text-xs font-medium text-text-secondary">
                              {item.toothName}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {item.badges.map((badge, idx) => (
                                <Badge key={idx} tone={badge.tone}>
                                  {badge.label}
                                </Badge>
                              ))}
                            </div>
                          </div>

                          {onAddPlannedProcedure && canEdit && !isHistoricalView && (
                            <Button
                              type="button"
                              size="sm"
                              variant="subtle"
                              onClick={() => onAddPlannedProcedure(String(item.toothNo))}
                              className="shrink-0 self-start sm:self-auto"
                            >
                              {t.odontogram.planShortAction}
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Focused Native Tooth Inspector */}
            <aside className="lg:col-span-4 lg:sticky lg:top-20 min-w-0">
              <div className="rounded-card border border-border bg-surface p-4 shadow-card">
                {selectedTeeth.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-panel border border-dashed border-border bg-surface-elevated/35 px-4 py-10 text-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-olive-soft text-primary">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <h4 className="mt-3 font-display text-sm font-semibold text-text-primary">
                      {t.odontogram.inspectorEmptyTitle}
                    </h4>
                    <p className="mt-1.5 text-xs leading-relaxed text-text-muted">
                      {t.odontogram.inspectorEmptyHint}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Inspector Header */}
                    <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 items-center rounded-full bg-primary px-2.5 text-xs font-bold text-white tabular-nums">
                            {selectedTeeth.length === 1
                              ? `#${selectedTeeth[0]}`
                              : `${selectedTeeth.length}×`}
                          </span>
                          <h4 className="font-display text-sm font-semibold text-text-primary truncate">
                            {selectedTeeth.length === 1
                              ? `${t.treatmentPlans.tooth.split(" ")[0]} #${selectedTeeth[0]}`
                              : t.odontogram.multiSelectedTitle}
                          </h4>
                        </div>
                        <p className="mt-1 text-xs text-text-muted truncate">
                          {selectedTeeth.length === 1
                            ? getFdiToothName(selectedTeeth[0], odonLocale)
                            : selectedTeeth.map((n) => `#${n}`).join(", ")}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!effectiveReadOnly && (
                          <button
                            type="button"
                            onClick={() => resetTooth()}
                            title={t.odontogram.resetTooth}
                            aria-label={t.odontogram.resetTooth}
                            className="flex h-9 w-9 items-center justify-center rounded-control border border-border text-text-secondary hover:bg-danger-subtle hover:text-danger transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => clearSelection()}
                          title={t.odontogram.clearSelection}
                          aria-label={t.odontogram.clearSelection}
                          className="flex h-9 w-9 items-center justify-center rounded-control border border-border text-text-secondary hover:bg-surface-elevated hover:text-text-primary transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* 4-Tab Segmented Switcher */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-panel bg-surface-elevated p-1">
                      {(
                        [
                          ["status", t.odontogram.tabStatus],
                          ["caries_fillings", t.odontogram.tabCariesFillings],
                          ["prosthetics", t.odontogram.tabProsthetics],
                          ["endo_perio", t.odontogram.tabEndoPerio],
                        ] as const
                      ).map(([tabKey, tabLabel]) => (
                        <button
                          key={tabKey}
                          type="button"
                          onClick={() => setActiveTab(tabKey)}
                          className={cn(
                            "min-h-[36px] rounded-control px-2.5 py-1.5 text-xs font-medium transition-colors",
                            activeTab === tabKey
                              ? "bg-surface text-text-primary shadow-card font-semibold"
                              : "text-text-muted hover:text-text-primary",
                          )}
                        >
                          {tabLabel}
                        </button>
                      ))}
                    </div>

                    {/* TAB 1: Status */}
                    {activeTab === "status" && (
                      <div className="space-y-4">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                            {t.odontogram.toothPresenceLabel}
                          </label>
                          <div className="grid grid-cols-2 gap-1.5">
                            {TOOTH_PRESENCE_OPTIONS.map((opt) => {
                              const disabledOption = details.toothSelectOptions.find(
                                (o) => o.value === opt.value,
                              )?.disabled;
                              const selected = details.toothSelectValue === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={effectiveReadOnly || Boolean(disabledOption)}
                                  aria-pressed={selected}
                                  onClick={() => setToothSelectionForSelection(opt.value)}
                                  className={cn(
                                    "min-h-[38px] rounded-control border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-45",
                                    selected
                                      ? "border-primary bg-primary text-white"
                                      : "border-border bg-surface text-text-secondary hover:bg-surface-elevated",
                                  )}
                                >
                                  {opt.label[odonLocale]}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {details.substrateRowVisible && (
                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                              {t.odontogram.crownSubstrateLabel}
                            </label>
                            <Select
                              disabled={effectiveReadOnly}
                              value={details.substrateValue}
                              onChange={(e) => setSubstrateForSelection(e.target.value)}
                            >
                              {SUBSTRATE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label[odonLocale]}
                                </option>
                              ))}
                            </Select>
                          </div>
                        )}

                        <div className="space-y-2">
                          <label className="block text-xs font-medium text-text-secondary">
                            {t.odontogram.quickFlagsLabel}
                          </label>
                          <div className="space-y-1.5">
                            {details.extractionPlanRowVisible && (
                              <ToggleChip
                                checked={details.extractionPlanChecked}
                                disabled={effectiveReadOnly}
                                label={t.odontogram.flagExtractionPlan}
                                tone="danger"
                                onChange={setExtractionPlanForSelection}
                              />
                            )}
                            {details.crownNeededRowVisible && (
                              <ToggleChip
                                checked={details.crownNeededChecked}
                                disabled={effectiveReadOnly}
                                label={t.odontogram.flagCrownNeeded}
                                tone="oak"
                                onChange={setCrownNeededForSelection}
                              />
                            )}
                            {details.crownReplaceRowVisible && (
                              <ToggleChip
                                checked={details.crownReplaceChecked}
                                disabled={effectiveReadOnly}
                                label={t.odontogram.flagCrownReplace}
                                tone="warning"
                                onChange={setCrownReplaceForSelection}
                              />
                            )}
                            {details.bridgePillarRowVisible && (
                              <ToggleChip
                                checked={details.bridgePillarChecked}
                                disabled={effectiveReadOnly}
                                label={t.odontogram.flagBridgePillar}
                                tone="primary"
                                onChange={setBridgePillarForSelection}
                              />
                            )}
                            {details.extractionRowVisible && (
                              <ToggleChip
                                checked={details.extractionWoundChecked}
                                disabled={effectiveReadOnly}
                                label={t.odontogram.flagExtractionWound}
                                tone="warning"
                                onChange={setExtractionWoundForSelection}
                              />
                            )}
                            {details.missingClosedRowVisible && (
                              <ToggleChip
                                checked={details.missingClosedChecked}
                                disabled={effectiveReadOnly}
                                label={t.odontogram.flagMissingClosed}
                                tone="primary"
                                onChange={setMissingClosedForSelection}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 2: Caries & Fillings */}
                    {activeTab === "caries_fillings" && (
                      <div className="space-y-4">
                        {isMissingOrImplant || hasSelectedRestoration ? (
                          <div className="rounded-panel border border-border bg-surface-elevated/50 px-3 py-3 text-xs text-text-muted">
                            {t.odontogram.disabledWithRestoration}
                          </div>
                        ) : (
                          <>
                            <div className="space-y-3 rounded-panel border border-border bg-surface-elevated/35 p-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-text-primary">
                                  {t.odontogram.cariesSurfacesLabel}
                                </span>
                                {activeCariesSet.size > 0 && (
                                  <Badge tone="danger">
                                    {Array.from(activeCariesSet)
                                      .map((s) => getSurfaceLabel(s, activeToothNo, odonLocale).short)
                                      .join(", ")}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex justify-center">
                                <SurfaceCrossSelector
                                  toothNo={activeToothNo}
                                  locale={odonLocale}
                                  activeSurfaces={activeCariesSet}
                                  disabled={effectiveReadOnly}
                                  tone="danger"
                                  onToggle={(surface, nextChecked) =>
                                    setCariesSurfaceForSelection(`caries-${surface}`, nextChecked)
                                  }
                                />
                              </div>
                              {caries.cariesDepthVisible && (
                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-text-secondary">
                                    {t.odontogram.cariesDepthLabel}
                                  </label>
                                  <Select
                                    disabled={effectiveReadOnly}
                                    value={String(caries.cariesActiveDepth)}
                                    onChange={(e) =>
                                      setCariesActiveDepthForSelection(Number(e.target.value))
                                    }
                                  >
                                    {CARIES_DEPTH_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={String(opt.value)}>
                                        {opt.label[odonLocale]}
                                      </option>
                                    ))}
                                  </Select>
                                </div>
                              )}
                            </div>

                            <div className="space-y-3 rounded-panel border border-border bg-surface-elevated/35 p-3">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-text-primary">
                                  {t.odontogram.fillingsLabel}
                                </span>
                                {activeFillingSet.size > 0 && (
                                  <Badge tone="info">
                                    {Array.from(activeFillingSet)
                                      .map((s) => getSurfaceLabel(s, activeToothNo, odonLocale).short)
                                      .join(", ")}
                                  </Badge>
                                )}
                              </div>

                              <div>
                                <label className="mb-1 block text-[11px] font-medium text-text-secondary">
                                  {t.odontogram.fillingMaterialLabel}
                                </label>
                                <Select
                                  disabled={effectiveReadOnly}
                                  value={fillings.fillingMaterial}
                                  onChange={(e) => setFillingMaterialForSelection(e.target.value)}
                                >
                                  {FILLING_MATERIAL_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label[odonLocale]}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div>
                                <label className="mb-1.5 block text-[11px] font-medium text-text-secondary">
                                  {t.odontogram.fillingSurfacesLabel}
                                </label>
                                <div className="flex justify-center">
                                  <SurfaceCrossSelector
                                    toothNo={activeToothNo}
                                    locale={odonLocale}
                                    activeSurfaces={activeFillingSet}
                                    disabled={effectiveReadOnly}
                                    tone="info"
                                    onToggle={handleFillingSurfaceToggle}
                                  />
                                </div>
                              </div>

                              {fillings.fissureRowVisible && (
                                <ToggleChip
                                  checked={fillings.fissureSealing}
                                  disabled={effectiveReadOnly}
                                  label={t.odontogram.fissureSealing}
                                  tone="primary"
                                  onChange={setFissureSealingForSelection}
                                />
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* TAB 3: Prosthetics */}
                    {activeTab === "prosthetics" && (
                      <div className="space-y-4">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                            {t.odontogram.prostheticTypeLabel}
                          </label>
                          <Select
                            disabled={effectiveReadOnly}
                            value={currentRestType}
                            onChange={(e) => handleRestorationTypeChange(e.target.value)}
                          >
                            {availableRestorationTypes.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label[odonLocale]}
                              </option>
                            ))}
                          </Select>
                        </div>

                        {hasSelectedRestoration && availableRestorationMaterials.length > 0 && (
                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                              {t.odontogram.prostheticMaterialLabel}
                            </label>
                            <Select
                              disabled={effectiveReadOnly}
                              value={currentRestMaterial}
                              onChange={(e) => handleRestorationMaterialChange(e.target.value)}
                            >
                              {availableRestorationMaterials.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label[odonLocale]}
                                </option>
                              ))}
                            </Select>
                          </div>
                        )}

                        {hasSelectedRestoration && (
                          <div className="space-y-1.5 pt-1">
                            {details.crownLeakageRowVisible && (
                              <ToggleChip
                                checked={details.crownLeakageChecked}
                                disabled={effectiveReadOnly}
                                label={t.odontogram.flagCrownLeakage}
                                tone="warning"
                                onChange={setCrownLeakageForSelection}
                              />
                            )}
                            <ToggleChip
                              checked={caries.subcrownChecked}
                              disabled={effectiveReadOnly || caries.subcrownDisabled}
                              label={t.odontogram.flagSubcrownCaries}
                              tone="danger"
                              onChange={(checked) =>
                                setCariesSurfaceForSelection("caries-subcrown", checked)
                              }
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 4: Endo & Perio */}
                    {activeTab === "endo_perio" && (
                      <div className="space-y-4">
                        {rootPerio.rootBlockVisible && (
                          <>
                            <div>
                              <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                                {t.odontogram.pulpEndoLabel}
                              </label>
                              <Select
                                disabled={effectiveReadOnly || rootPerio.pulpEndoDisabled}
                                value={rootPerio.pulpEndoValue}
                                onChange={(e) => setPulpEndoForSelection(e.target.value)}
                              >
                                <optgroup label={t.odontogram.pulpGroupVital}>
                                  {PULP_VITAL_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label[odonLocale]}
                                    </option>
                                  ))}
                                </optgroup>
                                <optgroup label={t.odontogram.pulpGroupEndo}>
                                  {ENDO_TREATMENT_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label[odonLocale]}
                                    </option>
                                  ))}
                                </optgroup>
                              </Select>
                            </div>

                            {rootPerio.apicalDxRowVisible && (
                              <div>
                                <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                                  {t.odontogram.apicalDxLabel}
                                </label>
                                <Select
                                  disabled={effectiveReadOnly || rootPerio.apicalDxDisabled}
                                  value={rootPerio.apicalDxValue}
                                  onChange={(e) => setApicalDxForSelection(e.target.value)}
                                >
                                  {APICAL_DX_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label[odonLocale]}
                                    </option>
                                  ))}
                                </Select>
                              </div>
                            )}
                          </>
                        )}

                        {rootPerio.mobilityRowVisible && (
                          <div>
                            <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                              {t.odontogram.mobilityLabel}
                            </label>
                            <div className="grid grid-cols-2 gap-1.5">
                              {MOBILITY_OPTIONS.map((opt) => {
                                const selected = rootPerio.mobilityValue === opt.value;
                                return (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    disabled={effectiveReadOnly || rootPerio.mobilityDisabled}
                                    aria-pressed={selected}
                                    onClick={() => setMobilityForSelection(opt.value)}
                                    className={cn(
                                      "min-h-[38px] rounded-control border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-45",
                                      selected
                                        ? "border-primary bg-primary text-white"
                                        : "border-border bg-surface text-text-secondary hover:bg-surface-elevated",
                                    )}
                                  >
                                    {opt.label[odonLocale]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-text-secondary">
                            {t.odontogram.perioFindingsLabel}
                          </label>
                          {rootPerio.mods.map((mod) => {
                            const modLabel =
                              mod.value === "parodontal"
                                ? t.odontogram.flagPerioInflammation
                                : mod.value === "inflammation"
                                  ? t.odontogram.flagPeriapicalInflammation
                                  : mod.label;
                            return (
                              <ToggleChip
                                key={mod.value}
                                checked={mod.checked}
                                disabled={effectiveReadOnly || mod.disabled}
                                label={modLabel}
                                tone={mod.value === "inflammation" ? "danger" : "warning"}
                                onChange={(checked) => setModForSelection(mod.value, checked)}
                              />
                            );
                          })}
                          {rootPerio.calculusRowVisible && (
                            <ToggleChip
                              checked={rootPerio.calculusChecked}
                              disabled={effectiveReadOnly}
                              label={t.odontogram.flagCalculus}
                              tone="warning"
                              onChange={setCalculusForSelection}
                            />
                          )}
                          {rootPerio.rootBlockVisible && (
                            <>
                              <ToggleChip
                                checked={rootPerio.endoResectionChecked}
                                disabled={effectiveReadOnly || rootPerio.endoResectionDisabled}
                                label={t.odontogram.flagEndoResection}
                                tone="primary"
                                onChange={setEndoResectionForSelection}
                              />
                              <ToggleChip
                                checked={rootPerio.parapulpalPinChecked}
                                disabled={effectiveReadOnly || rootPerio.parapulpalPinDisabled}
                                label={t.odontogram.flagParapulpalPin}
                                tone="primary"
                                onChange={setParapulpalPinForSelection}
                              />
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Quick Plan Footer CTA */}
                    {onAddPlannedProcedure && canEdit && !isHistoricalView && activeToothLabel && (
                      <div className="border-t border-border pt-3">
                        <Button
                          type="button"
                          variant="subtle"
                          size="sm"
                          onClick={() => onAddPlannedProcedure(activeToothLabel)}
                          className="w-full"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {t.odontogram.addPlannedProcedure} (#{activeToothLabel})
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </OdontogramProvider>
      </div>
    </div>
  );
}
