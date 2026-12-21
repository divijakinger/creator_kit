"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Download,
  Edit3,
  FilePlus2,
  FileText,
  HandCoins,
  Mail,
  MessageCircle,
  Phone,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  ALL_STATUSES,
  DOCUMENT_TAG_LABELS,
  formatDeliverablesSummary,
  PAYMENT_MODE_LABELS,
  PAYMENT_TERMS_PRESETS,
  PLATFORM_LABELS,
  STATUS_CONFIG,
} from "@/lib/constants";
import { formatBytes, formatDateShort, formatINR } from "@/lib/format";
import { computePaymentTimeline, getInvoiceForCollab } from "@/lib/payment-logic";
import { PaymentCountdownBar } from "@/components/PaymentCountdownBar";
import { downloadInvoicePdf, getWhatsAppShareUrl } from "@/lib/pdf-generator";
import { getDocumentDownloadUrl } from "@/lib/reminders";
import { ClockStartMode, CollabStatus, DocumentTag } from "@/types/database";

export default function CollabDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const {
    data,
    updateCollab,
    deleteCollab,
    openPaymentModal,
    uploadDocument,
    deleteDocument,
  } = useApp();

  const collab = data.collabs.find((c) => c.id === params.id);
  const [uploadTag, setUploadTag] = useState<DocumentTag>("contract");
  const [uploading, setUploading] = useState(false);
  const [showInvoicePrompt, setShowInvoicePrompt] = useState(false);

  if (!collab) {
    return (
      <div className="card p-10 text-center">
        <p className="font-bold">Collaboration not found</p>
        <Link href="/collabs" className="btn-primary mt-4">
          Back to Collabs
        </Link>
      </div>
    );
  }

  const brand = data.brands.find((b) => b.id === collab.brand_id);
  const invoice = getInvoiceForCollab(collab.id, data.invoices);
  const timeline = computePaymentTimeline(invoice, data.payments, collab);
  const payments = invoice ? data.payments.filter((p) => p.invoice_id === invoice.id) : [];
  const documents = data.documents.filter((d) => d.collab_id === collab.id);
  const activities = data.activities.filter((a) => a.collab_id === collab.id);

  const handleStatusChange = async (nextStatus: CollabStatus) => {
    await updateCollab(collab.id, { status: nextStatus });
    if (nextStatus === "invoiced" && !invoice) {
      setShowInvoicePrompt(true);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await uploadDocument({
        file,
        tag: uploadTag,
        collabId: collab.id,
        brandId: collab.brand_id,
        invoiceId: invoice?.id || null,
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/collabs"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-raised hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <Link
              href={`/brands/${collab.brand_id}`}
              className="text-xs font-bold uppercase tracking-wider text-brand-600 hover:underline dark:text-brand-400"
            >
              {brand?.name || "Brand"}
            </Link>
            <h1 className="truncate text-xl font-extrabold tracking-tight sm:text-2xl">
              {collab.campaign_name}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/collabs/${collab.id}/edit`} className="btn-secondary !min-h-[40px] !px-3 text-xs">
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </Link>
          <button
            onClick={async () => {
              if (confirm("Delete this collab?")) {
                await deleteCollab(collab.id);
                router.push("/collabs");
              }
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-raised text-ink-muted hover:border-red-300 hover:text-red-600"
            aria-label="Delete collab"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Prompt when moved to Invoiced */}
      {showInvoicePrompt && !invoice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-800 dark:bg-brand-950/40">
          <div>
            <p className="text-sm font-bold text-brand-900 dark:text-brand-100">
              Moved to Invoiced — generate your PDF invoice now?
            </p>
            <p className="text-xs text-brand-700 dark:text-brand-300">
              Pre-fills {brand?.name}, deliverables, and {formatINR(collab.locked_fee)}.
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowInvoicePrompt(false)} className="btn-secondary !min-h-[38px] text-xs">
              Later
            </button>
            <Link href={`/invoices/new?collabId=${collab.id}`} className="btn-primary !min-h-[38px] text-xs">
              <FilePlus2 className="h-3.5 w-3.5" />
              Create Invoice
            </Link>
          </div>
        </div>
      )}

      {/* Primary CTA Banner: Fee + Invoice + Payment Countdown */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {collab.collab_type} · {PLATFORM_LABELS[collab.platform]}
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular text-ink">
                {collab.collab_type === "barter" ? "Barter Only" : formatINR(collab.locked_fee)}
              </p>
              {collab.barter_value ? (
                <p className="text-xs font-medium text-ink-secondary tabular">
                  Product value: {formatINR(collab.barter_value)}
                </p>
              ) : null}
              <p className="mt-2 text-sm font-medium text-ink-secondary">
                {formatDeliverablesSummary(collab.deliverables)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {invoice ? (
                <>
                  <Link href={`/invoices/${invoice.id}`} className="btn-secondary !min-h-[40px] text-xs">
                    <FileText className="h-3.5 w-3.5" />
                    {invoice.invoice_number}
                  </Link>
                  <button
                    onClick={() => downloadInvoicePdf(invoice, brand, data.profile)}
                    className="btn-secondary !min-h-[40px] text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </button>
                  {timeline.state !== "paid" && (
                    <button
                      onClick={() => openPaymentModal(invoice.id)}
                      className="btn-primary !min-h-[40px] text-xs"
                    >
                      <HandCoins className="h-3.5 w-3.5" />
                      Record Payment
                    </button>
                  )}
                </>
              ) : (
                <Link
                  href={`/invoices/new?collabId=${collab.id}`}
                  className="btn-primary !min-h-[44px]"
                >
                  <FilePlus2 className="h-4 w-4" />
                  Create Invoice (2 taps)
                </Link>
              )}
            </div>
          </div>

          <div className="border-t border-line pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Payment Timeline
              </p>
              <button
                onClick={() =>
                  updateCollab(collab.id, {
                    clock_start: (collab.clock_start === "invoice_date"
                      ? "go_live_date"
                      : "invoice_date") as ClockStartMode,
                  })
                }
                className="text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                Clock: {collab.clock_start === "go_live_date" ? "After Go-Live Date" : "From Invoice Date"} (switch)
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-ink-muted">Agreed terms:</span>
              {PAYMENT_TERMS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => updateCollab(collab.id, { payment_terms_days: preset })}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-semibold tabular transition ${
                    (collab.payment_terms_days ?? 30) === preset
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-surface-muted/60 text-ink-secondary hover:bg-surface-muted"
                  }`}
                >
                  {preset}d
                </button>
              ))}
              {!PAYMENT_TERMS_PRESETS.includes(collab.payment_terms_days ?? 30) && (
                <span className="rounded-lg bg-brand-100 px-2 py-1 text-[11px] font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 tabular">
                  {collab.payment_terms_days}d
                </span>
              )}
            </div>
            <PaymentCountdownBar timeline={timeline} />
          </div>
        </div>

        {/* Contact Card */}
        <div className="card p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Brand Contact</p>
          <div>
            <p className="text-base font-bold">{brand?.name}</p>
            <p className="text-sm text-ink-secondary">{brand?.contact_person || "No contact person"}</p>
            {brand?.email && <p className="mt-1 text-xs text-ink-muted truncate">{brand.email}</p>}
            {brand?.phone && <p className="text-xs text-ink-muted tabular">{brand.phone}</p>}
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <a
              href={brand?.phone ? `tel:${brand.phone}` : undefined}
              className={`btn-secondary !min-h-[40px] !px-2 text-xs ${!brand?.phone ? "opacity-40 pointer-events-none" : ""}`}
            >
              <Phone className="h-3.5 w-3.5" />
              Call
            </a>
            <a
              href={
                brand?.phone
                  ? getWhatsAppShareUrl(
                      brand.phone,
                      `Hi ${brand.contact_person || "team"}, following up on ${collab.campaign_name}!`
                    )
                  : undefined
              }
              target="_blank"
              rel="noreferrer"
              className={`btn-secondary !min-h-[40px] !px-2 text-xs ${!brand?.phone ? "opacity-40 pointer-events-none" : ""}`}
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
              WA
            </a>
            <a
              href={brand?.email ? `mailto:${brand.email}` : undefined}
              className={`btn-secondary !min-h-[40px] !px-2 text-xs ${!brand?.email ? "opacity-40 pointer-events-none" : ""}`}
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </a>
          </div>
        </div>
      </div>

      {/* Pipeline Status Stepper */}
      <div className="card p-5 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Pipeline Status</p>
        <div className="flex flex-wrap gap-2">
          {ALL_STATUSES.map((s) => {
            const active = collab.status === s;
            const meta = STATUS_CONFIG[s];
            return (
              <button
                key={s}
                onClick={() => handleStatusChange(s)}
                className={`rounded-full px-3.5 py-2 text-xs font-semibold transition border min-h-[38px] ${
                  active
                    ? "border-brand-600 bg-brand-600 text-white shadow-sm"
                    : "border-line bg-surface-muted/60 text-ink-secondary hover:bg-surface-muted"
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dates + Notes */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            Key Dates
          </p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <DateBox label="Locked" value={formatDateShort(collab.locked_date)} />
            <DateBox label="Content Due" value={formatDateShort(collab.content_due_date)} />
            <DateBox label="Go-Live" value={formatDateShort(collab.go_live_date)} />
          </div>
        </div>

        <div className="card p-5 space-y-2.5 text-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
            Rights, Revisions &amp; Notes
          </p>
          {collab.usage_rights && (
            <p className="text-xs text-ink-secondary">
              <strong className="text-ink">Usage rights:</strong> {collab.usage_rights}
            </p>
          )}
          {collab.revisions_notes && (
            <p className="text-xs text-ink-secondary">
              <strong className="text-ink">Revisions:</strong> {collab.revisions_notes}
            </p>
          )}
          {collab.notes ? (
            <p className="text-xs text-ink-secondary whitespace-pre-wrap">{collab.notes}</p>
          ) : (
            !collab.usage_rights &&
            !collab.revisions_notes && <p className="text-xs text-ink-muted">No notes added yet.</p>
          )}
        </div>
      </div>

      {/* Payments & Documents */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
              Payments ({payments.length})
            </p>
            {invoice && timeline.state !== "paid" && (
              <button
                onClick={() => openPaymentModal(invoice.id)}
                className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                + Record payment
              </button>
            )}
          </div>
          {payments.length === 0 ? (
            <p className="py-4 text-center text-xs text-ink-muted">No payments logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-line bg-surface-muted/40 p-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-ink tabular">
                      {formatINR(p.amount_received)}
                      {p.tds_deducted > 0 && (
                        <span className="font-normal text-ink-muted">
                          {" "}+ {formatINR(p.tds_deducted)} TDS
                        </span>
                      )}
                    </p>
                    <p className="text-ink-muted">
                      {formatDateShort(p.date_received)} · {PAYMENT_MODE_LABELS[p.mode]}
                      {p.reference ? ` · ${p.reference}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
              Documents ({documents.length})
            </p>
            <div className="flex items-center gap-1.5">
              <select
                value={uploadTag}
                onChange={(e) => setUploadTag(e.target.value as DocumentTag)}
                className="rounded-lg border border-line bg-surface-muted px-2 py-1 text-[11px] font-semibold"
              >
                {Object.entries(DOCUMENT_TAG_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-brand-700">
                <Upload className="h-3 w-3" />
                {uploading ? "..." : "Add"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>
          </div>

          {documents.length === 0 ? (
            <p className="py-4 text-center text-xs text-ink-muted">
              Attach contracts, briefs, deal chat screenshots or payment proofs.
            </p>
          ) : (
            <div className="space-y-2">
              {documents.map((doc) => {
                const tagMeta = DOCUMENT_TAG_LABELS[doc.tag];
                const url = getDocumentDownloadUrl(doc);
                return (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/40 p-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{doc.name}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tagMeta.color}`}>
                          {tagMeta.label}
                        </span>
                        <span className="text-[10px] text-ink-muted">{formatBytes(doc.size_bytes)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {url && (
                        <a
                          href={url}
                          download={doc.name}
                          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-raised"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        onClick={() => deleteDocument(doc.id)}
                        className="rounded-lg p-1.5 text-ink-muted hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Activity History */}
      <div className="card p-5 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Activity History</p>
        {activities.length === 0 ? (
          <p className="text-xs text-ink-muted">No activity recorded yet.</p>
        ) : (
          <div className="space-y-2.5">
            {activities.map((act) => (
              <div key={act.id} className="flex items-start gap-3 text-xs">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                <div>
                  <p className="font-semibold text-ink">{act.action}</p>
                  <p className="text-ink-muted">
                    {act.details ? `${act.details} · ` : ""}
                    {formatDateShort(act.created_at)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DateBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-muted p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="mt-1 text-xs font-bold text-ink tabular">{value}</p>
    </div>
  );
}
