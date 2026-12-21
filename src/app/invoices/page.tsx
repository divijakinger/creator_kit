"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Download, HandCoins, Plus, ReceiptIndianRupee, Search } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { computePaymentTimeline } from "@/lib/payment-logic";
import { formatDateShort, formatINR } from "@/lib/format";
import { downloadInvoicePdf } from "@/lib/pdf-generator";
import { PaymentCountdownBar } from "@/components/PaymentCountdownBar";
import { EmptyState } from "@/components/EmptyState";

export default function InvoicesPage() {
  const { data, openPaymentModal } = useApp();
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<string>("all");

  const enriched = useMemo(() => {
    return data.invoices
      .map((inv) => {
        const brand = data.brands.find((b) => b.id === inv.brand_id);
        const collab = inv.collab_id ? data.collabs.find((c) => c.id === inv.collab_id) : null;
        const timeline = computePaymentTimeline(inv, data.payments, collab);
        return { inv, brand, collab, timeline };
      })
      .sort((a, b) => {
        // Overdue first, then due soon, then on track, then paid
        const rank = (state: string, overdue: boolean) => {
          if (state === "overdue" || (state === "partially_paid" && overdue)) return 0;
          if (state === "due_soon") return 1;
          if (state === "partially_paid") return 2;
          if (state === "on_track") return 3;
          return 4;
        };
        const r = rank(a.timeline.state, a.timeline.isOverdue) - rank(b.timeline.state, b.timeline.isOverdue);
        if (r !== 0) return r;
        return a.timeline.daysRemaining - b.timeline.daysRemaining;
      });
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ inv, brand, collab, timeline }) => {
      if (stateFilter === "overdue" && !timeline.isOverdue) return false;
      if (stateFilter === "due_soon" && !timeline.isDueSoon) return false;
      if (stateFilter === "on_track" && timeline.state !== "on_track") return false;
      if (stateFilter === "partially_paid" && timeline.state !== "partially_paid") return false;
      if (stateFilter === "paid" && timeline.state !== "paid") return false;
      if (stateFilter === "draft" && inv.status !== "draft") return false;
      if (q) {
        const hay = `${inv.invoice_number} ${brand?.name || ""} ${collab?.campaign_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, search, stateFilter]);

  const totals = useMemo(() => {
    let outstanding = 0;
    let overdue = 0;
    let paid = 0;
    for (const x of enriched) {
      if (x.timeline.state === "paid") paid += x.timeline.totalAmount;
      else {
        outstanding += x.timeline.remainingBalance;
        if (x.timeline.isOverdue) overdue += x.timeline.remainingBalance;
      }
    }
    return { outstanding, overdue, paid };
  }, [enriched]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Invoices</h1>
          <p className="text-xs text-ink-muted tabular">
            {data.invoices.length} invoices · Next: <span className="font-mono font-semibold">{data.profile.invoice_prefix}-{new Date().getFullYear()}-{String(data.profile.next_invoice_seq).padStart(3, "0")}</span>
          </p>
        </div>
        <Link href="/invoices/new" className="btn-primary !min-h-[40px] !px-3.5 text-xs sm:text-sm">
          <Plus className="h-4 w-4" />
          New Invoice
        </Link>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="card p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">Outstanding</p>
          <p className="mt-1 text-base font-extrabold tabular sm:text-xl">{formatINR(totals.outstanding)}</p>
        </div>
        <div className="card p-3.5 border-red-200 dark:border-red-900/40">
          <p className="text-[10px] font-bold uppercase tracking-wide text-red-600 dark:text-red-400">Overdue</p>
          <p className="mt-1 text-base font-extrabold text-red-600 dark:text-red-400 tabular sm:text-xl">
            {formatINR(totals.overdue)}
          </p>
        </div>
        <div className="card p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400">Collected</p>
          <p className="mt-1 text-base font-extrabold text-blue-600 dark:text-blue-400 tabular sm:text-xl">
            {formatINR(totals.paid)}
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, brand, or campaign..."
            className="input-base pl-10"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: "all", label: "All" },
            { id: "overdue", label: "Overdue" },
            { id: "due_soon", label: "Due Soon" },
            { id: "on_track", label: "On Track" },
            { id: "partially_paid", label: "Partially Paid" },
            { id: "paid", label: "Paid" },
            { id: "draft", label: "Drafts" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setStateFilter(f.id)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                stateFilter === f.id
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-line bg-surface-raised text-ink-secondary hover:bg-surface-muted"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptIndianRupee className="h-5 w-5" />}
          title="No invoices match"
          description="Create your first professional PDF invoice from any collab."
          actionLabel="Create Invoice"
          actionHref="/invoices/new"
        />
      ) : (
        <div className="space-y-3">
          {filtered.map(({ inv, brand, collab, timeline }) => (
            <div key={inv.id} className="card p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/invoices/${inv.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400">
                      {inv.invoice_number}
                    </span>
                    {inv.status === "draft" && (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                        DRAFT
                      </span>
                    )}
                  </div>
                  <h3 className="mt-0.5 truncate text-base font-bold text-ink hover:text-brand-600">
                    {brand?.name || "Brand"}
                    {collab ? ` · ${collab.campaign_name}` : ""}
                  </h3>
                  <p className="text-xs text-ink-muted tabular">
                    Issued {formatDateShort(inv.invoice_date)} · Net {inv.payment_terms_days} days
                  </p>
                </Link>
                <div className="text-right shrink-0">
                  <p className="text-lg font-extrabold tabular text-ink">
                    {formatINR(inv.total_amount)}
                  </p>
                  {inv.gst_enabled && (
                    <p className="text-[10px] font-semibold text-ink-muted">incl. {inv.gst_rate}% GST</p>
                  )}
                </div>
              </div>

              <PaymentCountdownBar timeline={timeline} />

              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/invoices/${inv.id}`}
                  className="btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs"
                >
                  Open
                </Link>
                <button
                  onClick={() => downloadInvoicePdf(inv, brand, data.profile)}
                  className="btn-secondary !min-h-[38px] !py-1.5 !px-3 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </button>
                {timeline.state !== "paid" && (
                  <button
                    onClick={() => openPaymentModal(inv.id)}
                    className="btn-primary !min-h-[38px] !py-1.5 !px-3 text-xs ml-auto"
                  >
                    <HandCoins className="h-3.5 w-3.5" />
                    Log Payment
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
