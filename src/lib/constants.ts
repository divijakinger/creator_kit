import {
  CollabStatus,
  DeliverableItem,
  DeliverableType,
  DocumentTag,
  Platform,
  PaymentMode,
} from "@/types/database";

export const STATUS_CONFIG: Record<
  CollabStatus,
  { label: string; shortLabel: string; color: string; dot: string; order: number }
> = {
  pitched: {
    label: "Pitched",
    shortLabel: "Pitched",
    color: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dot: "bg-slate-400",
    order: 0,
  },
  negotiating: {
    label: "Negotiating",
    shortLabel: "Negotiating",
    color: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    dot: "bg-violet-500",
    order: 1,
  },
  locked: {
    label: "Locked",
    shortLabel: "Locked",
    color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    dot: "bg-indigo-500",
    order: 2,
  },
  content_in_progress: {
    label: "Content in progress",
    shortLabel: "In Progress",
    color: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    dot: "bg-amber-500",
    order: 3,
  },
  submitted: {
    label: "Submitted for approval",
    shortLabel: "Submitted",
    color: "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300",
    dot: "bg-orange-500",
    order: 4,
  },
  live: {
    label: "Live",
    shortLabel: "Live",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
    dot: "bg-emerald-500",
    order: 5,
  },
  invoiced: {
    label: "Invoiced",
    shortLabel: "Invoiced",
    color: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
    dot: "bg-sky-500",
    order: 6,
  },
  paid: {
    label: "Paid",
    shortLabel: "Paid",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    dot: "bg-blue-600",
    order: 7,
  },
  closed: {
    label: "Closed",
    shortLabel: "Closed",
    color: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    dot: "bg-zinc-500",
    order: 8,
  },
  cancelled: {
    label: "Cancelled",
    shortLabel: "Cancelled",
    color: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    dot: "bg-rose-500",
    order: 9,
  },
};

export const PIPELINE_STATUSES: CollabStatus[] = [
  "pitched",
  "negotiating",
  "locked",
  "content_in_progress",
  "submitted",
  "live",
  "invoiced",
  "paid",
  "closed",
];

export const ALL_STATUSES: CollabStatus[] = [...PIPELINE_STATUSES, "cancelled"];

export const DELIVERABLE_LABELS: Record<DeliverableType, { singular: string; plural: string }> = {
  reel: { singular: "Reel", plural: "Reels" },
  story: { singular: "Story", plural: "Stories" },
  post: { singular: "Post", plural: "Posts" },
  carousel: { singular: "Carousel", plural: "Carousels" },
  youtube_video: { singular: "YouTube Video", plural: "YouTube Videos" },
  short: { singular: "YouTube Short", plural: "YouTube Shorts" },
  other: { singular: "Deliverable", plural: "Deliverables" },
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  other: "Other",
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  upi: "UPI",
  bank_transfer: "Bank Transfer",
  other: "Other",
};

export const DOCUMENT_TAG_LABELS: Record<DocumentTag, { label: string; color: string }> = {
  contract: {
    label: "Contract",
    color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  },
  brief: {
    label: "Brief",
    color: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  },
  invoice: {
    label: "Invoice",
    color: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  },
  payment_proof: {
    label: "Payment Proof",
    color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  screenshot: {
    label: "Deal Chat",
    color: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  other: {
    label: "Other",
    color: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
};

export function formatDeliverablesSummary(items: DeliverableItem[]): string {
  if (!items || items.length === 0) return "No deliverables listed";
  return items
    .map((item) => {
      if (item.label && item.label.trim().length > 0 && item.type === "other") {
        return `${item.quantity} ${item.label.trim()}`;
      }
      const meta = DELIVERABLE_LABELS[item.type] || DELIVERABLE_LABELS.other;
      return `${item.quantity} ${item.quantity === 1 ? meta.singular : meta.plural}`;
    })
    .join(" + ");
}

export const PAYMENT_TERMS_PRESETS = [7, 15, 30, 45, 60];

export const DEFAULT_REMINDER_TEMPLATE = `Hi {{contact}},

Hope you're doing well! Following up on invoice {{invoice_no}} for {{amount}} ({{campaign}}), which was due on {{due_date}} ({{status_text}}).

Could you please share a quick update on the payment timeline?

UPI: {{upi}}

Thank you!
{{creator_name}}`;
