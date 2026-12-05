"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileText,
  FolderOpen,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  Printer,
  Stethoscope,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { translateApiError } from "@/lib/i18n/api-errors";
import { formatMoneyMinor, parseMajorToMinor } from "@/lib/money";
import { formatClinicDate, formatClinicDateTime } from "@/lib/i18n/format";
import { calculateAge, cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { AppointmentStatusBadge, Badge, StatusBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { SectionIconBadge } from "@/components/ui/section-header";
import { Avatar, EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import type { OdontogramSnapshot } from "@/lib/odontogram/snapshot";
import type { RevisionSummary } from "@/components/odontogram/DentoraOdontogramAdapter";

const DentoraOdontogramAdapter = dynamic(
  () =>
    import("@/components/odontogram/DentoraOdontogramAdapter").then(
      (m) => m.DentoraOdontogramAdapter,
    ),
  { ssr: false },
);

type TabId =
  | "overview"
  | "medical"
  | "odontogram"
  | "clinical"
  | "plans"
  | "appointments"
  | "documents"
  | "billing";

interface PatientDetail {
  id: string;
  patientNumber: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  city: string | null;
  preferredLanguage: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  administrativeNotes: string | null;
  status: string;
  assignedDentistId: string | null;
  assignedDentist: { id: string; fullName: string } | null;
  medicalHistory?: {
    id: string;
    allergiesStatus: "NOT_ASSESSED" | "NONE_REPORTED" | "KNOWN";
    allergies: string[];
    medicationsStatus: "NOT_ASSESSED" | "NONE_REPORTED" | "KNOWN";
    medications: string[];
    chronicConditionsStatus: "NOT_ASSESSED" | "NONE_REPORTED" | "KNOWN";
    chronicConditions: string[];
    previousMedicalHistory: string | null;
    previousDentalHistory: string | null;
    surgicalHistoryStatus: "NOT_ASSESSED" | "NONE_REPORTED" | "KNOWN";
    surgicalHistory: string | null;
    smokingStatus: string;
    pregnancyStatus: string;
    bleedingDisorder: "NOT_ASSESSED" | "NONE_REPORTED" | "KNOWN";
    otherClinicalNotes: string | null;
    clinicalAlertBanner: string | null;
    updatedAt: string;
    updatedBy?: { id: string; fullName: string } | null;
  } | null;
  appointments: Array<{
    id: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    status: string;
    internalNote: string | null;
    dentist: { id: string; fullName: string };
    chair: { id: string; name: string; color: string };
    service: { id: string; nameBs: string; nameEn: string; color: string } | null;
  }>;
  treatmentPlans?: Array<{
    id: string;
    name: string;
    status: string;
    notes: string | null;
    estimatedTotalMinor: number;
    completedValueMinor: number;
    remainingValueMinor: number;
    createdAt: string;
    responsibleDentist: { id: string; fullName: string };
    items: Array<{
      id: string;
      serviceId: string | null;
      procedureName: string;
      toothFdi: string | null;
      surfaces: string[];
      quantity: number;
      unitPriceMinor: number;
      discountMinor: number;
      totalMinor: number;
      estimatedDurationMinutes: number;
      priority: number;
      stage: number;
      status: string;
      linkedAppointmentId: string | null;
    }>;
  }>;
  clinicalNotes?: Array<{
    id: string;
    visitDate: string;
    status: "DRAFT" | "FINALIZED";
    chiefComplaint: string | null;
    clinicalFindings: string | null;
    assessment: string | null;
    proceduresPerformed: string | null;
    treatmentPlanSummary: string | null;
    followUpRecommendation: string | null;
    additionalNotes: string | null;
    finalizedAt: string | null;
    author: { id: string; fullName: string };
    finalizedBy: { id: string; fullName: string } | null;
    amendments: Array<{
      id: string;
      reason: string;
      amendmentText: string;
      createdAt: string;
      author: { id: string; fullName: string };
    }>;
  }>;
  invoices?: Array<{
    id: string;
    invoiceNumber: string;
    status: string;
    currency: string;
    subtotalMinor: number;
    discountMinor: number;
    totalMinor: number;
    paidMinor: number;
    balanceMinor: number;
    issuedAt: string;
    items: Array<{ id: string; description: string; toothFdi: string | null; quantity: number; unitPriceMinor: number; totalMinor: number }>;
    payments: Array<{ id: string; amountMinor: number; method: string; reference: string | null; paidAt: string }>;
    adjustments: Array<{ id: string; type: string; amountMinor: number; reason: string; createdAt: string }>;
  }>;
  documents?: Array<{
    id: string;
    category: string;
    title: string;
    notes: string | null;
    fileName: string;
    mimeType: string;
    fileSize: number;
    createdAt: string;
    uploadedBy: { id: string; fullName: string };
  }>;
}

export default function PatientProfilePage() {
  const { id: patientId } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { user, can } = useAuth();
  const { locale, t } = useI18n();

  const initialTab = (searchParams.get("tab") as TabId) || "overview";
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Clinic metadata for dropdowns
  const [services, setServices] = useState<Array<{ id: string; nameBs: string; nameEn: string; defaultDurationMinutes: number; defaultPriceMinor: number }>>([]);
  const [dentists, setDentists] = useState<Array<{ id: string; fullName: string }>>([]);
  const [chairs, setChairs] = useState<Array<{ id: string; name: string }>>([]);

  // Odontogram state
  const [odontogramData, setOdontogramData] = useState<{
    snapshot: OdontogramSnapshot;
    revisions: RevisionSummary[];
  } | null>(null);

  // Medical history form state
  const [mhForm, setMhForm] = useState({
    allergiesStatus: "NOT_ASSESSED",
    allergiesText: "",
    medicationsStatus: "NOT_ASSESSED",
    medicationsText: "",
    chronicConditionsStatus: "NOT_ASSESSED",
    chronicConditionsText: "",
    surgicalHistoryStatus: "NOT_ASSESSED",
    surgicalHistory: "",
    bleedingDisorder: "NOT_ASSESSED",
    smokingStatus: "not_assessed",
    pregnancyStatus: "not_assessed",
    previousMedicalHistory: "",
    previousDentalHistory: "",
    otherClinicalNotes: "",
    clinicalAlertBanner: "",
  });
  const [savingMh, setSavingMh] = useState(false);

  // Edit patient modal
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    administrativeNotes: "",
  });

  // Clinical note modal
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteForm, setNoteForm] = useState({
    chiefComplaint: "",
    clinicalFindings: "",
    assessment: "",
    proceduresPerformed: "",
    treatmentPlanSummary: "",
    followUpRecommendation: "",
    additionalNotes: "",
  });

  // Amendment modal
  const [amendNoteId, setAmendNoteId] = useState<string | null>(null);
  const [amendReason, setAmendReason] = useState("");
  const [amendText, setAmendText] = useState("");

  // Treatment plan / item modals
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planName, setPlanName] = useState(() => t.treatmentPlans.defaultPlanName);
  const [itemModalPlanId, setItemModalPlanId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState({
    serviceId: "",
    procedureName: "",
    toothFdi: "",
    surfaces: "",
    priceMajor: "0",
    discountMajor: "0",
    duration: 30,
    stage: 1,
  });

  // Schedule treatment item modal
  const [scheduleItemId, setScheduleItemId] = useState<string | null>(null);
  const [schedDate, setSchedDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [schedTime, setSchedTime] = useState("10:00");
  const [schedDentistId, setSchedDentistId] = useState("");
  const [schedChairId, setSchedChairId] = useState("");

  // Document upload & preview
  const [uploadOpen, setUploadOpen] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState("XRAY");
  const [docNotes, setDocNotes] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ id: string; title: string; mimeType: string } | null>(null);

  // Billing modals
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invDesc, setInvDesc] = useState("");
  const [invPriceMajor, setInvPriceMajor] = useState("50");
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [payAmountMajor, setPayAmountMajor] = useState("0");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payRef, setPayRef] = useState("");

  const loadPatient = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/patients/${patientId}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      const p = data.patient as PatientDetail;
      setPatient(p);

      setEditForm({
        firstName: p.firstName,
        lastName: p.lastName,
        phone: p.phone,
        email: p.email || "",
        city: p.city || "",
        address: p.address || "",
        administrativeNotes: p.administrativeNotes || "",
      });

      if (p.medicalHistory) {
        setMhForm({
          allergiesStatus: p.medicalHistory.allergiesStatus,
          allergiesText: (p.medicalHistory.allergies || []).join(", "),
          medicationsStatus: p.medicalHistory.medicationsStatus,
          medicationsText: (p.medicalHistory.medications || []).join(", "),
          chronicConditionsStatus: p.medicalHistory.chronicConditionsStatus,
          chronicConditionsText: (p.medicalHistory.chronicConditions || []).join(", "),
          surgicalHistoryStatus: p.medicalHistory.surgicalHistoryStatus,
          surgicalHistory: p.medicalHistory.surgicalHistory || "",
          bleedingDisorder: p.medicalHistory.bleedingDisorder,
          smokingStatus: p.medicalHistory.smokingStatus,
          pregnancyStatus: p.medicalHistory.pregnancyStatus,
          previousMedicalHistory: p.medicalHistory.previousMedicalHistory || "",
          previousDentalHistory: p.medicalHistory.previousDentalHistory || "",
          otherClinicalNotes: p.medicalHistory.otherClinicalNotes || "",
          clinicalAlertBanner: p.medicalHistory.clinicalAlertBanner || "",
        });
      }
    } catch {
      setError(t.common.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [patientId, t.common.errorLoad]);

  const loadOdontogram = useCallback(async () => {
    if (!can("odontogram:read")) return;
    const res = await fetch(`/api/patients/${patientId}/odontogram`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setOdontogramData({
        snapshot: data.odontogram.snapshot,
        revisions: data.odontogram.revisions || [],
      });
    }
  }, [patientId, can]);

  useEffect(() => {
    void loadPatient();
    void loadOdontogram();
  }, [loadPatient, loadOdontogram]);

  useEffect(() => {
    fetch("/api/settings/clinic")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setServices(d.services || []);
          setDentists(d.dentists || []);
          setChairs((d.chairs || []).filter((c: { isActive: boolean }) => c.isActive));
          if (d.dentists?.[0]) setSchedDentistId(d.dentists[0].id);
          if (d.chairs?.[0]) setSchedChairId(d.chairs[0].id);
        }
      })
      .catch(() => undefined);
  }, []);

  const handleSaveMedicalHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMh(true);
    try {
      const splitTags = (txt: string) =>
        txt
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

      const res = await fetch(`/api/patients/${patientId}/medical-history`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allergiesStatus: mhForm.allergiesStatus,
          allergies: mhForm.allergiesStatus === "KNOWN" ? splitTags(mhForm.allergiesText) : [],
          medicationsStatus: mhForm.medicationsStatus,
          medications: mhForm.medicationsStatus === "KNOWN" ? splitTags(mhForm.medicationsText) : [],
          chronicConditionsStatus: mhForm.chronicConditionsStatus,
          chronicConditions:
            mhForm.chronicConditionsStatus === "KNOWN" ? splitTags(mhForm.chronicConditionsText) : [],
          surgicalHistoryStatus: mhForm.surgicalHistoryStatus,
          surgicalHistory: mhForm.surgicalHistory || null,
          bleedingDisorder: mhForm.bleedingDisorder,
          smokingStatus: mhForm.smokingStatus,
          pregnancyStatus: mhForm.pregnancyStatus,
          previousMedicalHistory: mhForm.previousMedicalHistory || null,
          previousDentalHistory: mhForm.previousDentalHistory || null,
          otherClinicalNotes: mhForm.otherClinicalNotes || null,
          clinicalAlertBanner: mhForm.clinicalAlertBanner || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        toast.error(translateApiError(d?.error, t));
        return;
      }
      toast.success(t.medicalHistory.save);
      void loadPatient();
    } finally {
      setSavingMh(false);
    }
  };

  const handleSaveOdontogramRevision = async (payload: {
    snapshot: OdontogramSnapshot;
    clinicalContext: string;
  }) => {
    const res = await fetch(`/api/patients/${patientId}/odontogram`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        numberingSystem: "FDI",
        snapshot: payload.snapshot,
        clinicalContext: payload.clinicalContext || null,
        encounterId: searchParams.get("encounterId") || null,
      }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
      return;
    }
    toast.success(t.odontogram.saveRevision);
    await loadOdontogram();
  };

  const handleCreateNote = async (status: "DRAFT" | "FINALIZED") => {
    const res = await fetch(`/api/patients/${patientId}/clinical-notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...noteForm,
        encounterId: searchParams.get("encounterId") || null,
        status,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      toast.error(translateApiError(d.error, t));
      return;
    }
    toast.success(status === "FINALIZED" ? t.clinicalNotes.finalize : t.clinicalNotes.saveDraft);
    setNoteModalOpen(false);
    setNoteForm({
      chiefComplaint: "",
      clinicalFindings: "",
      assessment: "",
      proceduresPerformed: "",
      treatmentPlanSummary: "",
      followUpRecommendation: "",
      additionalNotes: "",
    });
    void loadPatient();
  };

  const handleFinalizeExistingNote = async (noteId: string) => {
    const res = await fetch(`/api/clinical-notes/${noteId}/finalize`, { method: "POST" });
    if (res.ok) {
      toast.success(t.clinicalNotes.finalize);
      void loadPatient();
    } else {
      const d = await res.json();
      toast.error(translateApiError(d.error, t));
    }
  };

  const handleAddAmendment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amendNoteId) return;
    const res = await fetch(`/api/clinical-notes/${amendNoteId}/amendments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: amendReason, amendmentText: amendText }),
    });
    if (res.ok) {
      toast.success(t.clinicalNotes.addAmendment);
      setAmendNoteId(null);
      setAmendReason("");
      setAmendText("");
      void loadPatient();
    } else {
      const d = await res.json();
      toast.error(translateApiError(d.error, t));
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/treatment-plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId,
        name: planName,
      }),
    });
    if (res.ok) {
      toast.success(t.treatmentPlans.createPlan);
      setPlanModalOpen(false);
      void loadPatient();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
    }
  };

  const handleAddTreatmentItem = async (e: React.FormEvent) => {
    e.preventDefault();
    let targetPlanId = itemModalPlanId;
    if (!targetPlanId || targetPlanId === "NEW") {
      // Create a plan automatically if none exists when triggered from Odontogram
      const existingPlan = patient?.treatmentPlans?.[0];
      if (existingPlan) {
        targetPlanId = existingPlan.id;
      } else {
        const planRes = await fetch("/api/treatment-plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ patientId, name: `${t.treatmentPlans.defaultPlanName} #1` }),
        });
        if (!planRes.ok) return;
        const planData = await planRes.json();
        targetPlanId = planData.treatmentPlan.id;
      }
    }

    const res = await fetch(`/api/treatment-plans/${targetPlanId}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: itemForm.serviceId || null,
        procedureName: itemForm.procedureName,
        toothFdi: itemForm.toothFdi || null,
        surfaces: itemForm.surfaces
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        unitPriceMinor: parseMajorToMinor(itemForm.priceMajor),
        discountMinor: parseMajorToMinor(itemForm.discountMajor),
        estimatedDurationMinutes: Number(itemForm.duration) || 30,
        stage: Number(itemForm.stage) || 1,
      }),
    });
    if (res.ok) {
      toast.success(t.treatmentPlans.addItem);
      setItemModalPlanId(null);
      setActiveTab("plans");
      void loadPatient();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
    }
  };

  const handleUpdateTreatmentItemStatus = async (itemId: string, status: string) => {
    const res = await fetch(`/api/treatment-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast.success(t.common.save);
      void loadPatient();
    }
  };

  const handleScheduleItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleItemId) return;
    const startDt = new Date(`${schedDate}T${schedTime}:00`);
    const res = await fetch(`/api/treatment-items/${scheduleItemId}/schedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dentistId: schedDentistId,
        chairId: schedChairId,
        startTime: startDt.toISOString(),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(translateApiError(d.error, t, t.calendar.conflictWarning));
      return;
    }
    toast.success(t.treatmentPlans.scheduleItem);
    setScheduleItemId(null);
    void loadPatient();
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) return;
    const fd = new FormData();
    fd.append("file", docFile);
    fd.append("patientId", patientId);
    fd.append("title", docTitle);
    fd.append("category", docCategory);
    if (docNotes) fd.append("notes", docNotes);

    const res = await fetch("/api/documents", { method: "POST", body: fd });
    const d = await res.json();
    if (!res.ok) {
      toast.error(translateApiError(d.error, t));
      return;
    }
    toast.success(t.documents.uploadDocument);
    setUploadOpen(false);
    setDocTitle("");
    setDocNotes("");
    setDocFile(null);
    void loadPatient();
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId,
        items: [
          {
            description: invDesc,
            quantity: 1,
            unitPriceMinor: parseMajorToMinor(invPriceMajor),
          },
        ],
      }),
    });
    if (res.ok) {
      toast.success(t.billing.createInvoice);
      setInvoiceModalOpen(false);
      setInvDesc("");
      void loadPatient();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payInvoiceId) return;
    const res = await fetch(`/api/invoices/${payInvoiceId}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amountMinor: parseMajorToMinor(payAmountMajor),
        method: payMethod,
        reference: payRef || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast.error(translateApiError(d.error, t));
      return;
    }
    toast.success(t.billing.recordPayment);
    setPayInvoiceId(null);
    void loadPatient();
  };

  const handleSavePatientEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/patients/${patientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      toast.success(t.common.save);
      setEditOpen(false);
      void loadPatient();
    } else {
      const d = await res.json().catch(() => null);
      toast.error(translateApiError(d?.error, t));
    }
  };

  const currency = user?.clinicCurrency || "BAM";
  const clinicTz = user?.clinicTimezone || "Europe/Sarajevo";
  const age = calculateAge(patient?.dateOfBirth);

  const visibleTabs: Array<{ id: TabId; label: string; allowed: boolean }> = [
    { id: "overview", label: t.patients.tabs.overview, allowed: true },
    { id: "medical", label: t.patients.tabs.medicalHistory, allowed: can("medical_history:read") },
    { id: "odontogram", label: t.patients.tabs.odontogram, allowed: can("odontogram:read") },
    { id: "clinical", label: t.patients.tabs.clinicalHistory, allowed: can("clinical_notes:read") },
    { id: "plans", label: t.patients.tabs.treatmentPlans, allowed: can("treatment_plans:read") },
    { id: "appointments", label: t.patients.tabs.appointments, allowed: can("appointments:read") },
    { id: "documents", label: t.patients.tabs.documents, allowed: can("documents:read") },
    { id: "billing", label: t.patients.tabs.billing, allowed: can("billing:read") },
  ];

  const totalBalanceMinor = (patient?.invoices || []).reduce(
    (s, inv) => s + (inv.status === "VOID" ? 0 : inv.balanceMinor),
    0,
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-4">
        {error && <ErrorState title={error} onRetry={loadPatient} retryLabel={t.common.retry} />}

        {loading || !patient ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            {/* Persistent Patient Header */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4 min-w-0">
                  <Avatar name={`${patient.firstName} ${patient.lastName}`} size="lg" />
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display text-2xl sm:text-[26px] font-medium tracking-[-0.02em] text-text-primary leading-tight">
                        {patient.firstName} {patient.lastName}
                      </h1>
                      <Badge tone="neutral">{patient.patientNumber}</Badge>
                      <StatusBadge
                        status={patient.status}
                        label={
                          t.statusLabels[patient.status as keyof typeof t.statusLabels] ||
                          patient.status
                        }
                      />
                      {age !== null && (
                        <span className="rounded-full bg-canvas border border-border-subtle px-2.5 py-0.5 text-[11px] font-medium text-text-muted tabular-nums">
                          {age} {t.patients.ageYears}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-text-secondary">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Phone className="h-3.5 w-3.5 text-text-muted shrink-0" />
                        {patient.phone}
                      </span>
                      {patient.email && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-text-muted shrink-0" />
                          {patient.email}
                        </span>
                      )}
                      {patient.city && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-text-muted shrink-0" />
                          {patient.city}
                        </span>
                      )}
                      {patient.assignedDentist && (
                        <span className="inline-flex items-center gap-1.5">
                          <Stethoscope className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span>
                            {t.patients.assignedDentist}:{" "}
                            <strong className="font-medium text-text-primary">
                              {patient.assignedDentist.fullName}
                            </strong>
                          </span>
                        </span>
                      )}
                    </div>
                    {can("medical_history:read") && patient.medicalHistory?.clinicalAlertBanner && (
                      <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger-subtle px-3 py-1 text-xs font-semibold text-danger">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{patient.medicalHistory.clinicalAlertBanner}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {can("patients:write") && (
                    <Button size="pill-sm" variant="secondary" onClick={() => setEditOpen(true)}>
                      <Edit3 className="h-3.5 w-3.5" />
                      {t.common.edit}
                    </Button>
                  )}
                  {can("appointments:write") && (
                    <Link href="/calendar?new=1">
                      <Button size="pill-sm" variant="secondary">
                        <Calendar className="h-3.5 w-3.5" />
                        {t.topbar.newAppointment}
                      </Button>
                    </Link>
                  )}
                  {can("clinical_notes:write") && (
                    <Button
                      size="pill-sm"
                      variant="primary"
                      onClick={() => {
                        setActiveTab("clinical");
                        setNoteModalOpen(true);
                      }}
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      {t.topbar.newClinicalEntry}
                    </Button>
                  )}
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="mt-5 border-t border-border pt-3.5">
                <div className="flex w-full sm:w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-surface-elevated/85 p-1">
                  {visibleTabs
                    .filter((tb) => tb.allowed)
                    .map((tb) => (
                      <button
                        key={tb.id}
                        type="button"
                        onClick={() => setActiveTab(tb.id)}
                        className={cn(
                          "min-h-[40px] sm:min-h-0 rounded-full px-3.5 py-2 sm:py-1.5 text-xs whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                          activeTab === tb.id
                            ? "bg-ink font-medium text-white shadow-card"
                            : "font-medium text-text-secondary hover:bg-surface hover:text-text-primary",
                        )}
                      >
                        {tb.label}
                      </button>
                    ))}
                </div>
              </div>
            </Card>

            {/* Tab 1: Overview */}
            {activeTab === "overview" && (
              <div className="grid gap-5 lg:grid-cols-12">
                <Card className="lg:col-span-4">
                  <CardHeader>
                    <CardTitle>{t.patients.tabs.overview}</CardTitle>
                    <SectionIconBadge icon={User} tone="primary" />
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="divide-y divide-border-subtle">
                      <div className="flex justify-between py-2.5 first:pt-0">
                        <span className="text-text-muted">{t.patients.dob}</span>
                        <span className="font-medium tabular-nums text-text-primary">
                          {formatClinicDate(patient.dateOfBirth, locale, clinicTz)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <span className="text-text-muted shrink-0">{t.patients.address}</span>
                        <span className="font-medium text-right text-text-primary">
                          {patient.address || "—"}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <span className="text-text-muted shrink-0">{t.patients.emergencyContact}</span>
                        <span className="font-medium text-right text-text-primary">
                          {patient.emergencyContactName || "—"}{" "}
                          {patient.emergencyContactPhone ? `(${patient.emergencyContactPhone})` : ""}
                        </span>
                      </div>
                    </div>
                    {can("billing:read") && (
                      <div className="flex items-center justify-between rounded-panel border border-oak/25 bg-oak-subtle/60 px-3.5 py-2.5">
                        <span className="text-text-secondary font-medium">{t.patients.balance}</span>
                        <span className="font-display text-base font-semibold tabular-nums text-warning">
                          {formatMoneyMinor(totalBalanceMinor, currency, locale)}
                        </span>
                      </div>
                    )}
                    {patient.administrativeNotes && (
                      <div className="rounded-panel border border-border-subtle bg-canvas/70 p-3 text-text-secondary">
                        {patient.administrativeNotes}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card className="lg:col-span-8">
                  <CardHeader>
                    <CardTitle>{t.patients.tabs.appointments}</CardTitle>
                    <SectionIconBadge icon={Calendar} tone="oak" />
                  </CardHeader>
                  <CardContent>
                    {patient.appointments.length === 0 ? (
                      <EmptyState icon={Calendar} title={t.common.noData} />
                    ) : (
                      <div className="space-y-2">
                        {patient.appointments.slice(0, 6).map((a) => (
                          <div
                            key={a.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-panel border border-border-subtle bg-canvas/50 px-4 py-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-text-primary">
                                {formatClinicDateTime(a.startTime, locale, clinicTz)} ·{" "}
                                {locale === "bs" ? a.service?.nameBs : a.service?.nameEn}
                              </p>
                              <p className="mt-0.5 text-text-muted">
                                {a.dentist.fullName} · {a.chair.name}
                              </p>
                            </div>
                            <AppointmentStatusBadge
                              status={a.status}
                              label={
                                t.appointmentStatuses[
                                  a.status as keyof typeof t.appointmentStatuses
                                ] || a.status
                              }
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Tab 2: Medical History */}
            {activeTab === "medical" && (
              <Card>
                <CardHeader className="flex-wrap gap-2">
                  <div className="min-w-0">
                    <CardTitle>{t.medicalHistory.title}</CardTitle>
                    <p className="mt-0.5 text-xs text-text-muted">{t.medicalHistory.subtitle}</p>
                  </div>
                  {patient.medicalHistory?.updatedBy && (
                    <Badge tone="neutral" className="max-w-full whitespace-normal sm:whitespace-nowrap text-left">
                      {t.medicalHistory.lastUpdatedBy}: {patient.medicalHistory.updatedBy.fullName} (
                      {formatClinicDateTime(patient.medicalHistory.updatedAt, locale, clinicTz)})
                    </Badge>
                  )}
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveMedicalHistory} className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="space-y-2 rounded-panel border border-border p-3">
                        <label className="block text-xs font-semibold text-text-primary">
                          {t.medicalHistory.allergies}
                        </label>
                        <Select
                          value={mhForm.allergiesStatus}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, allergiesStatus: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        >
                          <option value="NOT_ASSESSED">{t.medicalHistory.notAssessed}</option>
                          <option value="NONE_REPORTED">{t.medicalHistory.noneReported}</option>
                          <option value="KNOWN">{t.medicalHistory.known}</option>
                        </Select>
                        {mhForm.allergiesStatus === "KNOWN" && (
                          <Input
                            value={mhForm.allergiesText}
                            onChange={(e) =>
                              setMhForm({ ...mhForm, allergiesText: e.target.value })
                            }
                            placeholder={t.medicalHistory.allergiesPlaceholder}
                            disabled={!can("medical_history:write")}
                          />
                        )}
                      </div>

                      <div className="space-y-2 rounded-panel border border-border p-3">
                        <label className="block text-xs font-semibold text-text-primary">
                          {t.medicalHistory.medications}
                        </label>
                        <Select
                          value={mhForm.medicationsStatus}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, medicationsStatus: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        >
                          <option value="NOT_ASSESSED">{t.medicalHistory.notAssessed}</option>
                          <option value="NONE_REPORTED">{t.medicalHistory.noneReported}</option>
                          <option value="KNOWN">{t.medicalHistory.known}</option>
                        </Select>
                        {mhForm.medicationsStatus === "KNOWN" && (
                          <Input
                            value={mhForm.medicationsText}
                            onChange={(e) =>
                              setMhForm({ ...mhForm, medicationsText: e.target.value })
                            }
                            placeholder={t.medicalHistory.medicationsPlaceholder}
                            disabled={!can("medical_history:write")}
                          />
                        )}
                      </div>

                      <div className="space-y-2 rounded-panel border border-border p-3">
                        <label className="block text-xs font-semibold text-text-primary">
                          {t.medicalHistory.chronicConditions}
                        </label>
                        <Select
                          value={mhForm.chronicConditionsStatus}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, chronicConditionsStatus: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        >
                          <option value="NOT_ASSESSED">{t.medicalHistory.notAssessed}</option>
                          <option value="NONE_REPORTED">{t.medicalHistory.noneReported}</option>
                          <option value="KNOWN">{t.medicalHistory.known}</option>
                        </Select>
                        {mhForm.chronicConditionsStatus === "KNOWN" && (
                          <Input
                            value={mhForm.chronicConditionsText}
                            onChange={(e) =>
                              setMhForm({ ...mhForm, chronicConditionsText: e.target.value })
                            }
                            placeholder={t.medicalHistory.chronicPlaceholder}
                            disabled={!can("medical_history:write")}
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.surgicalHistory}
                        </label>
                        <Select
                          value={mhForm.surgicalHistoryStatus}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, surgicalHistoryStatus: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        >
                          <option value="NOT_ASSESSED">{t.medicalHistory.notAssessed}</option>
                          <option value="NONE_REPORTED">{t.medicalHistory.noneReported}</option>
                          <option value="KNOWN">{t.medicalHistory.known}</option>
                        </Select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.bleedingDisorder}
                        </label>
                        <Select
                          value={mhForm.bleedingDisorder}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, bleedingDisorder: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        >
                          <option value="NOT_ASSESSED">{t.medicalHistory.notAssessed}</option>
                          <option value="NONE_REPORTED">{t.medicalHistory.noneReported}</option>
                          <option value="KNOWN">{t.medicalHistory.known}</option>
                        </Select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.smokingStatus}
                        </label>
                        <Select
                          value={mhForm.smokingStatus}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, smokingStatus: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        >
                          <option value="not_assessed">{t.medicalHistory.notAssessed}</option>
                          <option value="never">{t.medicalHistory.smokingOptions.never}</option>
                          <option value="former">{t.medicalHistory.smokingOptions.former}</option>
                          <option value="current">{t.medicalHistory.smokingOptions.current}</option>
                        </Select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.pregnancyStatus}
                        </label>
                        <Select
                          value={mhForm.pregnancyStatus}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, pregnancyStatus: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        >
                          <option value="not_assessed">{t.medicalHistory.notAssessed}</option>
                          <option value="not_applicable">{t.medicalHistory.pregnancyOptions.not_applicable}</option>
                          <option value="not_pregnant">{t.medicalHistory.pregnancyOptions.not_pregnant}</option>
                          <option value="pregnant">{t.medicalHistory.pregnancyOptions.pregnant}</option>
                        </Select>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.previousMedical}
                        </label>
                        <Textarea
                          value={mhForm.previousMedicalHistory}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, previousMedicalHistory: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.previousDental}
                        </label>
                        <Textarea
                          value={mhForm.previousDentalHistory}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, previousDentalHistory: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.alertBanner}
                        </label>
                        <Input
                          value={mhForm.clinicalAlertBanner}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, clinicalAlertBanner: e.target.value })
                          }
                          placeholder={t.medicalHistory.alertPlaceholder}
                          disabled={!can("medical_history:write")}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-text-secondary">
                          {t.medicalHistory.otherNotes}
                        </label>
                        <Input
                          value={mhForm.otherClinicalNotes}
                          onChange={(e) =>
                            setMhForm({ ...mhForm, otherClinicalNotes: e.target.value })
                          }
                          disabled={!can("medical_history:write")}
                        />
                      </div>
                    </div>

                    {can("medical_history:write") && (
                      <div className="flex justify-end">
                        <Button type="submit" size="pill" disabled={savingMh}>
                          {savingMh ? t.common.loading : t.medicalHistory.save}
                        </Button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Tab 3: Interactive Odontogram */}
            {activeTab === "odontogram" && odontogramData && user?.clinicId && (
              <DentoraOdontogramAdapter
                clinicId={user.clinicId}
                patientId={patient.id}
                initialSnapshot={odontogramData.snapshot}
                revisions={odontogramData.revisions}
                canEdit={can("odontogram:write")}
                onSaveRevision={handleSaveOdontogramRevision}
                onAddPlannedProcedure={
                  can("treatment_plans:write")
                    ? (tooth) => {
                        setItemModalPlanId(patient.treatmentPlans?.[0]?.id ?? "NEW");
                        setItemForm({
                          serviceId: services[0]?.id ?? "",
                          procedureName: services[0]
                            ? locale === "bs"
                              ? services[0].nameBs
                              : services[0].nameEn
                            : "",
                          toothFdi: tooth || "",
                          surfaces: "",
                          priceMajor: services[0]
                            ? String(services[0].defaultPriceMinor / 100)
                            : "0",
                          discountMajor: "0",
                          duration: services[0]?.defaultDurationMinutes ?? 30,
                          stage: 1,
                        });
                      }
                    : undefined
                }
              />
            )}

            {/* Tab 4: Clinical History */}
            {activeTab === "clinical" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-text-primary">
                      {t.clinicalNotes.title}
                    </h2>
                    <p className="text-xs text-text-muted">{t.clinicalNotes.immutableHint}</p>
                  </div>
                  {can("clinical_notes:write") && (
                    <Button size="pill-sm" onClick={() => setNoteModalOpen(true)}>
                      <Plus className="h-4 w-4" />
                      {t.clinicalNotes.newNote}
                    </Button>
                  )}
                </div>

                {(patient.clinicalNotes || []).length === 0 ? (
                  <EmptyState icon={FileText} title={t.common.noData} />
                ) : (
                  <div className="space-y-3">
                    {(patient.clinicalNotes || []).map((note) => (
                      <Card key={note.id} className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                          <div className="flex items-center gap-2">
                            <StatusBadge
                              status={note.status}
                              label={
                                note.status === "FINALIZED"
                                  ? t.clinicalNotes.finalizedBadge
                                  : t.clinicalNotes.draftBadge
                              }
                            />
                            <span className="text-xs font-semibold tabular-nums text-text-primary">
                              {formatClinicDateTime(note.visitDate, locale, clinicTz)}
                            </span>
                            <span className="text-xs text-text-muted">· {note.author.fullName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {note.status === "DRAFT" && can("clinical_notes:finalize") && (
                              <Button
                                size="pill-sm"
                                variant="primary"
                                onClick={() => void handleFinalizeExistingNote(note.id)}
                              >
                                <Lock className="h-3.5 w-3.5" />
                                {t.clinicalNotes.finalize}
                              </Button>
                            )}
                            {note.status === "FINALIZED" && can("clinical_notes:finalize") && (
                              <Button
                                size="pill-sm"
                                variant="secondary"
                                onClick={() => setAmendNoteId(note.id)}
                              >
                                <Plus className="h-3.5 w-3.5" />
                                {t.clinicalNotes.addAmendment}
                              </Button>
                            )}
                          </div>
                        </div>

                        <div className="grid gap-3 md:grid-cols-2 text-xs">
                          {note.chiefComplaint && (
                            <div>
                              <span className="font-semibold text-text-secondary">
                                {t.clinicalNotes.chiefComplaint}:{" "}
                              </span>
                              <span>{note.chiefComplaint}</span>
                            </div>
                          )}
                          {note.assessment && (
                            <div>
                              <span className="font-semibold text-text-secondary">
                                {t.clinicalNotes.assessment}:{" "}
                              </span>
                              <span>{note.assessment}</span>
                            </div>
                          )}
                          {note.clinicalFindings && (
                            <div>
                              <span className="font-semibold text-text-secondary">
                                {t.clinicalNotes.clinicalFindings}:{" "}
                              </span>
                              <span>{note.clinicalFindings}</span>
                            </div>
                          )}
                          {note.proceduresPerformed && (
                            <div>
                              <span className="font-semibold text-text-secondary">
                                {t.clinicalNotes.proceduresPerformed}:{" "}
                              </span>
                              <span>{note.proceduresPerformed}</span>
                            </div>
                          )}
                        </div>

                        {note.amendments.length > 0 && (
                          <div className="space-y-1.5 rounded-control border border-warning/25 bg-warning-subtle/40 p-3 text-xs">
                            {note.amendments.map((am) => (
                              <div key={am.id}>
                                <p className="font-semibold text-text-primary">
                                  {t.clinicalNotes.amendmentBadge} ({formatClinicDateTime(am.createdAt, locale, clinicTz)} ·{" "}
                                  {am.author.fullName}): {am.reason}
                                </p>
                                <p className="text-text-secondary">{am.amendmentText}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 5: Treatment Plans */}
            {activeTab === "plans" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-text-primary">
                    {t.treatmentPlans.title}
                  </h2>
                  {can("treatment_plans:write") && (
                    <Button
                      size="pill-sm"
                      onClick={() => {
                        setPlanName(t.treatmentPlans.defaultPlanName);
                        setPlanModalOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      {t.treatmentPlans.createPlan}
                    </Button>
                  )}
                </div>

                {(patient.treatmentPlans || []).length === 0 ? (
                  <EmptyState icon={Stethoscope} title={t.common.noData} />
                ) : (
                  <div className="space-y-4">
                    {(patient.treatmentPlans || []).map((plan) => (
                      <Card key={plan.id}>
                        <CardHeader className="flex-wrap gap-2">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <CardTitle>{plan.name}</CardTitle>
                            <StatusBadge
                              status={plan.status}
                              label={
                                t.treatmentPlans.statuses[
                                  plan.status as keyof typeof t.treatmentPlans.statuses
                                ] || plan.status
                              }
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/patients/${patient.id}/treatment-plans/${plan.id}/print`}>
                              <Button size="pill-sm" variant="secondary">
                                <Printer className="h-3.5 w-3.5" />
                                {t.treatmentPlans.printPlan}
                              </Button>
                            </Link>
                            {can("treatment_plans:write") && (
                              <Button
                                size="pill-sm"
                                variant="primary"
                                onClick={() => {
                                  setItemModalPlanId(plan.id);
                                  setItemForm({
                                    serviceId: services[0]?.id ?? "",
                                    procedureName: services[0]
                                      ? locale === "bs"
                                        ? services[0].nameBs
                                        : services[0].nameEn
                                      : "",
                                    toothFdi: "",
                                    surfaces: "",
                                    priceMajor: services[0]
                                      ? String(services[0].defaultPriceMinor / 100)
                                      : "0",
                                    discountMajor: "0",
                                    duration: services[0]?.defaultDurationMinutes ?? 30,
                                    stage: 1,
                                  });
                                }}
                              >
                                <Plus className="h-3.5 w-3.5" />
                                {t.treatmentPlans.addItem}
                              </Button>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-panel bg-surface-elevated p-3 text-xs">
                            <div>
                              <span className="text-text-muted">{t.treatmentPlans.estimatedTotal}</span>
                              <p className="font-bold tabular-nums text-text-primary">
                                {formatMoneyMinor(plan.estimatedTotalMinor, currency, locale)}
                              </p>
                            </div>
                            <div>
                              <span className="text-text-muted">{t.treatmentPlans.completedValue}</span>
                              <p className="font-bold tabular-nums text-success">
                                {formatMoneyMinor(plan.completedValueMinor, currency, locale)}
                              </p>
                            </div>
                            <div>
                              <span className="text-text-muted">{t.treatmentPlans.remainingValue}</span>
                              <p className="font-bold tabular-nums text-primary">
                                {formatMoneyMinor(plan.remainingValueMinor, currency, locale)}
                              </p>
                            </div>
                          </div>

                          {/* Mobile Plan Items (< md) */}
                          <div className="md:hidden space-y-2">
                            {plan.items.map((item) => (
                              <div key={item.id} className="rounded-panel border border-border p-3 space-y-2 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-text-primary">{item.procedureName}</p>
                                    <p className="text-text-muted tabular-nums">
                                      {t.treatmentPlans.tooth}: {item.toothFdi || "—"}
                                      {item.surfaces.length > 0 ? ` (${item.surfaces.join("")})` : ""}
                                    </p>
                                  </div>
                                  <StatusBadge
                                    status={item.status}
                                    label={
                                      t.treatmentPlans.statuses[
                                        item.status as keyof typeof t.treatmentPlans.statuses
                                      ] || item.status
                                    }
                                  />
                                </div>
                                <div className="flex items-center justify-between gap-2 pt-1">
                                  <span className="font-bold tabular-nums">
                                    {formatMoneyMinor(item.totalMinor, currency, locale)}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {can("appointments:write") && item.status !== "COMPLETED" && (
                                      <Button
                                        size="sm"
                                        variant="subtle"
                                        onClick={() => setScheduleItemId(item.id)}
                                      >
                                        <Calendar className="h-3.5 w-3.5" />
                                        {t.treatmentPlans.scheduleItem}
                                      </Button>
                                    )}
                                    {can("treatment_plans:write") && item.status !== "COMPLETED" && (
                                      <Button
                                        size="sm"
                                        variant="secondary"
                                        aria-label={t.treatmentPlans.markCompleted}
                                        title={t.treatmentPlans.markCompleted}
                                        onClick={() =>
                                          void handleUpdateTreatmentItemStatus(item.id, "COMPLETED")
                                        }
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="max-md:hidden md:block overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-border text-[11px] text-text-muted">
                                <tr>
                                  <th className="py-2">{t.treatmentPlans.procedure}</th>
                                  <th className="py-2">{t.treatmentPlans.tooth}</th>
                                  <th className="py-2">{t.treatmentPlans.price}</th>
                                  <th className="py-2">{t.patients.status}</th>
                                  <th className="py-2 text-right">{t.common.actions}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border">
                                {plan.items.map((item) => (
                                  <tr key={item.id}>
                                    <td className="py-2 font-medium">{item.procedureName}</td>
                                    <td className="py-2 tabular-nums">
                                      {item.toothFdi || "—"}
                                      {item.surfaces.length > 0 ? ` (${item.surfaces.join("")})` : ""}
                                    </td>
                                    <td className="py-2 tabular-nums font-semibold">
                                      {formatMoneyMinor(item.totalMinor, currency, locale)}
                                    </td>
                                    <td className="py-2">
                                      <StatusBadge
                                        status={item.status}
                                        label={
                                          t.treatmentPlans.statuses[
                                            item.status as keyof typeof t.treatmentPlans.statuses
                                          ] || item.status
                                        }
                                      />
                                    </td>
                                    <td className="py-2 text-right space-x-1">
                                      {can("appointments:write") && item.status !== "COMPLETED" && (
                                        <Button
                                          size="sm"
                                          variant="subtle"
                                          onClick={() => setScheduleItemId(item.id)}
                                        >
                                          <Calendar className="h-3 w-3" />
                                          {t.treatmentPlans.scheduleItem}
                                        </Button>
                                      )}
                                      {can("treatment_plans:write") && item.status !== "COMPLETED" && (
                                        <Button
                                          size="sm"
                                          variant="secondary"
                                          aria-label={t.treatmentPlans.markCompleted}
                                          title={t.treatmentPlans.markCompleted}
                                          onClick={() =>
                                            void handleUpdateTreatmentItemStatus(item.id, "COMPLETED")
                                          }
                                        >
                                          <CheckCircle2 className="h-3 w-3" />
                                        </Button>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 6: Appointments */}
            {activeTab === "appointments" && (
              <Card>
                <CardHeader>
                  <CardTitle>{t.patients.tabs.appointments}</CardTitle>
                  {can("appointments:write") && (
                    <Link href="/calendar?new=1">
                      <Button size="pill-sm">
                        <Plus className="h-4 w-4" />
                        {t.calendar.newAppointment}
                      </Button>
                    </Link>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="divide-y divide-border">
                    {patient.appointments.map((a) => (
                      <div key={a.id} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <p className="font-semibold tabular-nums">
                            {formatClinicDateTime(a.startTime, locale, clinicTz)} ({a.durationMinutes} min)
                          </p>
                          <p className="text-text-muted">
                            {locale === "bs" ? a.service?.nameBs : a.service?.nameEn} ·{" "}
                            {a.dentist.fullName} · {a.chair.name}
                          </p>
                        </div>
                        <AppointmentStatusBadge
                          status={a.status}
                          label={
                            t.appointmentStatuses[
                              a.status as keyof typeof t.appointmentStatuses
                            ] || a.status
                          }
                        />
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Tab 7: Documents */}
            {activeTab === "documents" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-text-primary">
                      {t.documents.title}
                    </h2>
                    <p className="text-xs text-text-muted">{t.documents.privateStorageNote}</p>
                  </div>
                  {can("documents:write") && (
                    <Button size="pill-sm" onClick={() => setUploadOpen(true)}>
                      <Upload className="h-4 w-4" />
                      {t.documents.uploadDocument}
                    </Button>
                  )}
                </div>

                {(patient.documents || []).length === 0 ? (
                  <EmptyState icon={FolderOpen} title={t.common.noData} />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {(patient.documents || []).map((doc) => (
                      <Card key={doc.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <Badge tone="primary">
                            {t.documents.categories[
                              doc.category as keyof typeof t.documents.categories
                            ] || doc.category}
                          </Badge>
                          <span className="text-[11px] text-text-muted">
                            {Math.max(1, Math.round(doc.fileSize / 1024))} KB
                          </span>
                        </div>
                        <p className="font-semibold text-sm text-text-primary">{doc.title}</p>
                        <p className="text-[11px] tabular-nums text-text-muted">
                          {formatClinicDate(doc.createdAt, locale, clinicTz)} · {doc.uploadedBy.fullName}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Button
                            size="pill-sm"
                            variant="secondary"
                            onClick={() =>
                              setPreviewDoc({ id: doc.id, title: doc.title, mimeType: doc.mimeType })
                            }
                          >
                            <Eye className="h-3.5 w-3.5" />
                            {t.documents.preview}
                          </Button>
                          <a href={`/api/documents/${doc.id}/download`}>
                            <Button size="pill-sm" variant="subtle">
                              <Download className="h-3.5 w-3.5" />
                              {t.documents.download}
                            </Button>
                          </a>
                          {can("documents:delete") && (
                            <Button
                              size="icon-pill"
                              variant="ghost"
                              aria-label={t.documents.deleteDocument}
                              title={t.documents.deleteDocument}
                              onClick={async () => {
                                await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
                                void loadPatient();
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-danger" />
                            </Button>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 8: Billing */}
            {activeTab === "billing" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-text-primary">
                      {t.billing.title}
                    </h2>
                    <p className="text-xs text-text-muted">{t.billing.nonFiscalNotice}</p>
                  </div>
                  {can("billing:write") && (
                    <Button size="pill-sm" onClick={() => setInvoiceModalOpen(true)}>
                      <Plus className="h-4 w-4" />
                      {t.billing.createInvoice}
                    </Button>
                  )}
                </div>

                {(patient.invoices || []).length === 0 ? (
                  <EmptyState icon={CreditCard} title={t.common.noData} />
                ) : (
                  <div className="space-y-3">
                    {(patient.invoices || []).map((inv) => (
                      <Card key={inv.id} className="p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-display font-bold text-sm">{inv.invoiceNumber}</span>
                            <StatusBadge
                              status={inv.status}
                              label={
                                t.billing.statuses[
                                  inv.status as keyof typeof t.billing.statuses
                                ] || inv.status
                              }
                            />
                            <span className="text-xs tabular-nums text-text-muted">
                              {formatClinicDate(inv.issuedAt, locale, clinicTz)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/patients/${patient.id}/invoices/${inv.id}/print`}>
                              <Button size="pill-sm" variant="secondary">
                                <Printer className="h-3.5 w-3.5" />
                                {t.billing.printStatement}
                              </Button>
                            </Link>
                            {can("billing:write") && inv.balanceMinor > 0 && inv.status !== "VOID" && (
                              <Button
                                size="pill-sm"
                                variant="primary"
                                onClick={() => {
                                  setPayInvoiceId(inv.id);
                                  setPayAmountMajor(String(inv.balanceMinor / 100));
                                }}
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                {t.billing.recordPayment}
                              </Button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-control bg-surface-elevated p-2.5 text-xs">
                          <div>
                            <span className="text-text-muted">{t.billing.totalAmount}</span>
                            <p className="font-bold tabular-nums">
                              {formatMoneyMinor(inv.totalMinor, inv.currency, locale)}
                            </p>
                          </div>
                          <div>
                            <span className="text-text-muted">{t.billing.paidAmount}</span>
                            <p className="font-bold tabular-nums text-success">
                              {formatMoneyMinor(inv.paidMinor, inv.currency, locale)}
                            </p>
                          </div>
                          <div>
                            <span className="text-text-muted">{t.billing.balanceDue}</span>
                            <p className="font-bold tabular-nums text-warning">
                              {formatMoneyMinor(inv.balanceMinor, inv.currency, locale)}
                            </p>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Edit Patient Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={t.common.edit}>
        <form onSubmit={handleSavePatientEdit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.firstName} *
              </label>
              <Input
                required
                value={editForm.firstName}
                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.lastName} *
              </label>
              <Input
                required
                value={editForm.lastName}
                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.phone} *
              </label>
              <Input
                required
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.patients.email}
              </label>
              <Input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
          </div>
          <Input
            value={editForm.address}
            onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
            placeholder={t.patients.address}
          />
          <Input
            value={editForm.city}
            onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
            placeholder={t.patients.city}
          />
          <Textarea
            value={editForm.administrativeNotes}
            onChange={(e) => setEditForm({ ...editForm, administrativeNotes: e.target.value })}
            placeholder={t.patients.adminNotes}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* New Clinical Note Modal */}
      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={t.clinicalNotes.newNote}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.clinicalNotes.chiefComplaint}
            </label>
            <Input
              value={noteForm.chiefComplaint}
              onChange={(e) => setNoteForm({ ...noteForm, chiefComplaint: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.clinicalNotes.clinicalFindings}
            </label>
            <Textarea
              value={noteForm.clinicalFindings}
              onChange={(e) => setNoteForm({ ...noteForm, clinicalFindings: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.clinicalNotes.assessment}
              </label>
              <Textarea
                value={noteForm.assessment}
                onChange={(e) => setNoteForm({ ...noteForm, assessment: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.clinicalNotes.proceduresPerformed}
              </label>
              <Textarea
                value={noteForm.proceduresPerformed}
                onChange={(e) =>
                  setNoteForm({ ...noteForm, proceduresPerformed: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.clinicalNotes.followUp}
            </label>
            <Input
              value={noteForm.followUpRecommendation}
              onChange={(e) =>
                setNoteForm({ ...noteForm, followUpRecommendation: e.target.value })
              }
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNoteModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="button" variant="secondary" onClick={() => void handleCreateNote("DRAFT")}>
              {t.clinicalNotes.saveDraft}
            </Button>
            {can("clinical_notes:finalize") && (
              <Button type="button" variant="primary" onClick={() => void handleCreateNote("FINALIZED")}>
                <Lock className="h-3.5 w-3.5" />
                {t.clinicalNotes.finalize}
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Amendment Modal */}
      <Modal
        open={Boolean(amendNoteId)}
        onClose={() => setAmendNoteId(null)}
        title={t.clinicalNotes.addAmendment}
      >
        <form onSubmit={handleAddAmendment} className="space-y-3">
          <Input
            required
            placeholder={t.clinicalNotes.amendmentReason}
            value={amendReason}
            onChange={(e) => setAmendReason(e.target.value)}
          />
          <Textarea
            required
            placeholder={t.clinicalNotes.amendmentText}
            value={amendText}
            onChange={(e) => setAmendText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAmendNoteId(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* New Treatment Plan Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={t.treatmentPlans.createPlan}
      >
        <form onSubmit={handleCreatePlan} className="space-y-3">
          <Input
            required
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            placeholder={t.treatmentPlans.planName}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPlanModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Add Treatment Item Modal */}
      <Modal
        open={Boolean(itemModalPlanId)}
        onClose={() => setItemModalPlanId(null)}
        title={t.treatmentPlans.addItem}
      >
        <form onSubmit={handleAddTreatmentItem} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-secondary">
              {t.calendar.service}
            </label>
            <Select
              value={itemForm.serviceId}
              onChange={(e) => {
                const svc = services.find((s) => s.id === e.target.value);
                setItemForm({
                  ...itemForm,
                  serviceId: e.target.value,
                  procedureName: svc
                    ? locale === "bs"
                      ? svc.nameBs
                      : svc.nameEn
                    : itemForm.procedureName,
                  priceMajor: svc ? String(svc.defaultPriceMinor / 100) : itemForm.priceMajor,
                  duration: svc?.defaultDurationMinutes ?? itemForm.duration,
                });
              }}
            >
              <option value="">—</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {locale === "bs" ? s.nameBs : s.nameEn}
                </option>
              ))}
            </Select>
          </div>
          <Input
            required
            placeholder={t.treatmentPlans.procedure}
            value={itemForm.procedureName}
            onChange={(e) => setItemForm({ ...itemForm, procedureName: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Input
              placeholder={t.treatmentPlans.tooth}
              value={itemForm.toothFdi}
              onChange={(e) => setItemForm({ ...itemForm, toothFdi: e.target.value })}
            />
            <Input
              placeholder={t.treatmentPlans.surfaces}
              value={itemForm.surfaces}
              onChange={(e) => setItemForm({ ...itemForm, surfaces: e.target.value })}
            />
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder={t.treatmentPlans.price}
              value={itemForm.priceMajor}
              onChange={(e) => setItemForm({ ...itemForm, priceMajor: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setItemModalPlanId(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Schedule Treatment Item Modal */}
      <Modal
        open={Boolean(scheduleItemId)}
        onClose={() => setScheduleItemId(null)}
        title={t.treatmentPlans.scheduleItem}
      >
        <form onSubmit={handleScheduleItem} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.date}
              </label>
              <Input type="date" required value={schedDate} onChange={(e) => setSchedDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.startTime}
              </label>
              <Input type="time" required value={schedTime} onChange={(e) => setSchedTime(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.dentist}
              </label>
              <Select value={schedDentistId} onChange={(e) => setSchedDentistId(e.target.value)}>
                {dentists.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-text-secondary">
                {t.calendar.chair}
              </label>
              <Select value={schedChairId} onChange={(e) => setSchedChairId(e.target.value)}>
                {chairs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setScheduleItemId(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Document Upload Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title={t.documents.uploadDocument}>
        <form onSubmit={handleUploadDoc} className="space-y-3">
          <Input
            required
            placeholder={t.documents.docTitle}
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
          />
          <Select value={docCategory} onChange={(e) => setDocCategory(e.target.value)}>
            {Object.entries(t.documents.categories).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
          <input
            type="file"
            required
            accept="image/png,image/jpeg,image/webp,application/pdf"
            onChange={(e) => setDocFile(e.target.files?.[0] || null)}
            className="block w-full text-xs"
          />
          <Textarea
            placeholder={t.calendar.note}
            value={docNotes}
            onChange={(e) => setDocNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setUploadOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.title || ""}
        maxWidthClass="max-w-3xl"
      >
        {previewDoc && (
          <div className="space-y-3">
            {previewDoc.mimeType.startsWith("image/") ? (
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
            )}
          </div>
        )}
      </Modal>

      {/* Create Invoice Modal */}
      <Modal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title={t.billing.createInvoice}
      >
        <form onSubmit={handleCreateInvoice} className="space-y-3">
          <Input
            required
            placeholder={t.treatmentPlans.procedure}
            value={invDesc}
            onChange={(e) => setInvDesc(e.target.value)}
          />
          <Input
            type="number"
            step="0.01"
            min="0"
            required
            placeholder={`${t.billing.totalAmount} (${currency})`}
            value={invPriceMajor}
            onChange={(e) => setInvPriceMajor(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setInvoiceModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payInvoiceId)}
        onClose={() => setPayInvoiceId(null)}
        title={t.billing.recordPayment}
      >
        <form onSubmit={handleRecordPayment} className="space-y-3">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-text-secondary">
              {t.billing.amountLabel} ({currency})
            </label>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={payAmountMajor}
              onChange={(e) => setPayAmountMajor(e.target.value)}
            />
          </div>
          <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
            {Object.entries(t.billing.methods).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            placeholder={t.billing.reference}
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPayInvoiceId(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
