"use client";

import React, { useMemo, useState } from "react";
import { Download, FileArchive, FileSpreadsheet, ReceiptIndianRupee } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  formatINR,
  getAvailableFinancialYears,
  getCurrentFinancialYear,
  isDateInFY,
} from "@/lib/format";
import {
  exportCollabsCsv,
  exportInvoicesCsv,
  exportInvoicesZip,
  exportPaymentsCsv,
} from "@/lib/export-utils";

export default function ExportPage() {
  const { data, selectedFY, toast } = useApp();
  const fyOptions = useMemo(() => getAvailableFinancialYears(4), []);
  const [fyKey, setFyKey] = useState(
    selectedFY === "all" ? getCurrentFinancialYear().key : selectedFY
  );
  const [zipping, setZipping] = useState(false);

  const activeFY = fyKey === "all" ? null : fyOptions.find((f) => f.key === fyKey) || getCurrentFinancialYear();
  const label = activeFY ? activeFY.label.replace(/\s+/g, "_") : "All_Time";

  const scoped = useMemo(() => {
    const collabs = data.collabs.filter((c) =>
      !activeFY ? true : isDateInFY(c.locked_date || c.created_at, activeFY)
    );
    const invoices = data.invoices.filter((i) =>
      !activeFY ? true : isDateInFY(i.invoice_date, activeFY)
    );
    const payments = data.payments.filter((p) =>
      !activeFY ? true : isDateInFY(p.date_received, activeFY)
    );

    const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const gstCollected = invoices
      .filter((i) => i.gst_enabled)
      .reduce((s, i) => s + Number(i.gst_amount || 0), 0);
    const cashReceived = payments.reduce((s, p) => s + Number(p.amount_received || 0), 0);
    const tdsDeducted = payments.reduce((s, p) => s + Number(p.tds_deducted || 0), 0);

    return { collabs, invoices, payments, totalInvoiced, gstCollected, cashReceived, tdsDeducted };
  }, [data, activeFY]);

  const handleZipDownload = async () => {
    if (scoped.invoices.length === 0) {
      toast("No invoices found in this financial year.", "info");
      return;
    }
    setZipping(true);
    try {
      await exportInvoicesZip(scoped.invoices, data.brands, data.profile, label);
      toast(`Downloaded ${scoped.invoices.length} invoice PDFs as ZIP!`);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Export &amp; Tax Backup</h1>
          <p className="text-xs text-ink-muted">
            Excel-ready CSV files &amp; bundled invoice PDFs for your CA or ITR filing
          </p>
        </div>
        <select
          value={fyKey}
          onChange={(e) => setFyKey(e.target.value)}
          className="input-base !w-auto font-semibold"
        >
          {fyOptions.map((fy) => (
            <option key={fy.key} value={fy.key}>
              {fy.label} (Apr {fy.startYear} – Mar {fy.startYear + 1})
            </option>
          ))}
          <option value="all">All Time</option>
        </select>
      </div>

      {/* FY Tax Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryTile label="Invoiced Total" value={formatINR(scoped.totalInvoiced)} sub={`${scoped.invoices.length} invoices`} />
        <SummaryTile label="Cash Received" value={formatINR(scoped.cashReceived)} sub={`${scoped.payments.length} payouts`} />
        <SummaryTile label="TDS Deducted" value={formatINR(scoped.tdsDeducted)} sub="Check Form 26AS" />
        <SummaryTile label="GST Billed" value={formatINR(scoped.gstCollected)} sub="On GST invoices" />
      </div>

      {/* Export Cards */}
      <div className="grid gap-3 md:grid-cols-2">
        <ExportCard
          icon={<FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
          title="Collabs Report (CSV / Excel)"
          description={`${scoped.collabs.length} collaborations with brand, deliverables, locked fee, barter value, status & payment balance.`}
          buttonLabel="Download Collabs CSV"
          onClick={() => {
            exportCollabsCsv(scoped.collabs, data.brands, data.invoices, data.payments, label);
            toast("Collabs CSV downloaded!");
          }}
        />
        <ExportCard
          icon={<ReceiptIndianRupee className="h-5 w-5 text-brand-600 dark:text-brand-400" />}
          title="Invoices Register (CSV / Excel)"
          description={`${scoped.invoices.length} invoices with GSTIN, taxable subtotal, GST amount, expected TDS & payment state.`}
          buttonLabel="Download Invoices CSV"
          onClick={() => {
            exportInvoicesCsv(scoped.invoices, data.brands, data.payments, label);
            toast("Invoices CSV downloaded!");
          }}
        />
        <ExportCard
          icon={<Download className="h-5 w-5 text-sky-600 dark:text-sky-400" />}
          title="Payments & TDS Log (CSV / Excel)"
          description={`${scoped.payments.length} payment entries with UTR references, cash received, TDS deducted & payment mode.`}
          buttonLabel="Download Payments CSV"
          onClick={() => {
            exportPaymentsCsv(scoped.payments, data.invoices, data.brands, label);
            toast("Payments CSV downloaded!");
          }}
        />
        <ExportCard
          icon={<FileArchive className="h-5 w-5 text-violet-600 dark:text-violet-400" />}
          title="All Invoice PDFs (ZIP)"
          description={`Generates and packs all ${scoped.invoices.length} invoice PDFs for ${activeFY?.label || "All Time"} into a single archive.`}
          buttonLabel={zipping ? "Generating ZIP..." : "Download All PDFs (ZIP)"}
          onClick={handleZipDownload}
          disabled={zipping}
          primary
        />
      </div>
    </div>
  );
}

function SummaryTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card p-4">
      <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="mt-1.5 text-lg font-extrabold tabular text-ink sm:text-xl">{value}</p>
      <p className="mt-0.5 text-[11px] text-ink-muted">{sub}</p>
    </div>
  );
}

function ExportCard({
  icon,
  title,
  description,
  buttonLabel,
  onClick,
  disabled,
  primary,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  buttonLabel: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <div className="card p-5 flex flex-col justify-between gap-4">
      <div className="space-y-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-muted">
          {icon}
        </div>
        <h3 className="text-base font-bold">{title}</h3>
        <p className="text-xs leading-relaxed text-ink-secondary">{description}</p>
      </div>
      <button
        onClick={onClick}
        disabled={disabled}
        className={primary ? "btn-primary w-full" : "btn-secondary w-full"}
      >
        <Download className="h-4 w-4" />
        {buttonLabel}
      </button>
    </div>
  );
}
