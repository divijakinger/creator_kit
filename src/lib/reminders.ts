import { Brand, Collab, Invoice, Payment, Profile, VaultDocument } from "@/types/database";
import { formatDateShort, formatINR } from "./format";
import { computePaymentTimeline } from "./payment-logic";

export interface ReminderItem {
  id: string;
  kind: "overdue" | "due_soon" | "content_due";
  severity: "high" | "medium" | "low";
  title: string;
  subtitle: string;
  dateLabel: string;
  daysDelta: number; // negative = overdue
  collabId: string | null;
  invoiceId: string | null;
  brand: Brand | null;
  amount: number | null;
  messageText: string;
  emailSubject: string;
}

export function renderReminderTemplate(
  template: string,
  vars: {
    contact?: string;
    brand?: string;
    invoice_no?: string;
    amount?: string;
    campaign?: string;
    due_date?: string;
    status_text?: string;
    upi?: string;
    creator_name?: string;
  }
): string {
  return template
    .replace(/\{\{contact\}\}/g, vars.contact || "there")
    .replace(/\{\{brand\}\}/g, vars.brand || "team")
    .replace(/\{\{invoice_no\}\}/g, vars.invoice_no || "")
    .replace(/\{\{amount\}\}/g, vars.amount || "")
    .replace(/\{\{campaign\}\}/g, vars.campaign || "")
    .replace(/\{\{due_date\}\}/g, vars.due_date || "")
    .replace(/\{\{status_text\}\}/g, vars.status_text || "")
    .replace(/\{\{upi\}\}/g, vars.upi || "")
    .replace(/\{\{creator_name\}\}/g, vars.creator_name || "");
}

export function buildRemindersList(
  profile: Profile,
  brands: Brand[],
  collabs: Collab[],
  invoices: Invoice[],
  payments: Payment[]
): ReminderItem[] {
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const collabMap = new Map(collabs.map((c) => [c.id, c]));
  const items: ReminderItem[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Payment reminders (overdue first, then due within 7 days)
  for (const inv of invoices) {
    const collab = inv.collab_id ? collabMap.get(inv.collab_id) || null : null;
    const brand = brandMap.get(inv.brand_id) || null;
    const tl = computePaymentTimeline(inv, payments, collab, today);

    if (tl.state === "paid") continue;

    if (tl.isOverdue) {
      const msg = renderReminderTemplate(profile.reminder_template, {
        contact: brand?.contact_person || brand?.name || "team",
        brand: brand?.name || "",
        invoice_no: inv.invoice_number,
        amount: formatINR(tl.remainingBalance),
        campaign: collab?.campaign_name || inv.invoice_number,
        due_date: formatDateShort(tl.dueDate),
        status_text: tl.countdownText,
        upi: profile.upi_id || "bank transfer details on invoice",
        creator_name: profile.full_name || profile.business_name,
      });
      items.push({
        id: `rem-inv-${inv.id}`,
        kind: "overdue",
        severity: "high",
        title: `${brand?.name || "Brand"} — ${inv.invoice_number}`,
        subtitle: `${tl.countdownText} · ${formatINR(tl.remainingBalance)} balance`,
        dateLabel: `Due ${formatDateShort(tl.dueDate)}`,
        daysDelta: tl.daysRemaining,
        collabId: collab?.id || null,
        invoiceId: inv.id,
        brand,
        amount: tl.remainingBalance,
        messageText: msg,
        emailSubject: `Payment Follow-up: Invoice ${inv.invoice_number} (${collab?.campaign_name || brand?.name || ""})`,
      });
    } else if (tl.isDueSoon) {
      const msg = renderReminderTemplate(profile.reminder_template, {
        contact: brand?.contact_person || brand?.name || "team",
        brand: brand?.name || "",
        invoice_no: inv.invoice_number,
        amount: formatINR(tl.remainingBalance),
        campaign: collab?.campaign_name || inv.invoice_number,
        due_date: formatDateShort(tl.dueDate),
        status_text: tl.countdownText,
        upi: profile.upi_id || "bank transfer details on invoice",
        creator_name: profile.full_name || profile.business_name,
      });
      items.push({
        id: `rem-inv-${inv.id}`,
        kind: "due_soon",
        severity: "medium",
        title: `${brand?.name || "Brand"} — ${inv.invoice_number}`,
        subtitle: `${tl.countdownText} · ${formatINR(tl.remainingBalance)} due`,
        dateLabel: `Due ${formatDateShort(tl.dueDate)}`,
        daysDelta: tl.daysRemaining,
        collabId: collab?.id || null,
        invoiceId: inv.id,
        brand,
        amount: tl.remainingBalance,
        messageText: msg,
        emailSubject: `Upcoming Payment Reminder: Invoice ${inv.invoice_number}`,
      });
    }
  }

  // Content deadline reminders (due within 7 days or overdue while still pre-live)
  const preLiveStatuses = new Set(["pitched", "negotiating", "locked", "content_in_progress", "submitted"]);
  for (const c of collabs) {
    if (!c.content_due_date || !preLiveStatuses.has(c.status)) continue;
    const due = new Date(`${c.content_due_date}T00:00:00`);
    const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 7) {
      const brand = brandMap.get(c.brand_id) || null;
      const timing =
        diffDays < 0
          ? `Content overdue by ${Math.abs(diffDays)}d`
          : diffDays === 0
          ? "Content due today"
          : `Content due in ${diffDays}d`;
      items.push({
        id: `rem-content-${c.id}`,
        kind: "content_due",
        severity: diffDays <= 1 ? "high" : "low",
        title: `${brand?.name || "Brand"} — ${c.campaign_name}`,
        subtitle: timing,
        dateLabel: `Due ${formatDateShort(c.content_due_date)}`,
        daysDelta: diffDays,
        collabId: c.id,
        invoiceId: null,
        brand,
        amount: c.locked_fee || null,
        messageText: `Hi ${brand?.contact_person || "team"}, just sharing a quick update on the draft for "${c.campaign_name}" scheduled for ${formatDateShort(c.content_due_date)}.`,
        emailSubject: `Update: ${c.campaign_name} deliverable`,
      });
    }
  }

  return items.sort((a, b) => {
    const rank = { overdue: 0, content_due: 1, due_soon: 2 };
    if (a.daysDelta < 0 && b.daysDelta >= 0) return -1;
    if (b.daysDelta < 0 && a.daysDelta >= 0) return 1;
    if (rank[a.kind] !== rank[b.kind]) return rank[a.kind] - rank[b.kind];
    return a.daysDelta - b.daysDelta;
  });
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function getDocumentDownloadUrl(doc: VaultDocument): string | null {
  if (doc.storage_path && (doc.storage_path.startsWith("data:") || doc.storage_path.startsWith("http"))) {
    return doc.storage_path;
  }
  return null;
}
