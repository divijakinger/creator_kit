export type Platform = "instagram" | "youtube" | "other";

export type DeliverableType =
  | "reel"
  | "story"
  | "post"
  | "carousel"
  | "youtube_video"
  | "short"
  | "other";

export interface DeliverableItem {
  id: string;
  type: DeliverableType;
  quantity: number;
  label?: string;
}

export type CollabType = "paid" | "barter" | "hybrid";

export type CollabStatus =
  | "pitched"
  | "negotiating"
  | "locked"
  | "content_in_progress"
  | "submitted"
  | "live"
  | "invoiced"
  | "paid"
  | "closed"
  | "cancelled";

export type ClockStartMode = "invoice_date" | "go_live_date";

export type InvoiceStatus = "draft" | "sent" | "paid";

export type PaymentMode = "upi" | "bank_transfer" | "other";

export type PaymentState =
  | "not_invoiced"
  | "on_track"
  | "due_soon"
  | "overdue"
  | "partially_paid"
  | "paid";

export type DocumentTag =
  | "contract"
  | "brief"
  | "invoice"
  | "payment_proof"
  | "screenshot"
  | "other";

export interface Profile {
  id: string;
  full_name: string;
  business_name: string;
  email: string;
  phone: string;
  address: string;
  pan: string;
  gstin: string;
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  upi_id: string;
  logo_url: string | null;
  signature_url: string | null;
  invoice_prefix: string;
  next_invoice_seq: number;
  default_payment_terms: number;
  default_gst_enabled: boolean;
  default_gst_rate: number;
  default_clock_start: ClockStartMode;
  reminder_content_3d: boolean;
  reminder_content_1d: boolean;
  reminder_payment_7d: boolean;
  reminder_payment_due: boolean;
  reminder_payment_overdue_3d: boolean;
  push_enabled: boolean;
  email_reminders_enabled: boolean;
  reminder_template: string;
  updated_at: string;
}

export interface Brand {
  id: string;
  user_id: string;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  gstin: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Collab {
  id: string;
  user_id: string;
  brand_id: string;
  campaign_name: string;
  platform: Platform;
  deliverables: DeliverableItem[];
  collab_type: CollabType;
  locked_fee: number;
  barter_value: number | null;
  currency: string;
  status: CollabStatus;
  locked_date: string | null;
  content_due_date: string | null;
  go_live_date: string | null;
  clock_start: ClockStartMode;
  payment_terms_days: number;
  usage_rights: string;
  revisions_notes: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface BankSnapshot {
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  upi_id: string;
  pan: string;
  gstin: string;
}

export interface Invoice {
  id: string;
  user_id: string;
  collab_id: string | null;
  brand_id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  payment_terms_days: number;
  line_items: InvoiceLineItem[];
  subtotal: number;
  gst_enabled: boolean;
  gst_rate: number;
  gst_amount: number;
  total_amount: number;
  tds_percent: number;
  tds_expected_amount: number;
  net_payable: number;
  bank_snapshot: BankSnapshot;
  notes: string;
  terms_text: string;
  status: InvoiceStatus;
  pdf_path: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  user_id: string;
  invoice_id: string;
  collab_id: string | null;
  date_received: string;
  amount_received: number;
  tds_deducted: number;
  mode: PaymentMode;
  reference: string;
  notes: string;
  proof_document_id: string | null;
  created_at: string;
}

export interface VaultDocument {
  id: string;
  user_id: string;
  collab_id: string | null;
  brand_id: string | null;
  invoice_id: string | null;
  name: string;
  tag: DocumentTag;
  mime_type: string;
  size_bytes: number;
  storage_path: string; // Supabase storage path or data URL in demo mode
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  collab_id: string | null;
  entity_type: "collab" | "invoice" | "payment" | "document" | "brand";
  action: string;
  details: string;
  created_at: string;
}

export interface AppDataSnapshot {
  profile: Profile;
  brands: Brand[];
  collabs: Collab[];
  invoices: Invoice[];
  payments: Payment[];
  documents: VaultDocument[];
  activities: ActivityLog[];
}

export interface PaymentTimeline {
  state: PaymentState;
  label: string;
  countdownText: string;
  clockStartDate: string | null;
  dueDate: string | null;
  termsDays: number;
  elapsedDays: number;
  daysRemaining: number;
  progressPercent: number;
  totalAmount: number;
  totalPaid: number;
  totalTds: number;
  totalSettled: number;
  remainingBalance: number;
  isOverdue: boolean;
  isDueSoon: boolean;
  colorClass: string;
  badgeClass: string;
  barClass: string;
}
