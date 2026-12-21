"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  FilePlus2,
  HandCoins,
  MessageCircle,
  Plus,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { format } from "date-fns";
import { useApp } from "@/components/AppProvider";
import {
  formatINR,
  formatINRCompact,
  getAvailableFinancialYears,
  getCurrentFinancialYear,
  isDateInCurrentMonth,
  isDateInFY,
} from "@/lib/format";
import { computePaymentTimeline } from "@/lib/payment-logic";
import { buildRemindersList } from "@/lib/reminders";
import { getWhatsAppShareUrl } from "@/lib/pdf-generator";
import { PIPELINE_STATUSES, STATUS_CONFIG } from "@/lib/constants";
import { MonthlyIncomeChart, MonthlyChartDatum } from "@/components/MonthlyIncomeChart";

export default function DashboardPage() {
  const { data, selectedFY, openPaymentModal } = useApp();

  const fyRange = useMemo(() => {
    if (selectedFY === "all") return null;
    return (
      getAvailableFinancialYears(5).find((f) => f.key === selectedFY) ||
      getCurrentFinancialYear()
    );
  }, [selectedFY]);

  const stats = useMemo(() => {
    const activeStatuses = new Set(["locked", "content_in_progress", "submitted", "live", "invoiced", "paid", "closed"]);
    let lockedThisMonth = 0;
    let lockedThisFY = 0;
    let receivedFY = 0;
    let tdsFY = 0;
    let pendingTotal = 0;
    let overdueTotal = 0;
    let overdueCount = 0;
    let pendingCount = 0;

    for (const c of data.collabs) {
      if (!activeStatuses.has(c.status)) continue;
      const dateRef = c.locked_date || c.created_at.slice(0, 10);
      if (isDateInCurrentMonth(dateRef)) lockedThisMonth += Number(c.locked_fee || 0);
      if (!fyRange || isDateInFY(dateRef, fyRange)) lockedThisFY += Number(c.locked_fee || 0);
    }

    for (const p of data.payments) {
      if (!fyRange || isDateInFY(p.date_received, fyRange)) {
        receivedFY += Number(p.amount_received || 0);
        tdsFY += Number(p.tds_deducted || 0);
      }
    }

    for (const inv of data.invoices) {
      const collab = inv.collab_id ? data.collabs.find((c) => c.id === inv.collab_id) : null;
      const tl = computePaymentTimeline(inv, data.payments, collab);
      if (tl.state !== "paid") {
        pendingTotal += tl.remainingBalance;
        pendingCount += 1;
        if (tl.isOverdue) {
          overdueTotal += tl.remainingBalance;
          overdueCount += 1;
        }
      }
    }

    return {
      lockedThisMonth,
      lockedThisFY,
      receivedFY,
      tdsFY,
      pendingTotal,
      overdueTotal,
      overdueCount,
      pendingCount,
    };
  }, [data, fyRange]);

  const attentionList = useMemo(() => {
    return buildRemindersList(
      data.profile,
      data.brands,
      data.collabs,
      data.invoices,
      data.payments
    );
  }, [data]);

  const overdueBrandsSummary = useMemo(() => {
    const items = data.invoices
      .map((inv) => {
        const collab = inv.collab_id ? data.collabs.find((c) => c.id === inv.collab_id) : null;
        const brand = data.brands.find((b) => b.id === inv.brand_id);
        const tl = computePaymentTimeline(inv, data.payments, collab);
        return { inv, brand, tl };
      })
      .filter((x) => x.tl.state !== "paid")
      .sort((a, b) => a.tl.daysRemaining - b.tl.daysRemaining);
    return items.slice(0, 4);
  }, [data]);

  const pipelineSummary = useMemo(() => {
    return PIPELINE_STATUSES.map((status) => {
      const list = data.collabs.filter((c) => c.status === status);
      return {
        status,
        count: list.length,
        value: list.reduce((s, c) => s + Number(c.locked_fee || 0), 0),
        meta: STATUS_CONFIG[status],
      };
    });
  }, [data.collabs]);

  const chartData: MonthlyChartDatum[] = useMemo(() => {
    const fy = fyRange || getCurrentFinancialYear();
    const months = [
      { idx: 3, label: "Apr", y: fy.startYear },
      { idx: 4, label: "May", y: fy.startYear },
      { idx: 5, label: "Jun", y: fy.startYear },
      { idx: 6, label: "Jul", y: fy.startYear },
      { idx: 7, label: "Aug", y: fy.startYear },
      { idx: 8, label: "Sep", y: fy.startYear },
      { idx: 9, label: "Oct", y: fy.startYear },
      { idx: 10, label: "Nov", y: fy.startYear },
      { idx: 11, label: "Dec", y: fy.startYear },
      { idx: 0, label: "Jan", y: fy.startYear + 1 },
      { idx: 1, label: "Feb", y: fy.startYear + 1 },
      { idx: 2, label: "Mar", y: fy.startYear + 1 },
    ];

    return months.map((m) => {
      const prefix = `${m.y}-${String(m.idx + 1).padStart(2, "0")}`;
      const locked = data.collabs
        .filter((c) => c.status !== "pitched" && c.status !== "negotiating" && c.status !== "cancelled")
        .filter((c) => (c.locked_date || c.created_at).startsWith(prefix))
        .reduce((sum, c) => sum + Number(c.locked_fee || 0), 0);
      const received = data.payments
        .filter((p) => p.date_received.startsWith(prefix))
        .reduce((sum, p) => sum + Number(p.amount_received || 0), 0);
      return { month: m.label, locked, received };
    });
  }, [data.collabs, data.payments, fyRange]);

  const greetingName = (data.profile.full_name || "Creator").split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Greeting + Instant Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            {format(new Date(), "EEEE, d MMM")}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Hey {greetingName}
          </h1>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          <Link href="/collabs/new" className="btn-primary !px-3 text-xs sm:text-sm">
            <Plus className="h-4 w-4 shrink-0" />
            <span>Collab</span>
          </Link>
          <Link href="/invoices/new" className="btn-secondary !px-3 text-xs sm:text-sm">
            <FilePlus2 className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>Invoice</span>
          </Link>
          <button
            onClick={() => openPaymentModal()}
            className="btn-secondary !px-3 text-xs sm:text-sm"
          >
            <HandCoins className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Payment</span>
          </button>
        </div>
      </div>

      {/* 10-Second Answer Hero Card: Who owes me money? */}
      <section
        className={`rounded-3xl p-5 text-white shadow-lg sm:p-6 ${
          stats.overdueTotal > 0
            ? "bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950"
            : "bg-gradient-to-br from-brand-700 via-brand-600 to-violet-700"
        }`}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90">
              <Wallet className="h-3.5 w-3.5" />
              Unpaid Invoices ({stats.pendingCount})
            </div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="text-3xl font-extrabold tracking-tight tabular sm:text-4xl">
                {formatINR(stats.pendingTotal)}
              </p>
              {stats.overdueTotal > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 px-2.5 py-1 text-xs font-bold text-red-200 ring-1 ring-red-400/40 tabular">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {formatINR(stats.overdueTotal)} overdue ({stats.overdueCount})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-1 text-xs font-semibold text-emerald-100">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Nothing overdue
                </span>
              )}
            </div>
          </div>

          {overdueBrandsSummary.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:min-w-[400px]">
              {overdueBrandsSummary.map(({ inv, brand, tl }) => (
                <Link
                  key={inv.id}
                  href={`/invoices/${inv.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm transition hover:bg-white/15"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">
                      {brand?.name || "Brand"}
                    </p>
                    <p
                      className={`text-[11px] font-semibold ${
                        tl.isOverdue
                          ? "text-red-300"
                          : tl.isDueSoon
                          ? "text-amber-300"
                          : "text-emerald-300"
                      }`}
                    >
                      {tl.countdownText}
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-white tabular shrink-0">
                    {formatINRCompact(tl.remainingBalance)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="Locked This Month"
          value={formatINR(stats.lockedThisMonth)}
          hint={format(new Date(), "MMMM yyyy")}
          icon={<TrendingUp className="h-4 w-4 text-brand-600 dark:text-brand-400" />}
          accent="bg-brand-50 dark:bg-brand-950/50"
        />
        <KpiCard
          label={fyRange ? `Locked (${fyRange.label})` : "Locked (All Time)"}
          value={formatINR(stats.lockedThisFY)}
          hint="Apr – Mar Indian FY"
          icon={<CalendarClock className="h-4 w-4 text-violet-600 dark:text-violet-400" />}
          accent="bg-violet-50 dark:bg-violet-950/50"
        />
        <KpiCard
          label={fyRange ? `Received (${fyRange.label})` : "Total Received"}
          value={formatINR(stats.receivedFY)}
          hint={stats.tdsFY > 0 ? `+ ${formatINR(stats.tdsFY)} TDS credit` : "Bank & UPI payouts"}
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
          accent="bg-emerald-50 dark:bg-emerald-950/50"
        />
        <KpiCard
          label="Overdue Right Now"
          value={formatINR(stats.overdueTotal)}
          hint={
            stats.overdueCount > 0
              ? `${stats.overdueCount} ${stats.overdueCount === 1 ? "invoice" : "invoices"} past due`
              : "All caught up!"
          }
          icon={<AlertCircle className={`h-4 w-4 ${stats.overdueCount > 0 ? "text-red-600 dark:text-red-400" : "text-slate-500"}`} />}
          accent={stats.overdueCount > 0 ? "bg-red-50 dark:bg-red-950/50" : "bg-surface-muted"}
          valueClass={stats.overdueCount > 0 ? "text-red-600 dark:text-red-400" : ""}
        />
      </section>

      {/* Needs Attention + Monthly Chart */}
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-5 lg:col-span-2 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Needs Attention</h2>
              <p className="text-xs text-ink-muted">Overdue, due ≤7d &amp; upcoming shoots</p>
            </div>
            <Link
              href="/reminders"
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              View all
            </Link>
          </div>

          {attentionList.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
              <CheckCircle2 className="h-9 w-9 text-emerald-500 mb-2" />
              <p className="text-sm font-semibold">You&apos;re all caught up!</p>
              <p className="text-xs text-ink-muted mt-0.5">No overdue invoices or urgent deadlines.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {attentionList.slice(0, 5).map((item) => {
                const isOverdue = item.kind === "overdue";
                const isDueSoon = item.kind === "due_soon";
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      isOverdue
                        ? "border-red-200 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/30"
                        : isDueSoon
                        ? "border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/30"
                        : "border-line bg-surface-muted/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{item.title}</p>
                        <p
                          className={`mt-0.5 flex items-center gap-1 text-xs font-semibold ${
                            isOverdue
                              ? "text-red-700 dark:text-red-300"
                              : isDueSoon
                              ? "text-amber-800 dark:text-amber-300"
                              : "text-ink-secondary"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {item.subtitle}
                        </p>
                      </div>
                      {item.invoiceId ? (
                        <Link
                          href={`/invoices/${item.invoiceId}`}
                          className="shrink-0 text-xs font-semibold text-brand-600 dark:text-brand-400"
                        >
                          Open
                        </Link>
                      ) : item.collabId ? (
                        <Link
                          href={`/collabs/${item.collabId}`}
                          className="shrink-0 text-xs font-semibold text-brand-600 dark:text-brand-400"
                        >
                          Open
                        </Link>
                      ) : null}
                    </div>
                    {item.invoiceId && (
                      <div className="mt-2.5 flex gap-2">
                        <a
                          href={getWhatsAppShareUrl(item.brand?.phone, item.messageText)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3 w-3" />
                          Remind
                        </a>
                        <button
                          onClick={() => openPaymentModal(item.invoiceId!)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-raised px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:bg-surface-muted"
                        >
                          <HandCoins className="h-3 w-3" />
                          Mark Paid
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card p-5 lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold">Monthly Income</h2>
              <p className="text-xs text-ink-muted">
                Locked vs Received ({fyRange?.label || getCurrentFinancialYear().label})
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-ink-secondary">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand-400" />
                Locked
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Received
              </span>
            </div>
          </div>
          <MonthlyIncomeChart data={chartData} />
        </section>
      </div>

      {/* Pipeline Summary */}
      <section className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Pipeline Summary</h2>
            <p className="text-xs text-ink-muted">Tap any stage to filter your collaborations</p>
          </div>
          <Link
            href="/collabs"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
          >
            Open board
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {pipelineSummary
            .filter((s) => s.count > 0 || ["pitched", "locked", "content_in_progress", "invoiced", "paid"].includes(s.status))
            .map((s) => (
              <Link
                key={s.status}
                href={`/collabs?status=${s.status}`}
                className="group rounded-2xl border border-line bg-surface-muted/40 p-3.5 transition hover:border-brand-400 hover:bg-surface-raised"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                    <span className={`h-2 w-2 rounded-full ${s.meta.dot}`} />
                    {s.meta.shortLabel}
                  </span>
                  <span className="rounded-full bg-surface-raised px-2 py-0.5 text-[11px] font-bold text-ink tabular border border-line">
                    {s.count}
                  </span>
                </div>
                <p className="mt-2 text-base font-extrabold text-ink tabular">
                  {formatINRCompact(s.value)}
                </p>
              </Link>
            ))}
        </div>
      </section>
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon,
  accent,
  valueClass = "",
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  accent: string;
  valueClass?: string;
}) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
          {label}
        </span>
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${accent}`}>
          {icon}
        </div>
      </div>
      <p className={`mt-2.5 text-xl font-extrabold tracking-tight tabular sm:text-2xl ${valueClass}`}>
        {value}
      </p>
      <p className="mt-1 truncate text-xs text-ink-muted">{hint}</p>
    </div>
  );
}
