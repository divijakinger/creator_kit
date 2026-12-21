import { AppDataSnapshot } from "@/types/database";
import { DEFAULT_REMINDER_TEMPLATE } from "./constants";

export const LOCAL_USER_ID = "local-creator-001";
export const DEMO_USER_ID = LOCAL_USER_ID;

export function createEmptySnapshot(): AppDataSnapshot {
  return {
    profile: {
      id: LOCAL_USER_ID,
      full_name: "",
      business_name: "",
      email: "",
      phone: "",
      address: "",
      pan: "",
      gstin: "",
      bank_name: "",
      bank_account_name: "",
      bank_account_number: "",
      bank_ifsc: "",
      upi_id: "",
      logo_url: null,
      signature_url: null,
      invoice_prefix: "INV",
      next_invoice_seq: 1,
      default_payment_terms: 30,
      default_gst_enabled: false,
      default_gst_rate: 18,
      default_clock_start: "invoice_date",
      reminder_content_3d: true,
      reminder_content_1d: true,
      reminder_payment_7d: true,
      reminder_payment_due: true,
      reminder_payment_overdue_3d: true,
      push_enabled: false,
      email_reminders_enabled: true,
      reminder_template: DEFAULT_REMINDER_TEMPLATE,
      updated_at: new Date().toISOString(),
    },
    brands: [],
    collabs: [],
    invoices: [],
    payments: [],
    documents: [],
    activities: [],
  };
}

export const createDemoSnapshot = createEmptySnapshot;
