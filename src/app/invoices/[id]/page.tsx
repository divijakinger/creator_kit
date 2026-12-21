"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  HandCoins,
  Mail,
  MessageCircle,
  Share2,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { computePaymentTimeline } from "@/lib/payment-logic";
import { formatDateShort, formatINR } from "@/lib/format";
import { PAYMENT_MODE_LABELS } from "@/lib/constants";
import {
  downloadInvoicePdf,
  getEmailShareUrl,
  getWhatsAppShareUrl,
  shareInvoicePdf,
} from "@/lib/pdf-generator";
import { renderReminderTemplate } from "@/lib/reminders";
import { PaymentCountdownBar } from "@/components/PaymentCountdownBar";
import { InvoicePaperPreview } from "@/components/InvoicePaperPreview";

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data, updateInvoice, deleteInvoice, deletePayment, openPaymentModal, toast } = useApp();
  const [sharing, setSharing] = useState(false);

  const invoice = data.invoices.find((i) => i.id === params.id);
  if (!invoice) {
    return (
      <div className="card p-10 text-center">
        <p className="font-bold">Invoice not found</p>
        <Link href="/invoices" className="btn-primary mt-4">
          Back to Invoices
        </Link>
      </div>
    );
  }

  const brand = data.brands.find((b) => b.id === invoice.brand_id);
  const collab = invoice.collab_id ? data.collabs.find((c) => c.id === invoice.collab_id) : null;
  const timeline = computePaymentTimeline(invoice, data.payments, collab);
  const payments = data.payments.filter((p) => p.invoice_id === invoice.id);

  const reminderMsg = renderReminderTemplate(data.profile.reminder_template, {
    contact: brand?.contact_person || brand?.name || "team",
    brand: brand?.name || "",
    invoice_no: invoice.invoice_number,
    amount: formatINR(timeline.remainingBalance > 0 ? timeline.remainingBalance : invoice.total_amount),
    campaign: collab?.campaign_name || invoice.invoice_number,
    due_date: formatDateShort(timeline.dueDate),
    status_text: timeline.countdownText,
    upi: data.profile.upi_id || "bank transfer details attached",
    creator_name: data.profile.full_name || data.profile.business_name,
  });

  const handleSharePdf = async () => {
    setSharing(true);
    try {
      const result = await shareInvoicePdf(invoice, brand, data.profile);
      if (result === "downloaded") {
        toast("PDF downloaded (share sheet not supported in this browser).", "info");
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/invoices"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-raised hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <p className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400">
              {invoice.invoice_number}
            </p>
            <h1 className="truncate text-xl font-extrabold tracking-tight sm:text-2xl">
              {brand?.name || "Brand"} — {formatINR(invoice.total_amount)}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/invoices/new?duplicateId=${invoice.id}`}
            className="btn-secondary !min-h-[40px] !px-3 text-xs"
          >
            <Copy className="h-3.5 w-3.5" />
            Duplicate
          </Link>
          <button
            onClick={async () => {
              if (confirm("Delete this invoice?")) {
                await deleteInvoice(invoice.id);
                router.push("/invoices");
              }
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-raised text-ink-muted hover:border-red-300 hover:text-red-600"
            aria-label="Delete invoice"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Actions Row */}
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
        <button
          onClick={() => downloadInvoicePdf(invoice, brand, data.profile)}
          className="btn-primary text-xs sm:text-sm"
        >
          <Download className="h-4 w-4" />
          Download PDF
        </button>
        <button
          onClick={handleSharePdf}
          disabled={sharing}
          className="btn-secondary text-xs sm:text-sm"
        >
          <Share2 className="h-4 w-4" />
          {sharing ? "Preparing..." : "Share PDF"}
        </button>
        <a
          href={getWhatsAppShareUrl(brand?.phone, reminderMsg)}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary text-xs sm:text-sm"
        >
          <MessageCircle className="h-4 w-4 text-emerald-600" />
          WhatsApp
        </a>
        <a
          href={getEmailShareUrl(
            brand?.email,
            `Invoice ${invoice.invoice_number} — ${data.profile.business_name || data.profile.full_name}`,
            reminderMsg
          )}
          className="btn-secondary text-xs sm:text-sm"
        >
          <Mail className="h-4 w-4" />
          Email
        </a>
        {timeline.state !== "paid" && (
          <button
            onClick={() => openPaymentModal(invoice.id)}
            className="btn-secondary text-xs sm:text-sm !border-emerald-300 !text-emerald-700 dark:!border-emerald-800 dark:!text-emerald-300 col-span-2 sm:col-span-1"
          >
            <HandCoins className="h-4 w-4" />
            Record Payment
          </button>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Countdown & Payments */}
        <div className="space-y-4 xl:col-span-5">
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Payment Status
              </p>
              {invoice.status === "draft" && (
                <button
                  onClick={() =>
                    updateInvoice(invoice.id, { status: "sent", sent_at: new Date().toISOString() })
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Sent
                </button>
              )}
            </div>
            <PaymentCountdownBar timeline={timeline} />
            {collab && (
              <Link
                href={`/collabs/${collab.id}`}
                className="block rounded-xl bg-surface-muted px-3 py-2 text-xs font-medium text-ink-secondary hover:text-brand-600"
              >
                Linked Collab: <strong className="text-ink">{collab.campaign_name}</strong>
              </Link>
            )}
          </div>

          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Payments Recorded ({payments.length})
              </p>
              {timeline.state !== "paid" && (
                <button
                  onClick={() => openPaymentModal(invoice.id)}
                  className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  + Add
                </button>
              )}
            </div>
            {payments.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">No payments received yet.</p>
            ) : (
              <div className="space-y-2.5">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/40 p-3 text-xs"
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
                    <button
                      onClick={() => deletePayment(p.id)}
                      className="p-1.5 text-ink-muted hover:text-red-600"
                      aria-label="Delete payment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Paper Preview */}
        <div className="xl:col-span-7">
          <InvoicePaperPreview invoice={invoice} brand={brand} profile={data.profile} />
        </div>
      </div>
    </div>
  );
}
