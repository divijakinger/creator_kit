"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";
import { useApp } from "./AppProvider";
import {
  ALL_STATUSES,
  DELIVERABLE_LABELS,
  PAYMENT_TERMS_PRESETS,
  STATUS_CONFIG,
} from "@/lib/constants";
import { formatDateShort, generateId, todayISO } from "@/lib/format";
import { computeDueDate } from "@/lib/payment-logic";
import {
  ClockStartMode,
  Collab,
  CollabStatus,
  CollabType,
  DeliverableItem,
  DeliverableType,
  Platform,
} from "@/types/database";

export function CollabForm({ existing }: { existing?: Collab }) {
  const router = useRouter();
  const { data, addBrand, addCollab, updateCollab } = useApp();

  const [brandId, setBrandId] = useState(existing?.brand_id || data.brands[0]?.id || "");
  const [showNewBrand, setShowNewBrand] = useState(data.brands.length === 0);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandContact, setNewBrandContact] = useState("");
  const [newBrandEmail, setNewBrandEmail] = useState("");
  const [newBrandPhone, setNewBrandPhone] = useState("");

  const [campaignName, setCampaignName] = useState(existing?.campaign_name || "");
  const [platform, setPlatform] = useState<Platform>(existing?.platform || "instagram");
  const [collabType, setCollabType] = useState<CollabType>(existing?.collab_type || "paid");
  const [lockedFee, setLockedFee] = useState(existing ? String(existing.locked_fee) : "");
  const [barterValue, setBarterValue] = useState(
    existing?.barter_value ? String(existing.barter_value) : ""
  );
  const [status, setStatus] = useState<CollabStatus>(existing?.status || "locked");
  const [deliverables, setDeliverables] = useState<DeliverableItem[]>(
    existing?.deliverables?.length
      ? existing.deliverables
      : [
          { id: generateId(), type: "reel", quantity: 1 },
          { id: generateId(), type: "story", quantity: 2 },
        ]
  );

  const [lockedDate, setLockedDate] = useState(existing?.locked_date || todayISO());
  const [contentDueDate, setContentDueDate] = useState(existing?.content_due_date || "");
  const [goLiveDate, setGoLiveDate] = useState(existing?.go_live_date || "");
  const [clockStart, setClockStart] = useState<ClockStartMode>(
    existing?.clock_start || data.profile.default_clock_start || "invoice_date"
  );
  const [paymentTermsDays, setPaymentTermsDays] = useState<number>(
    existing?.payment_terms_days ?? data.profile.default_payment_terms ?? 30
  );
  const [usageRights, setUsageRights] = useState(existing?.usage_rights || "");
  const [revisionsNotes, setRevisionsNotes] = useState(existing?.revisions_notes || "");
  const [notes, setNotes] = useState(existing?.notes || "");
  const [saving, setSaving] = useState(false);

  const updateDeliverable = (id: string, patch: Partial<DeliverableItem>) => {
    setDeliverables((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignName.trim()) return;
    setSaving(true);

    try {
      let resolvedBrandId = brandId;
      if (showNewBrand && newBrandName.trim()) {
        const created = await addBrand({
          name: newBrandName.trim(),
          contact_person: newBrandContact.trim(),
          email: newBrandEmail.trim(),
          phone: newBrandPhone.trim(),
          address: "",
          gstin: "",
          notes: "",
        });
        resolvedBrandId = created.id;
      }

      if (!resolvedBrandId) {
        setSaving(false);
        return;
      }

      const payload = {
        brand_id: resolvedBrandId,
        campaign_name: campaignName.trim(),
        platform,
        deliverables: deliverables.filter((d) => d.quantity > 0),
        collab_type: collabType,
        locked_fee: collabType === "barter" ? 0 : Number(lockedFee) || 0,
        barter_value: barterValue ? Number(barterValue) : null,
        currency: "INR",
        status,
        locked_date: lockedDate || null,
        content_due_date: contentDueDate || null,
        go_live_date: goLiveDate || null,
        clock_start: clockStart,
        payment_terms_days: Math.max(0, Number(paymentTermsDays) || 0),
        usage_rights: usageRights.trim(),
        revisions_notes: revisionsNotes.trim(),
        notes: notes.trim(),
      };

      if (existing) {
        await updateCollab(existing.id, payload);
        router.push(`/collabs/${existing.id}`);
      } else {
        const created = await addCollab(payload);
        if (status === "invoiced") {
          router.push(`/invoices/new?collabId=${created.id}`);
        } else {
          router.push(`/collabs/${created.id}`);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-2xl">
      {/* Brand Picker or Quick Add */}
      <div className="card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
            1. Brand &amp; Campaign
          </h2>
          {data.brands.length > 0 && (
            <button
              type="button"
              onClick={() => setShowNewBrand((v) => !v)}
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              {showNewBrand ? "Pick existing brand" : "+ Quick add brand"}
            </button>
          )}
        </div>

        {showNewBrand ? (
          <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4 space-y-3 dark:border-brand-900/50 dark:bg-brand-950/20">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-brand-700 dark:text-brand-300">New Brand Details</p>
              {data.brands.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowNewBrand(false)}
                  className="text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <input
              type="text"
              required={showNewBrand}
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              placeholder="Brand name"
              className="input-base"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={newBrandContact}
                onChange={(e) => setNewBrandContact(e.target.value)}
                placeholder="Contact person"
                className="input-base"
              />
              <input
                type="tel"
                value={newBrandPhone}
                onChange={(e) => setNewBrandPhone(e.target.value)}
                placeholder="Phone / WhatsApp"
                className="input-base"
              />
            </div>
            <input
              type="email"
              value={newBrandEmail}
              onChange={(e) => setNewBrandEmail(e.target.value)}
              placeholder="Contact email"
              className="input-base"
            />
          </div>
        ) : (
          <div>
            <label className="label-base">Brand</label>
            <select
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              required
              className="input-base"
            >
              {data.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {b.contact_person ? `— ${b.contact_person}` : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="label-base">Campaign Name</label>
          <input
            type="text"
            required
            value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)}
            placeholder="e.g. Summer SPF Launch Reel"
            className="input-base"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-base">Platform</label>
            <div className="grid grid-cols-3 gap-2">
              {(["instagram", "youtube", "other"] as Platform[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatform(p)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize transition min-h-[44px] ${
                    platform === p
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                      : "border-line bg-surface-raised text-ink-secondary hover:bg-surface-muted"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label-base">Collab Type</label>
            <div className="grid grid-cols-3 gap-2">
              {(["paid", "barter", "hybrid"] as CollabType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCollabType(t)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize transition min-h-[44px] ${
                    collabType === t
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                      : "border-line bg-surface-raised text-ink-secondary hover:bg-surface-muted"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Fee & Deliverables */}
      <div className="card p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
          2. Fee &amp; Deliverables
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {collabType !== "barter" && (
            <div>
              <label className="label-base">Locked Fee (INR ₹)</label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                required={collabType === "paid"}
                value={lockedFee}
                onChange={(e) => setLockedFee(e.target.value)}
                placeholder="e.g. 50000"
                className="input-base tabular text-base font-bold"
              />
            </div>
          )}
          {(collabType === "barter" || collabType === "hybrid") && (
            <div>
              <label className="label-base">Barter Product Value (₹)</label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={barterValue}
                onChange={(e) => setBarterValue(e.target.value)}
                placeholder="e.g. 6500"
                className="input-base tabular"
              />
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="label-base !mb-0">Deliverables</label>
            <button
              type="button"
              onClick={() =>
                setDeliverables((prev) => [
                  ...prev,
                  { id: generateId(), type: "reel", quantity: 1 },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Add item
            </button>
          </div>
          {deliverables.map((del) => (
            <div key={del.id} className="flex items-center gap-2">
              <div className="flex items-center rounded-xl border border-line bg-surface-muted overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    updateDeliverable(del.id, { quantity: Math.max(1, del.quantity - 1) })
                  }
                  className="px-3 py-2 text-sm font-bold hover:bg-surface-raised min-h-[44px]"
                >
                  −
                </button>
                <span className="w-8 text-center text-sm font-bold tabular">{del.quantity}</span>
                <button
                  type="button"
                  onClick={() => updateDeliverable(del.id, { quantity: del.quantity + 1 })}
                  className="px-3 py-2 text-sm font-bold hover:bg-surface-raised min-h-[44px]"
                >
                  +
                </button>
              </div>
              <select
                value={del.type}
                onChange={(e) =>
                  updateDeliverable(del.id, { type: e.target.value as DeliverableType })
                }
                className="input-base flex-1"
              >
                {Object.entries(DELIVERABLE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.plural}
                  </option>
                ))}
              </select>
              {deliverables.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setDeliverables((prev) => prev.filter((item) => item.id !== del.id))
                  }
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Status & Dates */}
      <div className="card p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
          3. Status &amp; Timeline
        </h2>

        <div>
          <label className="label-base">Pipeline Status</label>
          <div className="flex flex-wrap gap-2">
            {ALL_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition border min-h-[36px] ${
                  status === s
                    ? "border-brand-600 bg-brand-600 text-white"
                    : "border-line bg-surface-muted/70 text-ink-secondary hover:bg-surface-muted"
                }`}
              >
                {STATUS_CONFIG[s].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="label-base">Locked Date</label>
            <input
              type="date"
              value={lockedDate}
              onChange={(e) => setLockedDate(e.target.value)}
              className="input-base"
            />
          </div>
          <div>
            <label className="label-base">Content Due</label>
            <input
              type="date"
              value={contentDueDate}
              onChange={(e) => setContentDueDate(e.target.value)}
              className="input-base"
            />
          </div>
          <div>
            <label className="label-base">Go-Live Date</label>
            <input
              type="date"
              value={goLiveDate}
              onChange={(e) => setGoLiveDate(e.target.value)}
              className="input-base"
            />
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-line bg-surface-muted/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="label-base !mb-0">Payment Timeline</label>
            {clockStart === "go_live_date" && goLiveDate && (
              <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300 tabular">
                Expected: {formatDateShort(computeDueDate(goLiveDate, paymentTermsDays))}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "go_live_date", label: "After Go-Live Date" },
              { id: "invoice_date", label: "From Invoice Date" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setClockStart(opt.id as ClockStartMode)}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition min-h-[44px] ${
                  clockStart === opt.id
                    ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                    : "border-line bg-surface-raised text-ink-secondary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-ink-secondary">
              How many days {clockStart === "go_live_date" ? "after go-live" : "after invoice date"} should you get paid?
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {PAYMENT_TERMS_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPaymentTermsDays(preset)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold min-h-[40px] tabular transition ${
                    paymentTermsDays === preset
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-line bg-surface-raised text-ink-secondary hover:bg-surface-muted"
                  }`}
                >
                  {preset}d
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="365"
                  value={paymentTermsDays}
                  onChange={(e) => setPaymentTermsDays(Math.max(0, Number(e.target.value) || 0))}
                  className="input-base w-20 !min-h-[40px] tabular text-center font-semibold"
                  aria-label="Custom payment days"
                />
                <span className="text-xs font-medium text-ink-muted">days</span>
              </div>
            </div>
            {clockStart === "go_live_date" && !goLiveDate && (
              <p className="mt-2 text-[11px] text-ink-muted">
                Set a Go-Live Date above to see your expected payment date automatically.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Extra Details */}
      <div className="card p-5 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
          4. Rights &amp; Notes (Optional)
        </h2>
        <div>
          <label className="label-base">Usage Rights / Exclusivity</label>
          <input
            type="text"
            value={usageRights}
            onChange={(e) => setUsageRights(e.target.value)}
            placeholder="e.g. 30 days paid ad whitelisting, 15 days exclusivity"
            className="input-base"
          />
        </div>
        <div>
          <label className="label-base">Revisions / Approval Notes</label>
          <input
            type="text"
            value={revisionsNotes}
            onChange={(e) => setRevisionsNotes(e.target.value)}
            placeholder="e.g. 1 free revision round included"
            className="input-base"
          />
        </div>
        <div>
          <label className="label-base">General Notes</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Deal chat highlights, shipping details, script links..."
            className="input-base !min-h-[88px] resize-none"
          />
        </div>
      </div>

      <div className="flex gap-3 pt-1">
        <button type="button" onClick={() => router.back()} className="btn-secondary flex-1 sm:flex-none sm:px-6">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary flex-1 sm:flex-none sm:px-8">
          {saving ? "Saving..." : existing ? "Save Changes" : "Save Collab"}
        </button>
      </div>
    </form>
  );
}
