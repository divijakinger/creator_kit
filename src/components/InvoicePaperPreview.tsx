"use client";

import React from "react";
import { Brand, Invoice, Profile } from "@/types/database";
import { formatDateShort, formatINR } from "@/lib/format";

export function InvoicePaperPreview({
  invoice,
  brand,
  profile,
}: {
  invoice: Omit<Invoice, "id" | "user_id" | "created_at" | "updated_at">;
  brand: Brand | null | undefined;
  profile: Profile;
}) {
  const bank = invoice.bank_snapshot;
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-lg">
      <div className="h-2 w-full bg-gradient-to-r from-brand-600 to-violet-600" />
      <div className="p-5 sm:p-7 space-y-6 text-xs">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-start gap-3">
            {profile.logo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.logo_url}
                alt="Logo"
                className="h-11 w-11 rounded-lg object-contain border border-slate-100"
              />
            )}
            <div className="space-y-0.5">
              <p className="text-base font-extrabold text-slate-900">
                {profile.business_name || profile.full_name || "Creator Studio"}
              </p>
              {profile.business_name && profile.full_name && (
                <p className="text-slate-600">{profile.full_name}</p>
              )}
              {profile.address && (
                <p className="max-w-[240px] text-slate-500 leading-relaxed">{profile.address}</p>
              )}
              {(profile.email || profile.phone) && (
                <p className="text-slate-500">
                  {[profile.email, profile.phone].filter(Boolean).join(" · ")}
                </p>
              )}
              {profile.pan && <p className="text-slate-600 font-medium">PAN: {profile.pan.toUpperCase()}</p>}
              {invoice.gst_enabled && profile.gstin && (
                <p className="text-slate-600 font-medium">GSTIN: {profile.gstin.toUpperCase()}</p>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right space-y-1">
            <p className="text-lg font-extrabold tracking-tight text-brand-600">
              {invoice.gst_enabled ? "TAX INVOICE" : "INVOICE"}
            </p>
            <p className="font-mono text-sm font-bold text-slate-900">{invoice.invoice_number}</p>
            <p className="text-slate-500 tabular">Date: {formatDateShort(invoice.invoice_date)}</p>
            <p className="text-slate-500 tabular">Due: {formatDateShort(invoice.due_date)}</p>
            <p className="text-slate-500">Terms: Net {invoice.payment_terms_days} days</p>
          </div>
        </div>

        {/* Bill To */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bill To</p>
          <p className="mt-1 text-sm font-bold text-slate-900">{brand?.name || "Select a brand"}</p>
          {brand?.contact_person && <p className="text-slate-600">Attn: {brand.contact_person}</p>}
          {brand?.address && <p className="max-w-sm text-slate-500">{brand.address}</p>}
          {(brand?.email || brand?.phone) && (
            <p className="text-slate-500">{[brand.email, brand.phone].filter(Boolean).join(" · ")}</p>
          )}
          {brand?.gstin && <p className="text-slate-600 font-medium">GSTIN: {brand.gstin.toUpperCase()}</p>}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                <th className="py-2.5 px-3 rounded-l-lg">Description</th>
                <th className="py-2.5 px-2 text-center">Qty</th>
                <th className="py-2.5 px-2 text-right">Rate</th>
                <th className="py-2.5 px-3 text-right rounded-r-lg">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.line_items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-3 font-medium text-slate-800">
                    {item.description || "Deliverable"}
                  </td>
                  <td className="py-3 px-2 text-center tabular text-slate-600">{item.quantity}</td>
                  <td className="py-3 px-2 text-right tabular text-slate-600">
                    {formatINR(item.rate)}
                  </td>
                  <td className="py-3 px-3 text-right font-bold tabular text-slate-900">
                    {formatINR(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Bank Details + Totals */}
        <div className="grid gap-5 sm:grid-cols-2 pt-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-brand-600">
              Payment Details
            </p>
            {bank.bank_account_name && <p className="text-slate-700">Name: <strong>{bank.bank_account_name}</strong></p>}
            {bank.bank_name && <p className="text-slate-700">Bank: {bank.bank_name}</p>}
            {bank.bank_account_number && <p className="text-slate-700 font-mono">A/C: {bank.bank_account_number}</p>}
            {bank.bank_ifsc && <p className="text-slate-700 font-mono">IFSC: {bank.bank_ifsc}</p>}
            {bank.upi_id && <p className="text-slate-800 font-semibold">UPI: {bank.upi_id}</p>}
          </div>

          <div className="space-y-1.5 text-right">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular font-medium">{formatINR(invoice.subtotal)}</span>
            </div>
            {invoice.gst_enabled && invoice.gst_rate > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>GST ({invoice.gst_rate}%)</span>
                <span className="tabular font-medium">{formatINR(invoice.gst_amount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
              <span>Total</span>
              <span className="tabular">{formatINR(invoice.total_amount)}</span>
            </div>
            {invoice.tds_percent > 0 && (
              <>
                <div className="flex justify-between text-slate-500">
                  <span>Expected TDS ({invoice.tds_percent}%)</span>
                  <span className="tabular">- {formatINR(invoice.tds_expected_amount)}</span>
                </div>
                <div className="flex justify-between font-bold text-brand-600">
                  <span>Net Bank Payable</span>
                  <span className="tabular">{formatINR(invoice.net_payable)}</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Notes + Signature */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
          <div className="max-w-xs space-y-2 text-[11px] text-slate-500">
            {invoice.notes && <p>{invoice.notes}</p>}
            {invoice.terms_text && <p className="italic">{invoice.terms_text}</p>}
          </div>
          <div className="text-right">
            {profile.signature_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.signature_url}
                alt="Signature"
                className="ml-auto mb-1 h-9 object-contain"
              />
            )}
            <div className="w-32 border-t border-slate-300 pt-1 text-[10px] text-slate-500">
              Authorized Signatory
            </div>
            <p className="text-[11px] font-bold text-slate-800">{profile.full_name}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
