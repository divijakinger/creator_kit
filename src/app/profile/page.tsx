"use client";

import React, { useState } from "react";
import { Cloud, RotateCcw, Save, Sparkles, Upload } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { useTheme } from "@/components/ThemeProvider";
import { fileToDataUrl } from "@/lib/reminders";
import { ClockStartMode } from "@/types/database";

export default function ProfileSettingsPage() {
  const { data, isCloudMode, updateProfile, resetDemoData, toast } = useApp();
  const { theme, setTheme } = useTheme();
  const [form, setForm] = useState(data.profile);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(form);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "logo_url" | "signature_url"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 600_000) {
      toast("Please use an image under 600 KB.", "error");
      return;
    }
    const dataUrl = await fileToDataUrl(file);
    setForm((prev) => ({ ...prev, [field]: dataUrl }));
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Profile &amp; Settings</h1>
        <p className="text-xs text-ink-muted">
          These details auto-fill every PDF invoice and reminder message
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {/* Appearance */}
        <section className="card p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold">Appearance</h2>
            <p className="text-xs text-ink-muted">Choose Light or Dark theme</p>
          </div>
          <div className="flex rounded-xl border border-line bg-surface-muted p-1">
            {(["light", "dark"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize transition ${
                  theme === t ? "bg-surface-raised text-ink shadow-sm" : "text-ink-secondary"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </section>

        {/* Creator & Business */}
        <section className="card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
            Creator / Business Details
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-base">Full Name</label>
              <input
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">Business / Studio Name</label>
              <input
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-base"
              />
            </div>
          </div>
          <div>
            <label className="label-base">Billing Address</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-base"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-base">PAN</label>
              <input
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                className="input-base font-mono uppercase"
              />
            </div>
            <div>
              <label className="label-base">GSTIN (Optional)</label>
              <input
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                className="input-base font-mono uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line bg-surface-muted/50 p-3 text-xs font-medium hover:bg-surface-muted">
              {form.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.logo_url} alt="Logo" className="h-10 w-10 rounded object-contain bg-white" />
              ) : (
                <Upload className="h-5 w-5 text-ink-muted" />
              )}
              <span>{form.logo_url ? "Change Invoice Logo" : "Upload Logo (PNG/JPG)"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => handleImageUpload(e, "logo_url")}
              />
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line bg-surface-muted/50 p-3 text-xs font-medium hover:bg-surface-muted">
              {form.signature_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.signature_url} alt="Signature" className="h-10 w-20 rounded object-contain bg-white" />
              ) : (
                <Upload className="h-5 w-5 text-ink-muted" />
              )}
              <span>{form.signature_url ? "Change Signature" : "Upload Signature"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => handleImageUpload(e, "signature_url")}
              />
            </label>
          </div>
        </section>

        {/* Bank / UPI */}
        <section className="card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
            Bank &amp; UPI Details (Shown on Invoices)
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-base">Account Holder Name</label>
              <input
                value={form.bank_account_name}
                onChange={(e) => setForm({ ...form, bank_account_name: e.target.value })}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">Bank Name</label>
              <input
                value={form.bank_name}
                onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                className="input-base"
              />
            </div>
            <div>
              <label className="label-base">Account Number</label>
              <input
                value={form.bank_account_number}
                onChange={(e) => setForm({ ...form, bank_account_number: e.target.value })}
                className="input-base font-mono"
              />
            </div>
            <div>
              <label className="label-base">IFSC Code</label>
              <input
                value={form.bank_ifsc}
                onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value.toUpperCase() })}
                className="input-base font-mono uppercase"
              />
            </div>
          </div>
          <div>
            <label className="label-base">UPI ID</label>
            <input
              value={form.upi_id}
              onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
              placeholder="name@okhdfcbank"
              className="input-base font-mono"
            />
          </div>
        </section>

        {/* Invoice Defaults */}
        <section className="card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
            Invoice Defaults
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="label-base">Prefix</label>
              <input
                value={form.invoice_prefix}
                onChange={(e) => setForm({ ...form, invoice_prefix: e.target.value.toUpperCase() })}
                className="input-base font-mono uppercase"
              />
            </div>
            <div>
              <label className="label-base">Next Seq #</label>
              <input
                type="number"
                min="1"
                value={form.next_invoice_seq}
                onChange={(e) => setForm({ ...form, next_invoice_seq: Number(e.target.value) || 1 })}
                className="input-base tabular"
              />
            </div>
            <div>
              <label className="label-base">Default Terms (Days)</label>
              <input
                type="number"
                min="0"
                value={form.default_payment_terms}
                onChange={(e) =>
                  setForm({ ...form, default_payment_terms: Number(e.target.value) || 30 })
                }
                className="input-base tabular"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label-base">Default Clock Start</label>
              <select
                value={form.default_clock_start}
                onChange={(e) =>
                  setForm({ ...form, default_clock_start: e.target.value as ClockStartMode })
                }
                className="input-base"
              >
                <option value="invoice_date">Invoice Date</option>
                <option value="go_live_date">Go-Live Date</option>
              </select>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-muted/40 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-bold">Default GST On</p>
                <p className="text-[11px] text-ink-muted">{form.default_gst_rate}% rate</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, default_gst_enabled: !form.default_gst_enabled })
                }
                className={`relative h-7 w-12 rounded-full transition ${
                  form.default_gst_enabled ? "bg-brand-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                    form.default_gst_enabled ? "left-6" : "left-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Reminders */}
        <section id="reminders" className="card p-5 space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
            Reminders &amp; WhatsApp Template
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
            {[
              { key: "reminder_content_3d", label: "Content deadline: 3 days before" },
              { key: "reminder_content_1d", label: "Content deadline: 1 day before" },
              { key: "reminder_payment_7d", label: "Payment due: 7 days before" },
              { key: "reminder_payment_due", label: "Payment due: on due date" },
              { key: "reminder_payment_overdue_3d", label: "Overdue: repeat every 3 days" },
              { key: "email_reminders_enabled", label: "Email reminder digests" },
            ].map((item) => {
              const checked = Boolean(form[item.key as keyof typeof form]);
              return (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-muted/40 px-3 py-2.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span className="font-medium text-ink">{item.label}</span>
                </label>
              );
            })}
          </div>
          <div>
            <label className="label-base">
              Payment Reminder Template
            </label>
            <p className="mb-1.5 text-[11px] text-ink-muted">
              Variables: <code>{"{{contact}} {{brand}} {{invoice_no}} {{amount}} {{campaign}} {{due_date}} {{status_text}} {{upi}} {{creator_name}}"}</code>
            </p>
            <textarea
              rows={6}
              value={form.reminder_template}
              onChange={(e) => setForm({ ...form, reminder_template: e.target.value })}
              className="input-base !min-h-[130px] text-xs leading-relaxed"
            />
          </div>
        </section>

        <button type="submit" disabled={saving} className="btn-primary w-full sm:w-auto sm:px-8">
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save All Settings"}
        </button>
      </form>

      {/* Cloud Sync / Supabase */}
      <section id="cloud" className="card p-5 space-y-3">
        <div className="flex items-center gap-2">
          {isCloudMode ? (
            <Cloud className="h-5 w-5 text-emerald-500" />
          ) : (
            <Sparkles className="h-5 w-5 text-amber-500" />
          )}
          <h2 className="text-base font-bold">
            {isCloudMode ? "Supabase Cloud Sync Active" : "Local Storage Mode"}
          </h2>
        </div>
        {isCloudMode ? (
          <p className="text-xs text-ink-secondary leading-relaxed">
            Your collaborations, invoices, payments, and uploaded documents are stored securely in your private Supabase Postgres &amp; Storage project with Row Level Security.
          </p>
        ) : (
          <div className="space-y-3 text-xs text-ink-secondary leading-relaxed">
            <p>
              To sync securely across your phone and laptop with Google/Email login and cloud file storage:
            </p>
            <ol className="list-decimal pl-5 space-y-1">
              <li>Create a free project at supabase.com.</li>
              <li>Run <code className="rounded bg-surface-muted px-1 font-mono">supabase/schema.sql</code> in the SQL Editor.</li>
              <li>Add <code className="rounded bg-surface-muted px-1 font-mono">NEXT_PUBLIC_SUPABASE_URL</code> &amp; <code className="rounded bg-surface-muted px-1 font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to <code className="rounded bg-surface-muted px-1 font-mono">.env.local</code> (and Vercel).</li>
            </ol>
            <button
              type="button"
              onClick={() => {
                if (confirm("Clear all locally saved brands, collabs, invoices and settings?")) {
                  resetDemoData();
                }
              }}
              className="btn-secondary !min-h-[38px] text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Local Data
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
