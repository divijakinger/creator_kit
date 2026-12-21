"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Upload, X } from "lucide-react";
import { useApp } from "./AppProvider";
import { computePaymentTimeline } from "@/lib/payment-logic";
import { formatINR, todayISO } from "@/lib/format";
import { PaymentMode } from "@/types/database";

export function RecordPaymentModal() {
  const {
    data,
    paymentModalOpen,
    paymentModalInvoiceId,
    closePaymentModal,
    recordPayment,
  } = useApp();

  const unpaidInvoices = useMemo(() => {
    return data.invoices.filter((inv) => {
      const tl = computePaymentTimeline(inv, data.payments);
      return tl.state !== "paid";
    });
  }, [data.invoices, data.payments]);

  const [invoiceId, setInvoiceId] = useState("");
  const [dateReceived, setDateReceived] = useState(todayISO());
  const [amount, setAmount] = useState("");
  const [tds, setTds] = useState("");
  const [mode, setMode] = useState<PaymentMode>("bank_transfer");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedInvoice = data.invoices.find((i) => i.id === invoiceId);
  const selectedBrand = selectedInvoice
    ? data.brands.find((b) => b.id === selectedInvoice.brand_id)
    : null;
  const timeline = selectedInvoice
    ? computePaymentTimeline(selectedInvoice, data.payments)
    : null;

  useEffect(() => {
    if (!paymentModalOpen) return;
    const defaultId = paymentModalInvoiceId || unpaidInvoices[0]?.id || "";
    setInvoiceId(defaultId);
    setDateReceived(todayISO());
    setReference("");
    setNotes("");
    setProofFile(null);
    const inv = data.invoices.find((i) => i.id === defaultId);
    if (inv) {
      const tl = computePaymentTimeline(inv, data.payments);
      const expectedTds =
        tl.totalTds === 0 && inv.tds_percent > 0
          ? Math.round((inv.subtotal * inv.tds_percent) / 100)
          : 0;
      const suggestedCash = Math.max(0, tl.remainingBalance - expectedTds);
      setAmount(String(suggestedCash));
      setTds(expectedTds > 0 ? String(expectedTds) : "");
    } else {
      setAmount("");
      setTds("");
    }
  }, [paymentModalOpen, paymentModalInvoiceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInvoiceChange = (nextId: string) => {
    setInvoiceId(nextId);
    const inv = data.invoices.find((i) => i.id === nextId);
    if (inv) {
      const tl = computePaymentTimeline(inv, data.payments);
      const expectedTds =
        tl.totalTds === 0 && inv.tds_percent > 0
          ? Math.round((inv.subtotal * inv.tds_percent) / 100)
          : 0;
      setAmount(String(Math.max(0, tl.remainingBalance - expectedTds)));
      setTds(expectedTds > 0 ? String(expectedTds) : "");
    }
  };

  if (!paymentModalOpen) return null;

  const amtNum = Number(amount) || 0;
  const tdsNum = Number(tds) || 0;
  const afterRemaining = timeline
    ? Math.max(0, timeline.remainingBalance - amtNum - tdsNum)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice || (amtNum <= 0 && tdsNum <= 0)) return;
    setSaving(true);
    try {
      await recordPayment(
        {
          invoice_id: selectedInvoice.id,
          collab_id: selectedInvoice.collab_id,
          date_received: dateReceived,
          amount_received: amtNum,
          tds_deducted: tdsNum,
          mode,
          reference: reference.trim(),
          notes: notes.trim(),
          proof_document_id: null,
        },
        proofFile
      );
      closePaymentModal();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      onClick={closePaymentModal}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface-raised p-5 shadow-2xl sm:rounded-3xl safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Record Payment</h2>
            <p className="text-xs text-ink-muted">Full or partial payment · Auto-updates status</p>
          </div>
          <button
            onClick={closePaymentModal}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-surface-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {unpaidInvoices.length === 0 && !paymentModalInvoiceId ? (
          <div className="rounded-2xl bg-surface-muted p-6 text-center">
            <p className="text-sm font-semibold">All invoices are paid!</p>
            <p className="mt-1 text-xs text-ink-muted">Create a new invoice before recording a payment.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-base">Invoice</label>
              <select
                value={invoiceId}
                onChange={(e) => handleInvoiceChange(e.target.value)}
                required
                className="input-base"
              >
                <option value="" disabled>
                  Select an invoice...
                </option>
                {data.invoices.map((inv) => {
                  const brand = data.brands.find((b) => b.id === inv.brand_id);
                  const tl = computePaymentTimeline(inv, data.payments);
                  return (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} — {brand?.name || "Brand"} (Bal: {formatINR(tl.remainingBalance)})
                    </option>
                  );
                })}
              </select>
            </div>

            {timeline && selectedInvoice && (
              <div className="rounded-2xl bg-surface-muted p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-ink-secondary">{selectedBrand?.name} · Total</span>
                  <span className="font-bold tabular">{formatINR(timeline.totalAmount)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-ink-secondary">Remaining Balance</span>
                  <span className="font-bold text-brand-600 dark:text-brand-400 tabular">
                    {formatINR(timeline.remainingBalance)}
                  </span>
                </div>
                {amtNum + tdsNum > 0 && (
                  <div className="mt-2 border-t border-line pt-2 flex items-center justify-between">
                    <span className="font-medium text-ink-secondary">After this payment</span>
                    <span
                      className={`font-bold tabular ${
                        afterRemaining <= 1
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {afterRemaining <= 1 ? "Marked PAID in full" : `${formatINR(afterRemaining)} left`}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-base">Amount Received (₹)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  placeholder="0"
                  className="input-base tabular font-semibold"
                />
              </div>
              <div>
                <label className="label-base">TDS Deducted (₹)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={tds}
                  onChange={(e) => setTds(e.target.value)}
                  placeholder="0"
                  className="input-base tabular"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-base">Date Received</label>
                <input
                  type="date"
                  value={dateReceived}
                  onChange={(e) => setDateReceived(e.target.value)}
                  required
                  className="input-base"
                />
              </div>
              <div>
                <label className="label-base">Payment Mode</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PaymentMode)}
                  className="input-base"
                >
                  <option value="bank_transfer">Bank Transfer (NEFT/IMPS)</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="label-base">UTR / Reference (Optional)</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. HDFCN2629381120"
                className="input-base font-mono text-xs"
              />
            </div>

            <div>
              <label className="label-base">Payment Proof (Optional)</label>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-line bg-surface-muted/60 px-3.5 py-3 text-xs font-medium text-ink-secondary hover:bg-surface-muted">
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {proofFile ? proofFile.name : "Upload screenshot or bank advice (PDF/image)"}
                </span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div>
              <label className="label-base">Notes (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. 50% advance or final settlement"
                className="input-base"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button type="button" onClick={closePaymentModal} className="btn-secondary flex-1">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary flex-1">
                {saving ? "Saving..." : afterRemaining <= 1 && amtNum + tdsNum > 0 ? "Save & Mark Paid" : "Save Payment"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
