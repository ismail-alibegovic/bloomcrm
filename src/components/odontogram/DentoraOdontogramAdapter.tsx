"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import "react-advanced-odontogram/style.css";
import {
  OdontogramProvider,
  OdontogramChartSurface,
  ToothInfoSurface,
  ToothControlsSurface,
  disablePersistence,
  clearPersistedState,
  resetMouth,
  importStatus,
  getStatusChart,
  getSelectedTeeth,
  clearSelection,
  onStateChange,
  type OdontogramThemeConfig,
} from "react-advanced-odontogram";
import { AlertTriangle, History, Plus, RotateCcw, Save, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatClinicDate } from "@/lib/i18n/format";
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

const RAO_TO_BS: Record<string, string> = {
  "Click a tooth. For multi-select, use CMD/CTRL + click.":
    "Kliknite na zub. Za višestruki odabir koristite CMD/CTRL + klik.",
  "Bold blue: the tooth has a treatment or finding. Bold italic red: the tooth has a problem (caries, inflammation, diagnosis, wear or discoloration).":
    "Podebljano plavo: zub ima zahvat ili nalaz. Podebljano crveno: zub ima problem (karijes, upala, dijagnoza, trošenje ili diskoloracija).",
  "Endodontic treatments:": "Endodontski tretmani:",
  "Periodontal status:": "Parodontalni status:",
  "No root-treated teeth.": "Nema zuba s endodontskim tretmanom.",
  "No recorded orthodontic finding": "Nema zabilježenih ortodontskih nalaza",
  "No recorded discoloration": "Nema zabilježenih promjena boje",
  "No recorded diagnosis": "Nema zabilježene dijagnoze",
  "no recorded diagnosis": "nema zabilježene dijagnoze",
  "no recorded wear": "nema zabilježenog trošenja",
  "no recorded discoloration": "nema zabilježenih promjena boje",
  "no recorded orthodontic finding": "nema zabilježenih ortodontskih nalaza",
  "No carious teeth.": "Nema karioznih zuba.",
  "No filled teeth.": "Nema zuba s ispunama.",
  "No prosthetics.": "Nema protetike.",
  "the periodontium is healthy": "parodont je zdrav",
  "Upper jaw 6 front": "Gornja vilica — 6 prednjih",
  "Lower jaw 6 front": "Donja vilica — 6 prednjih",
  "Upper jaw molars": "Gornja vilica — molari",
  "Lower jaw molars": "Donja vilica — molari",
  "Permanent teeth": "Stalni zubi",
  "Permanent tooth": "Stalni zub",
  "Milk teeth": "Mliječni zubi",
  "Mixed dentition": "Mješovita denticija",
  "Primary dentition": "Mliječna denticija",
  "Tooth information": "Informacije o zubu",
  "Tooth details": "Detalji zuba",
  "Tooth condition": "Stanje zuba",
  "Tooth Controls": "Kontrole zuba",
  "Tooth Info": "Informacije o zubu",
  "Dental chart": "Stomatološka karta",
  "Clear selection": "Poništi odabir",
  "Select caries surfaces": "Odaberite površine karijesa",
  "Active tooth:": "Aktivni zub:",
  "Reset mouth": "Resetuj vilicu",
  "No tooth selected": "Nijedan zub nije odabran",
  "Select a tooth": "Odaberite zub",
  "Selected tooth": "Odabrani zub",
  "Upper jaw": "Gornja vilica",
  "Lower jaw": "Donja vilica",
  "Periodontal Status": "Parodontalni status",
  "Planned Changes": "Planirani zahvati",
  "Custom notes": "Dodatne bilješke",
  "Restoration": "Restauracija",
  "Discoloration": "Diskoloracija",
  "Orthodontics": "Ortodoncija",
  "Prosthetics": "Protetika",
  "Endodontic": "Endodontski",
  "Diagnoses": "Dijagnoze",
  "Superficial (enamel)": "Površinski (caklina)",
  "Superficial": "Površinski",
  "Moderate": "Umjereni",
  "Edentulous": "Bezzubost",
  "Permanent": "Stalni",
  "Primary": "Mliječni",
  "Controls": "Kontrole",
  "Statuses": "Statusi",
  "Implants": "Implantati",
  "Implant": "Implantat",
  "Fillings": "Ispune",
  "Filling": "Ispuna",
  "Fracture": "Fraktura",
  "Extraction": "Ekstrakcija",
  "Diagnose": "Dijagnoza",
  "Secondary": "Sekundarni",
  "Condition": "Stanje",
  "Present": "Prisutan",
  "Missing": "Nedostaje",
  "Healthy": "Zdrav",
  "Caries": "Karijes",
  "Bridge": "Most",
  "Crown": "Krunica",
  "Planned": "Planirano",
  "Completed": "Završeno",
  "Surfaces": "Površine",
  "Severity": "Stepen",
  "Sound": "Zdrav",
  "Status": "Status",
  "Upper": "Gornja vilica",
  "Lower": "Donja vilica",
  "Teeth": "Zubi",
  "Tooth": "Zub",
  "Depth": "Dubina",
  "Notes": "Bilješke",
  "Reset": "Resetuj",
  "Clear": "Očisti",
  "Wear": "Trošenje",
  "Plan": "Plan",
  "None": "Ništa",
  "All": "Sve",
  "Add:": "Dodaj:",
  "Endo": "Endo",
  "Save": "Sačuvaj",
  "Cancel": "Odustani",
};

const RAO_REGEX = new RegExp(
  Object.keys(RAO_TO_BS)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "g",
);

function translateRaoLabelToBs(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  const direct = RAO_TO_BS[trimmed];
  if (direct) return raw.replace(trimmed, direct);

  let next = raw.replace(RAO_REGEX, (match) => RAO_TO_BS[match] ?? match);
  const overviewMatch = next.match(
    /The odontogram shows (\d+) permanent teeth and (\d+) teeth are missing\./,
  );
  if (overviewMatch) {
    next = next.replace(
      overviewMatch[0],
      `Odontogram prikazuje ${overviewMatch[1]} stalnih zuba i ${overviewMatch[2]} nedostajućih zuba.`,
    );
  }
  return next;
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
  const [selectedRevisionId, setSelectedRevisionId] = useState<string>("current");
  const [activeSnapshot, setActiveSnapshot] = useState<OdontogramSnapshot>(() =>
    normalizeOdontogramSnapshot(initialSnapshot),
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clinicalContext, setClinicalContext] = useState("");
  const [selectedTeeth, setSelectedTeeth] = useState<number[]>([]);
  const [mountNonce, setMountNonce] = useState(0);
  const [zoom, setZoom] = useState<number>(1);

  const isHydratingRef = useRef(true);
  const hostRef = useRef<HTMLDivElement>(null);
  const originalsRef = useRef<WeakMap<Text, string>>(new WeakMap());

  const isHistoricalView = selectedRevisionId !== "current";
  const effectiveReadOnly = !canEdit || isHistoricalView;

  // Keep snapshot synchronized when switching patients or saving a new revision
  useEffect(() => {
    setSelectedRevisionId("current");
    setActiveSnapshot(normalizeOdontogramSnapshot(initialSnapshot));
    setDirty(false);
    setMountNonce((n) => n + 1);
  }, [clinicId, patientId, initialSnapshot]);

  // Strict state isolation: never allow library localStorage persistence,
  // reset mouth cleanly, hydrate patient-specific snapshot, and reset on unmount.
  useEffect(() => {
    disablePersistence();
    clearPersistedState();
    isHydratingRef.current = true;

    const timer = setTimeout(() => {
      try {
        resetMouth();
        clearSelection();
        importStatus(activeSnapshot);
        setSelectedTeeth([]);
      } finally {
        isHydratingRef.current = false;
      }
    }, 80);

    const unsubscribe = onStateChange(() => {
      setSelectedTeeth(getSelectedTeeth());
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
      setActiveSnapshot(normalizeOdontogramSnapshot(initialSnapshot));
      setDirty(false);
      return;
    }

    const res = await fetch(`/api/patients/${patientId}/odontogram/revisions/${revId}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedRevisionId(revId);
      setActiveSnapshot(normalizeOdontogramSnapshot(data.revision?.snapshot ?? createEmptyOdontogramSnapshot()));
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
      const captured = normalizeOdontogramSnapshot(getStatusChart());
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

  const chartKey = useMemo(
    () => `${clinicId}:${patientId}:${selectedRevisionId}:${mountNonce}`,
    [clinicId, patientId, selectedRevisionId, mountNonce],
  );

  // RAO natively supports "en", "de", etc.; localize non-SVG UI controls into BS when locale === "bs"
  const raoLanguage = locale === "en" ? "en" : "en";
  const activeToothLabel = selectedTeeth.length > 0 ? String(selectedTeeth[0]) : null;

  useEffect(() => {
    const root = hostRef.current;
    if (!root) return;
    let rafId = 0;
    let applying = false;

    const applyTranslation = () => {
      if (applying) return;
      applying = true;
      try {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode() as Text | null;
        while (node) {
          const parentEl = node.parentElement;
          const insideSvg = Boolean(parentEl?.closest("svg"));
          if (!insideSvg && parentEl?.tagName !== "SCRIPT" && parentEl?.tagName !== "STYLE") {
            const val = node.nodeValue ?? "";
            if (!originalsRef.current.has(node)) {
              originalsRef.current.set(node, val);
            }
            const original = originalsRef.current.get(node) ?? val;
            if (locale === "bs") {
              const translated = translateRaoLabelToBs(original);
              if (node.nodeValue !== translated) node.nodeValue = translated;
            } else if (node.nodeValue !== original) {
              node.nodeValue = original;
            }
          }
          node = walker.nextNode() as Text | null;
        }
      } finally {
        applying = false;
      }
    };

    const scheduleApply = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(applyTranslation);
    };

    scheduleApply();
    const observer = new MutationObserver(() => {
      if (!applying) scheduleApply();
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [locale, chartKey]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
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
            <Badge tone="primary">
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

      {/* Isolated Composable Odontogram Instance */}
      <div ref={hostRef} className="dentora-odontogram-host" data-patient-id={patientId}>
        <OdontogramProvider
          key={chartKey}
          language={raoLanguage}
          numberingSystem="FDI"
          darkMode={false}
          readOnly={effectiveReadOnly}
          enableNotes={true}
          themeConfig={DENTORA_ODONTOGRAM_THEME}
          showStatusCard={true}
          showOrthoCard={false}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5 text-xs">
            <span className="text-text-muted md:hidden">{t.odontogram.mobileScrollHint}</span>
            <div className="ml-auto flex items-center gap-1.5">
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
            </div>
          </div>
          <div className="grid gap-4 p-3 sm:p-4 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-3 min-w-0">
              <div className="overflow-x-auto touch-pan-x pb-2">
                <div style={{ minWidth: `${Math.round(680 * zoom)}px` }}>
                  <OdontogramChartSurface />
                </div>
              </div>
              <ToothInfoSurface />
            </div>
            <div className="lg:col-span-4 min-w-0">
              <ToothControlsSurface />
            </div>
          </div>
        </OdontogramProvider>
      </div>
    </div>
  );
}
