import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from "date-fns";
import { Collab, Invoice, Payment, PaymentTimeline } from "@/types/database";

export function computeDueDate(
  startDateStr: string,
  termsDays: number
): string {
  const base = parseISO(startDateStr);
  const due = addDays(base, Math.max(0, Number(termsDays) || 0));
  return format(due, "yyyy-MM-dd");
}

export function computePaymentTimeline(
  invoice: Invoice | null | undefined,
  payments: Payment[],
  collab?: Collab | null,
  referenceDate: Date = new Date()
): PaymentTimeline {
  if (!invoice) {
    const termsDays = Math.max(0, Number(collab?.payment_terms_days ?? 30));
    const hasGoLiveClock = collab?.clock_start === "go_live_date" && Boolean(collab?.go_live_date);
    const projectedDue = hasGoLiveClock ? computeDueDate(collab!.go_live_date!, termsDays) : null;
    return {
      state: "not_invoiced",
      label: "Not invoiced",
      countdownText: hasGoLiveClock
        ? `Net ${termsDays}d after go-live`
        : collab
        ? `Net ${termsDays}d from invoice`
        : "No invoice yet",
      clockStartDate: hasGoLiveClock ? collab!.go_live_date! : null,
      dueDate: projectedDue,
      termsDays,
      elapsedDays: 0,
      daysRemaining: 0,
      progressPercent: 0,
      totalAmount: collab?.locked_fee || 0,
      totalPaid: 0,
      totalTds: 0,
      totalSettled: 0,
      remainingBalance: collab?.locked_fee || 0,
      isOverdue: false,
      isDueSoon: false,
      colorClass: "text-slate-600 dark:text-slate-400",
      badgeClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
      barClass: "bg-slate-400",
    };
  }

  const invoicePayments = payments.filter((p) => p.invoice_id === invoice.id);
  const totalPaid = invoicePayments.reduce((sum, p) => sum + Number(p.amount_received || 0), 0);
  const totalTds = invoicePayments.reduce((sum, p) => sum + Number(p.tds_deducted || 0), 0);
  const totalSettled = totalPaid + totalTds;
  const totalAmount = Number(invoice.total_amount || 0);
  const remainingBalance = Math.max(0, Math.round((totalAmount - totalSettled) * 100) / 100);

  // Clock start: go-live date if explicitly chosen on collab and available; otherwise invoice date
  const useGoLive = collab?.clock_start === "go_live_date" && Boolean(collab.go_live_date);
  const clockStartDate = useGoLive ? collab!.go_live_date! : invoice.invoice_date;
  const termsDays = Math.max(1, Number(invoice.payment_terms_days) || 30);
  const dueDate = useGoLive
    ? computeDueDate(clockStartDate, invoice.payment_terms_days)
    : invoice.due_date || computeDueDate(clockStartDate, invoice.payment_terms_days);

  const today = startOfDay(referenceDate);
  const start = startOfDay(parseISO(clockStartDate));
  const due = startOfDay(parseISO(dueDate));

  const elapsedDays = Math.max(0, differenceInCalendarDays(today, start));
  const daysRemaining = differenceInCalendarDays(due, today);
  const progressPercent = Math.min(100, Math.max(0, Math.round((elapsedDays / termsDays) * 100)));

  // Fully paid (allow tiny rounding difference of ₹1)
  if (invoice.status === "paid" || (totalAmount > 0 && remainingBalance <= 1)) {
    return {
      state: "paid",
      label: "Paid",
      countdownText: "Paid in full",
      clockStartDate,
      dueDate,
      termsDays,
      elapsedDays,
      daysRemaining,
      progressPercent: 100,
      totalAmount,
      totalPaid,
      totalTds,
      totalSettled,
      remainingBalance: 0,
      isOverdue: false,
      isDueSoon: false,
      colorClass: "text-blue-600 dark:text-blue-400",
      badgeClass: "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300",
      barClass: "bg-blue-600 dark:bg-blue-500",
    };
  }

  // Partially paid
  if (totalSettled > 0 && remainingBalance > 1) {
    const overdue = daysRemaining < 0;
    const dueSoon = !overdue && daysRemaining <= 7;
    const timingText = overdue
      ? `Overdue by ${Math.abs(daysRemaining)} ${Math.abs(daysRemaining) === 1 ? "day" : "days"}`
      : daysRemaining === 0
      ? "Due today"
      : `Due in ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"}`;
    return {
      state: "partially_paid",
      label: overdue ? "Part paid · Overdue" : "Partially paid",
      countdownText: timingText,
      clockStartDate,
      dueDate,
      termsDays,
      elapsedDays,
      daysRemaining,
      progressPercent: overdue ? 100 : progressPercent,
      totalAmount,
      totalPaid,
      totalTds,
      totalSettled,
      remainingBalance,
      isOverdue: overdue,
      isDueSoon: dueSoon,
      colorClass: overdue
        ? "text-red-600 dark:text-red-400"
        : "text-amber-600 dark:text-amber-400",
      badgeClass: overdue
        ? "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300"
        : "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
      barClass: overdue ? "bg-red-500" : "bg-amber-500",
    };
  }

  // Overdue (red)
  if (daysRemaining < 0) {
    const overdueDays = Math.abs(daysRemaining);
    return {
      state: "overdue",
      label: "Overdue",
      countdownText: `Overdue by ${overdueDays} ${overdueDays === 1 ? "day" : "days"}`,
      clockStartDate,
      dueDate,
      termsDays,
      elapsedDays,
      daysRemaining,
      progressPercent: 100,
      totalAmount,
      totalPaid,
      totalTds,
      totalSettled,
      remainingBalance,
      isOverdue: true,
      isDueSoon: false,
      colorClass: "text-red-600 dark:text-red-400",
      badgeClass: "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300",
      barClass: "bg-red-500",
    };
  }

  // Due soon (<= 7 days, amber)
  if (daysRemaining <= 7) {
    const text =
      daysRemaining === 0
        ? "Due today"
        : `Due in ${daysRemaining} ${daysRemaining === 1 ? "day" : "days"}`;
    return {
      state: "due_soon",
      label: "Due soon",
      countdownText: text,
      clockStartDate,
      dueDate,
      termsDays,
      elapsedDays,
      daysRemaining,
      progressPercent,
      totalAmount,
      totalPaid,
      totalTds,
      totalSettled,
      remainingBalance,
      isOverdue: false,
      isDueSoon: true,
      colorClass: "text-amber-600 dark:text-amber-400",
      badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
      barClass: "bg-amber-500",
    };
  }

  // On track (green)
  const clampedElapsed = Math.min(elapsedDays, termsDays);
  return {
    state: "on_track",
    label: "On track",
    countdownText:
      elapsedDays === 0
        ? `Day 1 of ${termsDays}`
        : `Day ${clampedElapsed} of ${termsDays}`,
    clockStartDate,
    dueDate,
    termsDays,
    elapsedDays,
    daysRemaining,
    progressPercent,
    totalAmount,
    totalPaid,
    totalTds,
    totalSettled,
    remainingBalance,
    isOverdue: false,
    isDueSoon: false,
    colorClass: "text-emerald-600 dark:text-emerald-400",
    badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300",
    barClass: "bg-emerald-500",
  };
}

export function getInvoiceForCollab(collabId: string, invoices: Invoice[]): Invoice | null {
  const matches = invoices.filter((inv) => inv.collab_id === collabId);
  if (matches.length === 0) return null;
  // Return most recent invoice
  return [...matches].sort((a, b) => b.invoice_date.localeCompare(a.invoice_date))[0];
}
