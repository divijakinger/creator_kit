"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { DELIVERABLE_LABELS, PAYMENT_TERMS_PRESETS } from "@/lib/constants";
import { generateId, todayISO } from "@/lib/format";
import { computeDueDate } from "@/lib/payment-logic";
import { InvoiceLineItem } from "@/types/database";
import { InvoicePaperPreview } from "@/components/InvoicePaperPreview";

function NewInvoiceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const collabIdParam = searchParams.get("collabId");
  const duplicateIdParam = searchParams.get("duplicateId");

  const { data, previewNextInvoiceNumber, createInvoice } = useApp();

  const sourceDup = duplicateIdParam
    ? data.invoices.find((i) => i.id === duplicateIdParam)
    : undefined;
  const sourceCollab = collabIdParam
    ? data.collabs.find((c) => c.id === collabIdParam)
    : sourceDup?.collab_id
    ? data.collabs.find((c) => c.id === sourceDup.collab_id)
    : undefined;

  const initialBrandId =
    sourceDup?.brand_id || sourceCollab?.brand_id || data.brands[0]?.id || "";

  const buildInitialItems = (): InvoiceLineItem[] => {
    if (sourceDup?.line_items?.length) {
      return sourceDup.line_items.map((li) => ({ ...li, id: generateId() }));
    }
    if (sourceCollab) {
      const summary = sourceCollab.deliverables
        .map((d) => {
          const meta = DELIVERABLE_LABELS[d.type];
          return `${d.quantity} ${d.quantity === 1 ? meta.singular : meta.plural}`;
        })
        .join(" + ");
      return [
        {
          id: generateId(),
          description: `${sourceCollab.campaign_name}${summary ? ` — ${summary}` : ""}`,
          quantity: 1,
          rate: sourceCollab.locked_fee || 0,
          amount: sourceCollab.locked_fee || 0,
        },
      ];
    }
    return [
      {
        id: generateId(),
        description: "Instagram Collaboration Deliverable",
        quantity: 1,
        rate: 0,
        amount: 0,
      },
    ];
  };

  const [collabId, setCollabId] = useState(sourceCollab?.id || "");
  const [brandId, setBrandId] = useState(initialBrandId);
  const [invoiceNumber, setInvoiceNumber] = useState(previewNextInvoiceNumber());
  const [invoiceDate, setInvoiceDate] = useState(todayISO());
  const initialTerms =
    sourceDup?.payment_terms_days ??
    sourceCollab?.payment_terms_days ??
    data.profile.default_payment_terms ??
    30;
  const [termsDays, setTermsDays] = useState(initialTerms);
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>(buildInitialItems);
  const [gstEnabled, setGstEnabled] = useState(
    sourceDup ? sourceDup.gst_enabled : Boolean(data.profile.default_gst_enabled)
  );
  const [gstRate, setGstRate] = useState(
    sourceDup ? sourceDup.gst_rate : Number(data.profile.default_gst_rate || 18)
  );
  const [tdsPercent, setTdsPercent] = useState(sourceDup ? sourceDup.tds_percent : 0);
  const [notes, setNotes] = useState(
    sourceDup?.notes || "Thank you for collaborating! Please share UTR once payment is initiated."
  );
  const [termsText, setTermsText] = useState(
    sourceDup?.terms_text ||
      `Payment due within ${initialTerms} days of ${
        sourceCollab?.clock_start === "go_live_date" ? "go-live date" : "invoice date"
      }.`
  );
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedBrand = data.brands.find((b) => b.id === brandId);
  const dueDate = useMemo(() => computeDueDate(invoiceDate, termsDays), [invoiceDate, termsDays]);

  const subtotal = useMemo(
    () => lineItems.reduce((sum, li) => sum + Number(li.quantity || 0) * Number(li.rate || 0), 0),
    [lineItems]
  );
  const gstAmount = gstEnabled ? Math.round(((subtotal * gstRate) / 100) * 100) / 100 : 0;
  const totalAmount = Math.round((subtotal + gstAmount) * 100) / 100;
  const tdsExpected = tdsPercent > 0 ? Math.round(((subtotal * tdsPercent) / 100) * 100) / 100 : 0;
  const netPayable = Math.max(0, Math.round((totalAmount - tdsExpected) * 100) / 100);

  const handleCollabSelect = (nextCollabId: string) => {
    setCollabId(nextCollabId);
    const c = data.collabs.find((x) => x.id === nextCollabId);
    if (!c) return;
    setBrandId(c.brand_id);
    const nextTerms = c.payment_terms_days ?? data.profile.default_payment_terms ?? 30;
    setTermsDays(nextTerms);
    setTermsText(
      `Payment due within ${nextTerms} days of ${
        c.clock_start === "go_live_date" ? "go-live date" : "invoice date"
      }.`
    );
    const summary = c.deliverables
      .map((d) => {
        const meta = DELIVERABLE_LABELS[d.type];
        return `${d.quantity} ${d.quantity === 1 ? meta.singular : meta.plural}`;
      })
      .join(" + ");
    setLineItems([
      {
        id: generateId(),
        description: `${c.campaign_name}${summary ? ` — ${summary}` : ""}`,
        quantity: 1,
        rate: c.locked_fee || 0,
        amount: c.locked_fee || 0,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setLineItems((prev) =>
      prev.map((li) => {
        if (li.id !== id) return li;
        const next = { ...li, ...patch };
        next.amount = Math.round(Number(next.quantity || 0) * Number(next.rate || 0) * 100) / 100;
        return next;
      })
    );
  };

  const previewInvoice = {
    collab_id: collabId || null,
    brand_id: brandId,
    invoice_number: invoiceNumber,
    invoice_date: invoiceDate,
    due_date: dueDate,
    payment_terms_days: termsDays,
    line_items: lineItems,
    subtotal,
    gst_enabled: gstEnabled,
    gst_rate: gstRate,
    gst_amount: gstAmount,
    total_amount: totalAmount,
    tds_percent: tdsPercent,
    tds_expected_amount: tdsExpected,
    net_payable: netPayable,
    bank_snapshot: {
      bank_name: data.profile.bank_name,
      bank_account_name: data.profile.bank_account_name,
      bank_account_number: data.profile.bank_account_number,
      bank_ifsc: data.profile.bank_ifsc,
      upi_id: data.profile.upi_id,
      pan: data.profile.pan,
      gstin: data.profile.gstin,
    },
    notes,
    terms_text: termsText,
    status: "sent" as const,
    pdf_path: null,
    sent_at: new Date().toISOString(),
  };

  const handleSave = async (status: "draft" | "sent") => {
    if (!brandId || !invoiceNumber.trim()) return;
    setSaving(true);
    try {
      const created = await createInvoice({
        ...previewInvoice,
        status,
        sent_at: status === "sent" ? new Date().toISOString() : null,
      });
      router.push(`/invoices/${created.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href={collabId ? `/collabs/${collabId}` : "/invoices"}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-raised hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              {sourceDup ? "Duplicate Invoice" : "Create Invoice"}
            </h1>
            <p className="text-xs text-ink-muted">Auto-numbered · Edit anything before saving</p>
          </div>
        </div>
        <button
          onClick={() => setShowMobilePreview((v) => !v)}
          className="btn-secondary !min-h-[40px] text-xs xl:hidden"
        >
          <Eye className="h-3.5 w-3.5" />
          {showMobilePreview ? "Edit Form" : "Preview PDF"}
        </button>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Form */}
        <div className={`space-y-4 xl:col-span-6 ${showMobilePreview ? "hidden xl:block" : ""}`}>
          <div className="card p-5 space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-base">Link Collab (Optional)</label>
                <select
                  value={collabId}
                  onChange={(e) => handleCollabSelect(e.target.value)}
                  className="input-base"
                >
                  <option value="">Standalone invoice</option>
                  {data.collabs.map((c) => {
                    const b = data.brands.find((br) => br.id === c.brand_id);
                    return (
                      <option key={c.id} value={c.id}>
                        {b?.name} — {c.campaign_name}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="label-base">Brand</label>
                <select
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  required
                  className="input-base"
                >
                  {data.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label-base">Invoice Number</label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="input-base font-mono font-bold"
                />
              </div>
              <div>
                <label className="label-base">Invoice Date</label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="input-base"
                />
              </div>
            </div>

            <div>
              <label className="label-base">Payment Terms (Days) → Due {dueDate}</label>
              <div className="flex flex-wrap items-center gap-2">
                {PAYMENT_TERMS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setTermsDays(preset);
                      setTermsText(`Payment due within ${preset} days of invoice date.`);
                    }}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold min-h-[40px] ${
                      termsDays === preset
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-line bg-surface-muted/60 text-ink-secondary"
                    }`}
                  >
                    {preset}d
                  </button>
                ))}
                <input
                  type="number"
                  min="0"
                  value={termsDays}
                  onChange={(e) => setTermsDays(Number(e.target.value) || 0)}
                  className="input-base w-24 !min-h-[40px] tabular"
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-secondary">
                Line Items
              </p>
              <button
                type="button"
                onClick={() =>
                  setLineItems((prev) => [
                    ...prev,
                    { id: generateId(), description: "", quantity: 1, rate: 0, amount: 0 },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400"
              >
                <Plus className="h-3.5 w-3.5" />
                Add line
              </button>
            </div>
            {lineItems.map((li) => (
              <div key={li.id} className="space-y-2 rounded-2xl border border-line bg-surface-muted/40 p-3">
                <input
                  type="text"
                  value={li.description}
                  onChange={(e) => updateItem(li.id, { description: e.target.value })}
                  placeholder="Deliverable description"
                  className="input-base"
                />
                <div className="grid grid-cols-3 gap-2 items-center">
                  <div>
                    <label className="text-[10px] font-semibold uppercase text-ink-muted">Qty</label>
                    <input
                      type="number"
                      min="1"
                      value={li.quantity}
                      onChange={(e) => updateItem(li.id, { quantity: Number(e.target.value) || 1 })}
                      className="input-base tabular"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase text-ink-muted">Rate (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={li.rate}
                      onChange={(e) => updateItem(li.id, { rate: Number(e.target.value) || 0 })}
                      className="input-base tabular"
                    />
                  </div>
                  <div className="flex items-end justify-between gap-1 pt-4">
                    <span className="text-sm font-bold tabular text-ink">
                      ₹{li.amount.toLocaleString("en-IN")}
                    </span>
                    {lineItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLineItems((prev) => prev.filter((x) => x.id !== li.id))}
                        className="p-1.5 text-ink-muted hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* GST & TDS */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">Include GST</p>
                <p className="text-xs text-ink-muted">Default off — toggle on for GST invoices</p>
              </div>
              <button
                type="button"
                onClick={() => setGstEnabled((v) => !v)}
                className={`relative h-7 w-12 rounded-full transition ${
                  gstEnabled ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                    gstEnabled ? "left-6" : "left-1"
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {gstEnabled && (
                <div>
                  <label className="label-base">GST Rate (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    value={gstRate}
                    onChange={(e) => setGstRate(Number(e.target.value) || 0)}
                    className="input-base tabular"
                  />
                </div>
              )}
              <div>
                <label className="label-base">Expected TDS (%)</label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={tdsPercent}
                  onChange={(e) => setTdsPercent(Number(e.target.value) || 0)}
                  placeholder="e.g. 10"
                  className="input-base tabular"
                />
              </div>
            </div>

            <div>
              <label className="label-base">Notes on Invoice</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-base !min-h-[72px]"
              />
            </div>
            <div>
              <label className="label-base">Payment Terms Text</label>
              <input
                type="text"
                value={termsText}
                onChange={(e) => setTermsText(e.target.value)}
                className="input-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => handleSave("draft")}
              disabled={saving}
              className="btn-secondary"
            >
              Save Draft
            </button>
            <button
              onClick={() => handleSave("sent")}
              disabled={saving}
              className="btn-primary"
            >
              {saving ? "Saving..." : "Save & Finalize"}
            </button>
          </div>
        </div>

        {/* Live Preview */}
        <div className={`xl:col-span-6 ${showMobilePreview ? "block" : "hidden xl:block"}`}>
          <div className="xl:sticky xl:top-20 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
              Live PDF Preview
            </p>
            <InvoicePaperPreview
              invoice={previewInvoice}
              brand={selectedBrand}
              profile={data.profile}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NewInvoicePage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-ink-muted">Loading invoice builder...</div>}>
      <NewInvoiceInner />
    </Suspense>
  );
}
