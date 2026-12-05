"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, Eye, FolderOpen } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatClinicDate } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";

interface DocumentRow {
  id: string;
  category: string;
  title: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  createdAt: string;
  patient: { id: string; patientNumber: string; firstName: string; lastName: string };
  uploadedBy: { id: string; fullName: string };
}

export default function DocumentsPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const clinicTz = user?.clinicTimezone || "Europe/Sarajevo";
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<DocumentRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = category ? `?category=${category}` : "";
      const res = await fetch(`/api/documents${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const d = await res.json();
      setDocs(d.documents || []);
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [category, t.common.errorLoad]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-text-primary">{t.documents.title}</h1>
            <p className="text-xs text-text-muted">{t.documents.privateStorageNote}</p>
          </div>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label={t.documents.category}
            className="w-full sm:w-48 sm:text-xs"
          >
            <option value="">{t.common.all}</option>
            {Object.entries(t.documents.categories).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </div>

        {error && <ErrorState title={error} onRetry={load} retryLabel={t.common.retry} />}

        {loading ? (
          <Skeleton className="h-80 w-full" />
        ) : docs.length === 0 ? (
          <EmptyState icon={FolderOpen} title={t.common.noData} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {docs.map((doc) => (
              <Card key={doc.id} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <Badge tone="primary">
                    {t.documents.categories[doc.category as keyof typeof t.documents.categories] ||
                      doc.category}
                  </Badge>
                  <span className="text-[11px] text-text-muted">
                    {Math.max(1, Math.round(doc.fileSize / 1024))} KB
                  </span>
                </div>
                <p className="font-semibold text-sm text-text-primary">{doc.title}</p>
                <p className="text-xs text-text-secondary">
                  <Link
                    href={`/patients/${doc.patient.id}?tab=documents`}
                    className="text-primary hover:underline"
                  >
                    {doc.patient.firstName} {doc.patient.lastName}
                  </Link>{" "}
                  · {formatClinicDate(doc.createdAt, locale, clinicTz)}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <Button size="sm" variant="secondary" onClick={() => setPreviewDoc(doc)}>
                    <Eye className="h-3.5 w-3.5" />
                    {t.documents.preview}
                  </Button>
                  <a href={`/api/documents/${doc.id}/download`}>
                    <Button size="sm" variant="subtle">
                      <Download className="h-3.5 w-3.5" />
                      {t.documents.download}
                    </Button>
                  </a>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || ""}
        maxWidthClass="max-w-3xl"
      >
        {previewDoc && (
          previewDoc.mimeType.startsWith("image/") ? (
            <img
              src={`/api/documents/${previewDoc.id}/download?inline=1`}
              alt={previewDoc.title}
              className="max-h-[70vh] mx-auto rounded-control border border-border"
            />
          ) : (
            <iframe
              src={`/api/documents/${previewDoc.id}/download?inline=1`}
              title={previewDoc.title}
              className="h-[65vh] w-full rounded-control border border-border"
            />
          )
        )}
      </Modal>
    </AppShell>
  );
}
