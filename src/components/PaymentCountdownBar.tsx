"use client";

import React from "react";
import { PaymentTimeline } from "@/types/database";
import { formatDateShort, formatINR } from "@/lib/format";

export function PaymentCountdownBar({
  timeline,
  compact = false,
}: {
  timeline: PaymentTimeline;
  compact?: boolean;
}) {
  if (timeline.state === "not_invoiced") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Not invoiced · {timeline.countdownText}
        </span>
        {timeline.dueDate && (
          <span className="text-[11px] font-medium text-ink-muted tabular">
            Expected {formatDateShort(timeline.dueDate)}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${timeline.badgeClass}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${timeline.barClass}`} />
          {timeline.countdownText}
        </span>
        {timeline.dueDate && timeline.state !== "paid" && (
          <span className="text-[11px] font-medium text-ink-muted tabular">
            Due {formatDateShort(timeline.dueDate)}
          </span>
        )}
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className={`h-full rounded-full transition-all duration-300 ${timeline.barClass}`}
          style={{ width: `${Math.max(4, timeline.progressPercent)}%` }}
        />
      </div>

      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary tabular">
          <span>
            Received: <strong className="text-ink">{formatINR(timeline.totalPaid)}</strong>
            {timeline.totalTds > 0 && (
              <span className="text-ink-muted"> + {formatINR(timeline.totalTds)} TDS</span>
            )}
          </span>
          {timeline.remainingBalance > 0 ? (
            <span>
              Balance: <strong className={timeline.colorClass}>{formatINR(timeline.remainingBalance)}</strong>
            </span>
          ) : (
            <span className="font-semibold text-blue-600 dark:text-blue-400">Settled</span>
          )}
        </div>
      )}
    </div>
  );
}
