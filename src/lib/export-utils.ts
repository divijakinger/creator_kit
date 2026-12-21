import JSZip from "jszip";
import { Brand, Collab, Invoice, Payment, Profile } from "@/types/database";
import { formatDeliverablesSummary, PLATFORM_LABELS, STATUS_CONFIG, PAYMENT_MODE_LABELS } from "./constants";
import { generateInvoicePdfBlob } from "./pdf-generator";
import { computePaymentTimeline } from "./payment-logic";

function csvCell(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '""';
  const s = String(val).replace(/"/g, '""');
  return `"${s}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]): void {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvCell).join(","));
  }
  // UTF-8 BOM for clean Excel compatibility
  const bom = "\uFEFF";
  const blob = new Blob([bom + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCollabsCsv(
  collabs: Collab[],
  brands: Brand[],
  invoices: Invoice[],
  payments: Payment[],
  label: string
): void {
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const headers = [
    "Brand",
    "Campaign",
    "Platform",
    "Type",
    "Deliverables",
    "Status",
    "Locked Fee (INR)",
    "Barter Value (INR)",
    "Locked Date",
    "Content Due Date",
    "Go-Live Date",
    "Invoice #",
    "Payment State",
    "Amount Received (INR)",
    "TDS Deducted (INR)",
    "Balance Pending (INR)",
  ];
  const rows = collabs.map((c) => {
    const brand = brandMap.get(c.brand_id);
    const inv = invoices.find((i) => i.collab_id === c.id);
    const tl = computePaymentTimeline(inv, payments, c);
    return [
      brand?.name || "Unknown",
      c.campaign_name,
      PLATFORM_LABELS[c.platform],
      c.collab_type,
      formatDeliverablesSummary(c.deliverables),
      STATUS_CONFIG[c.status]?.label || c.status,
      c.locked_fee,
      c.barter_value ?? "",
      c.locked_date ?? "",
      c.content_due_date ?? "",
      c.go_live_date ?? "",
      inv?.invoice_number ?? "",
      tl.label,
      tl.totalPaid,
      tl.totalTds,
      tl.remainingBalance,
    ];
  });
  downloadCsv(`collabs_${label}.csv`, headers, rows);
}

export function exportInvoicesCsv(
  invoices: Invoice[],
  brands: Brand[],
  payments: Payment[],
  label: string
): void {
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const headers = [
    "Invoice Number",
    "Brand",
    "Brand GSTIN",
    "Invoice Date",
    "Due Date",
    "Terms (Days)",
    "Subtotal (INR)",
    "GST Enabled",
    "GST Rate (%)",
    "GST Amount (INR)",
    "Invoice Total (INR)",
    "Expected TDS (%)",
    "Net Payable (INR)",
    "Received (INR)",
    "TDS Deducted (INR)",
    "Balance Due (INR)",
    "Status",
  ];
  const rows = invoices.map((inv) => {
    const brand = brandMap.get(inv.brand_id);
    const tl = computePaymentTimeline(inv, payments);
    return [
      inv.invoice_number,
      brand?.name || "Unknown",
      brand?.gstin || "",
      inv.invoice_date,
      inv.due_date,
      inv.payment_terms_days,
      inv.subtotal,
      inv.gst_enabled ? "Yes" : "No",
      inv.gst_enabled ? inv.gst_rate : 0,
      inv.gst_amount,
      inv.total_amount,
      inv.tds_percent,
      inv.net_payable,
      tl.totalPaid,
      tl.totalTds,
      tl.remainingBalance,
      tl.label,
    ];
  });
  downloadCsv(`invoices_${label}.csv`, headers, rows);
}

export function exportPaymentsCsv(
  payments: Payment[],
  invoices: Invoice[],
  brands: Brand[],
  label: string
): void {
  const invMap = new Map(invoices.map((i) => [i.id, i]));
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const headers = [
    "Date Received",
    "Invoice Number",
    "Brand",
    "Mode",
    "Cash Received (INR)",
    "TDS Deducted (INR)",
    "Total Settled (INR)",
    "UTR / Reference",
    "Notes",
  ];
  const rows = payments.map((p) => {
    const inv = invMap.get(p.invoice_id);
    const brand = inv ? brandMap.get(inv.brand_id) : undefined;
    return [
      p.date_received,
      inv?.invoice_number || "",
      brand?.name || "",
      PAYMENT_MODE_LABELS[p.mode],
      p.amount_received,
      p.tds_deducted,
      p.amount_received + p.tds_deducted,
      p.reference,
      p.notes,
    ];
  });
  downloadCsv(`payments_tds_${label}.csv`, headers, rows);
}

export async function exportInvoicesZip(
  invoices: Invoice[],
  brands: Brand[],
  profile: Profile,
  label: string
): Promise<void> {
  const zip = new JSZip();
  const brandMap = new Map(brands.map((b) => [b.id, b]));
  for (const inv of invoices) {
    const brand = brandMap.get(inv.brand_id);
    const blob = generateInvoicePdfBlob(inv, brand, profile);
    const safeBrand = (brand?.name || "brand").replace(/[^a-zA-Z0-9_-]/g, "_");
    zip.file(`${inv.invoice_number}_${safeBrand}.pdf`, blob);
  }
  const zipBlob = await zip.generateAsync({ type: "blob" });
  triggerDownload(zipBlob, `invoices_${label}.zip`);
}
