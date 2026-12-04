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
import { AlertTriangle, History, Plus, RotateCcw, Save } from "lucide-react";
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

  const isHydratingRef = useRef(true);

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

  // RAO natively supports "en", "de", etc.; wrap UI controls in Dentora bs/en
  const raoLanguage = locale === "en" ? "en" : "en";
  const activeToothLabel = selectedTeeth.length > 0 ? String(selectedTeeth[0]) : null;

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
            className="h-8 rounded-control border border-border bg-surface px-2.5 text-xs text-text-primary focus:border-primary focus:outline-none"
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
                className="h-8 w-56 text-xs"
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
      <div className="dentora-odontogram-host" data-patient-id={patientId}>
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
          <div className="grid gap-4 p-4 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-3 overflow-x-auto">
              <OdontogramChartSurface />
              <ToothInfoSurface />
            </div>
            <div className="lg:col-span-4">
              <ToothControlsSurface />
            </div>
          </div>
        </OdontogramProvider>
      </div>
    </div>
  );
}
