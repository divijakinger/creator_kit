"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  Columns3,
  List,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  ALL_STATUSES,
  formatDeliverablesSummary,
  PIPELINE_STATUSES,
  PLATFORM_LABELS,
  STATUS_CONFIG,
} from "@/lib/constants";
import { formatDateCompact, formatINR, formatINRCompact } from "@/lib/format";
import { computePaymentTimeline, getInvoiceForCollab } from "@/lib/payment-logic";
import { PaymentCountdownBar } from "@/components/PaymentCountdownBar";
import { EmptyState } from "@/components/EmptyState";
import { CollabStatus, PaymentState } from "@/types/database";

function CollabsInner() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "all";
  const { data, updateCollab } = useApp();

  const [view, setView] = useState<"list" | "board">("list");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "fee_desc" | "content_due" | "go_live">("newest");
  const [showFilters, setShowFilters] = useState(false);

  const brandMap = useMemo(() => new Map(data.brands.map((b) => [b.id, b])), [data.brands]);

  const enriched = useMemo(() => {
    return data.collabs.map((collab) => {
      const brand = brandMap.get(collab.brand_id);
      const invoice = getInvoiceForCollab(collab.id, data.invoices);
      const timeline = computePaymentTimeline(invoice, data.payments, collab);
      return { collab, brand, invoice, timeline };
    });
  }, [data.collabs, data.invoices, data.payments, brandMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enriched.filter(({ collab, brand, timeline }) => {
      if (statusFilter !== "all" && collab.status !== statusFilter) return false;
      if (brandFilter !== "all" && collab.brand_id !== brandFilter) return false;
      if (paymentFilter !== "all" && timeline.state !== (paymentFilter as PaymentState)) return false;
      if (q) {
        const hay = `${collab.campaign_name} ${brand?.name || ""} ${brand?.contact_person || ""} ${formatDeliverablesSummary(collab.deliverables)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "fee_desc") return b.collab.locked_fee - a.collab.locked_fee;
      if (sortBy === "content_due") {
        const ad = a.collab.content_due_date || "9999-12-31";
        const bd = b.collab.content_due_date || "9999-12-31";
        return ad.localeCompare(bd);
      }
      if (sortBy === "go_live") {
        const ad = a.collab.go_live_date || "9999-12-31";
        const bd = b.collab.go_live_date || "9999-12-31";
        return ad.localeCompare(bd);
      }
      return b.collab.updated_at.localeCompare(a.collab.updated_at);
    });
  }, [enriched, search, statusFilter, brandFilter, paymentFilter, sortBy]);

  const totalFilteredValue = filtered.reduce((s, x) => s + Number(x.collab.locked_fee || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Collabs</h1>
          <p className="text-xs text-ink-muted tabular">
            {filtered.length} collaborations · {formatINR(totalFilteredValue)} total locked
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-line bg-surface-raised p-1">
            <button
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                view === "list"
                  ? "bg-brand-600 text-white"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              onClick={() => setView("board")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                view === "board"
                  ? "bg-brand-600 text-white"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Board
            </button>
          </div>
          <Link href="/collabs/new" className="btn-primary !min-h-[40px] !py-2 !px-3.5 text-xs sm:text-sm">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add Collab</span>
            <span className="sm:hidden">Add</span>
          </Link>
        </div>
      </div>

      {/* Search + Filter Controls */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand, campaign, deliverables..."
              className="input-base pl-10"
            />
          </div>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`btn-secondary !px-3.5 ${
              brandFilter !== "all" || paymentFilter !== "all" || statusFilter !== "all"
                ? "!border-brand-500 !text-brand-600 dark:!text-brand-400"
                : ""
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Filters</span>
          </button>
        </div>

        {/* Status Chips */}
        {view === "list" && (
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              onClick={() => setStatusFilter("all")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition border ${
                statusFilter === "all"
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-line bg-surface-raised text-ink-secondary hover:bg-surface-muted"
              }`}
            >
              All ({data.collabs.length})
            </button>
            {ALL_STATUSES.map((s) => {
              const count = data.collabs.filter((c) => c.status === s).length;
              if (count === 0 && s !== statusFilter) return null;
              return (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition border ${
                    statusFilter === s
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-surface-raised text-ink-secondary hover:bg-surface-muted"
                  }`}
                >
                  {STATUS_CONFIG[s].shortLabel} ({count})
                </button>
              );
            })}
          </div>
        )}

        {showFilters && (
          <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
            <div>
              <label className="label-base">Brand</label>
              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                className="input-base"
              >
                <option value="all">All Brands</option>
                {data.brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-base">Payment State</label>
              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="input-base"
              >
                <option value="all">All States</option>
                <option value="overdue">Overdue</option>
                <option value="due_soon">Due Soon (≤7d)</option>
                <option value="partially_paid">Partially Paid</option>
                <option value="on_track">On Track</option>
                <option value="paid">Paid</option>
                <option value="not_invoiced">Not Invoiced</option>
              </select>
            </div>
            <div>
              <label className="label-base">Sort By</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="input-base"
              >
                <option value="newest">Recently Updated</option>
                <option value="fee_desc">Fee (High to Low)</option>
                <option value="content_due">Content Due Date</option>
                <option value="go_live">Go-Live Date</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No collaborations found"
          description="Try clearing your filters or add your first brand collaboration."
          actionLabel="Add Brand Collab"
          actionHref="/collabs/new"
        />
      ) : view === "list" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map(({ collab, brand, timeline }) => {
            const meta = STATUS_CONFIG[collab.status];
            return (
              <Link
                key={collab.id}
                href={`/collabs/${collab.id}`}
                className="card group flex flex-col justify-between gap-3 p-4 transition hover:border-brand-400"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-brand-600 dark:text-brand-400">
                        {brand?.name || "Unknown Brand"}
                      </p>
                      <h3 className="truncate text-base font-bold text-ink group-hover:text-brand-600 dark:group-hover:text-brand-400">
                        {collab.campaign_name}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      {collab.collab_type === "barter" ? (
                        <span className="inline-flex rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-bold text-violet-700 dark:bg-violet-950/60 dark:text-violet-300">
                          Barter
                        </span>
                      ) : (
                        <p className="text-base font-extrabold text-ink tabular">
                          {formatINR(collab.locked_fee)}
                        </p>
                      )}
                      {collab.barter_value ? (
                        <p className="text-[11px] text-ink-muted tabular">
                          + {formatINRCompact(collab.barter_value)} product
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <p className="text-xs font-medium text-ink-secondary">
                    {PLATFORM_LABELS[collab.platform]} · {formatDeliverablesSummary(collab.deliverables)}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.color}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                      {meta.shortLabel}
                    </span>
                    {collab.content_due_date && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted tabular">
                        <Calendar className="h-3 w-3" />
                        Due {formatDateCompact(collab.content_due_date)}
                      </span>
                    )}
                    {collab.go_live_date && (
                      <span className="text-[11px] text-ink-muted tabular">
                        Live {formatDateCompact(collab.go_live_date)}
                      </span>
                    )}
                    <span className="text-[11px] font-medium text-ink-muted tabular">
                      Net {collab.payment_terms_days ?? 30}d
                      {collab.clock_start === "go_live_date" ? " post-live" : ""}
                    </span>
                  </div>
                </div>

                {(timeline.state !== "not_invoiced" || timeline.dueDate) && (
                  <div className="border-t border-line pt-3">
                    <PaymentCountdownBar timeline={timeline} compact />
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      ) : (
        /* Horizontal Swipeable Pipeline Board */
        <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar -mx-4 px-4 lg:mx-0 lg:px-0">
          {PIPELINE_STATUSES.map((status) => {
            const colItems = filtered.filter((x) => x.collab.status === status);
            const meta = STATUS_CONFIG[status];
            const colValue = colItems.reduce((s, x) => s + Number(x.collab.locked_fee || 0), 0);
            return (
              <div
                key={status}
                className="flex w-72 shrink-0 flex-col rounded-2xl border border-line bg-surface-muted/50 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                    <span className="text-xs font-bold uppercase tracking-wide text-ink">
                      {meta.shortLabel}
                    </span>
                    <span className="rounded-full bg-surface-raised px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary tabular">
                      {colItems.length}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-ink-secondary tabular">
                    {formatINRCompact(colValue)}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {colItems.map(({ collab, brand, timeline }) => (
                    <div key={collab.id} className="card p-3 space-y-2">
                      <Link href={`/collabs/${collab.id}`} className="block">
                        <p className="text-[11px] font-bold text-brand-600 dark:text-brand-400">
                          {brand?.name}
                        </p>
                        <p className="text-sm font-bold text-ink leading-snug">
                          {collab.campaign_name}
                        </p>
                        <p className="mt-1 text-xs font-extrabold tabular text-ink">
                          {collab.collab_type === "barter"
                            ? `Barter · ${formatINRCompact(collab.barter_value || 0)}`
                            : formatINR(collab.locked_fee)}
                        </p>
                      </Link>
                      {timeline.state !== "not_invoiced" && (
                        <PaymentCountdownBar timeline={timeline} compact />
                      )}
                      <select
                        value={collab.status}
                        onChange={(e) =>
                          updateCollab(collab.id, { status: e.target.value as CollabStatus })
                        }
                        aria-label="Move stage"
                        className="w-full rounded-lg border border-line bg-surface-muted px-2 py-1.5 text-[11px] font-semibold text-ink-secondary focus:outline-none"
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            Move to: {STATUS_CONFIG[st].shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  {colItems.length === 0 && (
                    <p className="py-6 text-center text-xs text-ink-muted">No collabs</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function CollabsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-ink-muted">Loading collabs...</div>}>
      <CollabsInner />
    </Suspense>
  );
}
