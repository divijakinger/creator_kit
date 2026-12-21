import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { Brand, Invoice, Profile } from "@/types/database";
import { formatDateShort, formatINR, formatINRForPdf, normalizePhoneForWhatsApp } from "./format";

export function buildInvoicePdfDoc(
  invoice: Invoice,
  brand: Brand | null | undefined,
  profile: Profile
): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  let y = 48;

  // Top accent bar
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 8, "F");

  // Header left: Creator / Business name + Logo
  let textStartX = margin;
  if (profile.logo_url && profile.logo_url.startsWith("data:image")) {
    try {
      const imgType = profile.logo_url.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(profile.logo_url, imgType, margin, y - 4, 42, 42);
      textStartX = margin + 54;
    } catch {
      // Ignore logo render error
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(profile.business_name || profile.full_name || "Creator Studio", textStartX, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const creatorMeta: string[] = [];
  if (profile.full_name && profile.business_name) creatorMeta.push(profile.full_name);
  if (profile.address) creatorMeta.push(...doc.splitTextToSize(profile.address, 260));
  if (profile.email || profile.phone) {
    creatorMeta.push([profile.email, profile.phone].filter(Boolean).join("  |  "));
  }
  if (profile.pan) creatorMeta.push(`PAN: ${profile.pan.toUpperCase()}`);
  if (invoice.gst_enabled && profile.gstin) creatorMeta.push(`GSTIN: ${profile.gstin.toUpperCase()}`);

  let metaY = y + 28;
  creatorMeta.forEach((line) => {
    doc.text(line, textStartX, metaY);
    metaY += 13;
  });

  // Header right: INVOICE title + meta box
  doc.setTextColor(79, 70, 229);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text(invoice.gst_enabled ? "TAX INVOICE" : "INVOICE", pageWidth - margin, y + 12, {
    align: "right",
  });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(invoice.invoice_number, pageWidth - margin, y + 30, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Invoice Date: ${formatDateShort(invoice.invoice_date)}`, pageWidth - margin, y + 46, {
    align: "right",
  });
  doc.text(`Due Date: ${formatDateShort(invoice.due_date)}`, pageWidth - margin, y + 60, {
    align: "right",
  });
  doc.text(`Terms: Net ${invoice.payment_terms_days} days`, pageWidth - margin, y + 74, {
    align: "right",
  });

  y = Math.max(metaY + 18, y + 98);

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Bill To
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text("BILL TO", margin, y);
  y += 14;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(brand?.name || "Brand Partner", margin, y);
  y += 15;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  if (brand?.contact_person) {
    doc.text(`Attn: ${brand.contact_person}`, margin, y);
    y += 13;
  }
  if (brand?.address) {
    const addrLines = doc.splitTextToSize(brand.address, 270);
    doc.text(addrLines, margin, y);
    y += addrLines.length * 13;
  }
  if (brand?.email || brand?.phone) {
    doc.text([brand.email, brand.phone].filter(Boolean).join("  |  "), margin, y);
    y += 13;
  }
  if (brand?.gstin) {
    doc.text(`GSTIN: ${brand.gstin.toUpperCase()}`, margin, y);
    y += 13;
  }

  y += 16;

  // Line items table
  const tableRows = invoice.line_items.map((item, idx) => [
    String(idx + 1),
    item.description || "Content collaboration deliverable",
    String(item.quantity),
    formatINRForPdf(item.rate, true),
    formatINRForPdf(item.amount, true),
  ]);

  autoTable(doc, {
    startY: y,
    head: [["#", "Description", "Qty", "Rate", "Amount"]],
    body: tableRows,
    theme: "plain",
    margin: { left: margin, right: margin },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [30, 41, 59],
      fontStyle: "bold",
      fontSize: 9,
      cellPadding: 9,
    },
    bodyStyles: {
      textColor: [15, 23, 42],
      fontSize: 9.5,
      cellPadding: 9,
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.7 },
    },
    columnStyles: {
      0: { cellWidth: 28, halign: "center" },
      1: { cellWidth: "auto" },
      2: { cellWidth: 42, halign: "center" },
      3: { cellWidth: 100, halign: "right" },
      4: { cellWidth: 105, halign: "right", fontStyle: "bold" },
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const finalY = (doc as any).lastAutoTable?.finalY || y + 80;
  let totalsY = finalY + 20;

  // Totals box on right
  const rightLabelX = pageWidth - margin - 175;
  const rightValueX = pageWidth - margin;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Subtotal", rightLabelX, totalsY);
  doc.text(formatINRForPdf(invoice.subtotal, true), rightValueX, totalsY, { align: "right" });
  totalsY += 16;

  if (invoice.gst_enabled && invoice.gst_rate > 0) {
    doc.text(`GST (${invoice.gst_rate}%)`, rightLabelX, totalsY);
    doc.text(formatINRForPdf(invoice.gst_amount, true), rightValueX, totalsY, { align: "right" });
    totalsY += 16;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(rightLabelX, totalsY - 6, rightValueX, totalsY - 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Invoice Total", rightLabelX, totalsY + 10);
  doc.text(formatINRForPdf(invoice.total_amount, true), rightValueX, totalsY + 10, { align: "right" });
  totalsY += 26;

  if (invoice.tds_percent > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Expected TDS (${invoice.tds_percent}%)`, rightLabelX, totalsY);
    doc.text(`- ${formatINRForPdf(invoice.tds_expected_amount, true)}`, rightValueX, totalsY, {
      align: "right",
    });
    totalsY += 15;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(79, 70, 229);
    doc.text("Net Bank Payable", rightLabelX, totalsY);
    doc.text(formatINRForPdf(invoice.net_payable, true), rightValueX, totalsY, { align: "right" });
    totalsY += 18;
  }

  // Payment details box on the left
  const bankY = finalY + 20;
  const bank = invoice.bank_snapshot || {
    bank_name: profile.bank_name,
    bank_account_name: profile.bank_account_name,
    bank_account_number: profile.bank_account_number,
    bank_ifsc: profile.bank_ifsc,
    upi_id: profile.upi_id,
    pan: profile.pan,
    gstin: profile.gstin,
  };

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, bankY - 12, 255, 114, 6, 6, "FD");

  let by = bankY + 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(79, 70, 229);
  doc.text("PAYMENT DETAILS", margin + 12, by);
  by += 15;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  const bankLines: string[] = [];
  if (bank.bank_account_name) bankLines.push(`Name: ${bank.bank_account_name}`);
  if (bank.bank_name) bankLines.push(`Bank: ${bank.bank_name}`);
  if (bank.bank_account_number) bankLines.push(`A/C: ${bank.bank_account_number}`);
  if (bank.bank_ifsc) bankLines.push(`IFSC: ${bank.bank_ifsc}`);
  if (bank.upi_id) bankLines.push(`UPI: ${bank.upi_id}`);
  if (bankLines.length === 0) bankLines.push("Add bank/UPI details in Profile Settings.");

  bankLines.forEach((line) => {
    doc.text(line, margin + 12, by);
    by += 13.5;
  });

  // Notes & Terms
  let footerY = Math.max(bankY + 124, totalsY + 24);
  if (invoice.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("NOTES", margin, footerY);
    footerY += 13;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(invoice.notes, pageWidth - margin * 2 - 140);
    doc.text(noteLines, margin, footerY);
    footerY += noteLines.length * 13 + 12;
  }

  if (invoice.terms_text) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("PAYMENT TERMS", margin, footerY);
    footerY += 13;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    const termLines = doc.splitTextToSize(invoice.terms_text, pageWidth - margin * 2 - 140);
    doc.text(termLines, margin, footerY);
  }

  // Signature block
  const sigY = Math.min(pageHeight - 108, Math.max(bankY + 126, totalsY + 28));
  if (profile.signature_url && profile.signature_url.startsWith("data:image")) {
    try {
      const sigType = profile.signature_url.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(profile.signature_url, sigType, pageWidth - margin - 120, sigY - 8, 110, 38);
    } catch {
      // Ignore
    }
  }
  doc.setDrawColor(203, 213, 225);
  doc.line(pageWidth - margin - 130, sigY + 36, pageWidth - margin, sigY + 36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Authorized Signatory", pageWidth - margin, sigY + 49, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text(profile.full_name || profile.business_name || "", pageWidth - margin, sigY + 61, {
    align: "right",
  });

  // Bottom footer
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("Generated via Brand Collab Tracker", pageWidth / 2, pageHeight - 24, {
    align: "center",
  });

  return doc;
}

export function generateInvoicePdfBlob(
  invoice: Invoice,
  brand: Brand | null | undefined,
  profile: Profile
): Blob {
  const doc = buildInvoicePdfDoc(invoice, brand, profile);
  return doc.output("blob");
}

export function downloadInvoicePdf(
  invoice: Invoice,
  brand: Brand | null | undefined,
  profile: Profile
): void {
  const doc = buildInvoicePdfDoc(invoice, brand, profile);
  const safeBrand = (brand?.name || "brand").replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`${invoice.invoice_number}_${safeBrand}.pdf`);
}

export async function shareInvoicePdf(
  invoice: Invoice,
  brand: Brand | null | undefined,
  profile: Profile
): Promise<"shared" | "downloaded"> {
  const blob = generateInvoicePdfBlob(invoice, brand, profile);
  const safeBrand = (brand?.name || "brand").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `${invoice.invoice_number}_${safeBrand}.pdf`;
  const file = new File([blob], filename, { type: "application/pdf" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `Invoice ${invoice.invoice_number}`,
        text: `Invoice ${invoice.invoice_number} for ${formatINR(invoice.total_amount)} (Due ${formatDateShort(invoice.due_date)})`,
        files: [file],
      });
      return "shared";
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return "shared";
    }
  }

  // Fallback: direct download
  downloadInvoicePdf(invoice, brand, profile);
  return "downloaded";
}

export function getWhatsAppShareUrl(phone: string | null | undefined, message: string): string {
  const normalized = normalizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function getEmailShareUrl(
  email: string | null | undefined,
  subject: string,
  body: string
): string {
  const to = email ? encodeURIComponent(email) : "";
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
