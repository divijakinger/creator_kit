import { format, parseISO, isValid } from "date-fns";

/**
 * Format an amount in Indian Numbering System (e.g., 1,25,000).
 */
export function formatINR(amount: number | null | undefined, showDecimals = false): string {
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(Math.round(showDecimals ? num * 100 : num) / (showDecimals ? 100 : 1));
  return `₹${formatted}`;
}

/**
 * PDF-safe INR formatter (jsPDF standard Helvetica doesn't include the ₹ glyph).
 */
export function formatINRForPdf(amount: number | null | undefined, showDecimals = true): string {
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(num);
  return `INR ${formatted}`;
}

/**
 * Compact INR formatting for charts / tight KPI badges (e.g., ₹1.2L, ₹45k).
 */
export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(1).replace(/\.0$/, "")}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = parseISO(dateStr);
  if (!isValid(d)) return "—";
  return format(d, "d MMM yyyy");
}

export function formatDateCompact(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = parseISO(dateStr);
  if (!isValid(d)) return "—";
  return format(d, "d MMM");
}

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

/**
 * Indian Financial Year (April 1 to March 31).
 * E.g. 2026-12-21 -> startYear = 2026 -> label "FY 2026-27".
 */
export interface FinancialYearRange {
  key: string; // e.g. "2026-27"
  label: string; // e.g. "FY 2026-27"
  startYear: number;
  startDate: string; // YYYY-04-01
  endDate: string; // (YYYY+1)-03-31
}

export function getFinancialYearForDate(date: Date | string): FinancialYearRange {
  const d = typeof date === "string" ? parseISO(date) : date;
  const year = d.getFullYear();
  const month = d.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const shortNext = String((startYear + 1) % 100).padStart(2, "0");
  return {
    key: `${startYear}-${shortNext}`,
    label: `FY ${startYear}-${shortNext}`,
    startYear,
    startDate: `${startYear}-04-01`,
    endDate: `${startYear + 1}-03-31`,
  };
}

export function getCurrentFinancialYear(): FinancialYearRange {
  return getFinancialYearForDate(new Date());
}

export function getAvailableFinancialYears(yearsBack = 3): FinancialYearRange[] {
  const current = getCurrentFinancialYear();
  const list: FinancialYearRange[] = [];
  for (let i = 0; i < yearsBack; i++) {
    const startYear = current.startYear - i;
    const shortNext = String((startYear + 1) % 100).padStart(2, "0");
    list.push({
      key: `${startYear}-${shortNext}`,
      label: `FY ${startYear}-${shortNext}`,
      startYear,
      startDate: `${startYear}-04-01`,
      endDate: `${startYear + 1}-03-31`,
    });
  }
  return list;
}

export function isDateInFY(dateStr: string | null | undefined, fy: FinancialYearRange): boolean {
  if (!dateStr) return false;
  const datePart = dateStr.slice(0, 10);
  return datePart >= fy.startDate && datePart <= fy.endDate;
}

export function isDateInCurrentMonth(dateStr: string | null | undefined): boolean {
  if (!dateStr) return false;
  const now = new Date();
  const prefix = format(now, "yyyy-MM");
  return dateStr.startsWith(prefix);
}

/**
 * Normalize Indian phone number for WhatsApp wa.me links.
 */
export function normalizePhoneForWhatsApp(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "id-" + Math.random().toString(36).slice(2) + "-" + Date.now().toString(36);
}
