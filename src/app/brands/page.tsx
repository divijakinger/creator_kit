"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Plus, Search, X } from "lucide-react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { useApp } from "@/components/AppProvider";
import { computePaymentTimeline } from "@/lib/payment-logic";
import { formatINR } from "@/lib/format";
import { EmptyState } from "@/components/EmptyState";

export default function BrandsPage() {
  const { data, addBrand } = useApp();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [notes, setNotes] = useState("");

  const statsByBrand = useMemo(() => {
    return data.brands
      .filter((b) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return `${b.name} ${b.contact_person} ${b.email}`.toLowerCase().includes(q);
      })
      .map((brand) => {
        const collabs = data.collabs.filter((c) => c.brand_id === brand.id);
        const invoices = data.invoices.filter((i) => i.brand_id === brand.id);
        let earned = 0;
        let pending = 0;
        let overdue = 0;
        const daysList: number[] = [];

        for (const inv of invoices) {
          const tl = computePaymentTimeline(inv, data.payments);
          earned += tl.totalPaid;
          if (tl.state !== "paid") {
            pending += tl.remainingBalance;
            if (tl.isOverdue) overdue += tl.remainingBalance;
          } else {
            const invPays = data.payments.filter((p) => p.invoice_id === inv.id);
            if (invPays.length > 0) {
              const latest = invPays.sort((a, b) => b.date_received.localeCompare(a.date_received))[0];
              daysList.push(
                Math.max(0, differenceInCalendarDays(parseISO(latest.date_received), parseISO(inv.invoice_date)))
              );
            }
          }
        }
        const avgDays = daysList.length > 0 ? Math.round(daysList.reduce((a, b) => a + b, 0) / daysList.length) : null;
        return { brand, collabCount: collabs.length, earned, pending, overdue, avgDays };
      })
      .sort((a, b) => b.overdue - a.overdue || b.pending - a.pending || b.earned - a.earned);
  }, [data, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addBrand({
      name: name.trim(),
      contact_person: contact.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      gstin: gstin.trim().toUpperCase(),
      notes: notes.trim(),
    });
    setName("");
    setContact("");
    setEmail("");
    setPhone("");
    setAddress("");
    setGstin("");
    setNotes("");
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Brands</h1>
          <p className="text-xs text-ink-muted">
            {data.brands.length} brand partners · Track payment speed &amp; totals
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="btn-primary !min-h-[40px] !px-3.5 text-xs sm:text-sm"
        >
          <Plus className="h-4 w-4" />
          Add Brand
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search brands or contact person..."
          className="input-base pl-10"
        />
      </div>

      {statsByBrand.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No brands yet"
          description="Save brand contacts, GSTIN, and payment speed in one directory."
          actionLabel="Add Brand"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {statsByBrand.map(({ brand, collabCount, earned, pending, overdue, avgDays }) => (
            <Link
              key={brand.id}
              href={`/brands/${brand.id}`}
              className="card p-4 space-y-3 transition hover:border-brand-400"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-ink">{brand.name}</h3>
                  <p className="truncate text-xs text-ink-secondary">
                    {brand.contact_person || brand.email || "No contact info"}
                  </p>
                </div>
                <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary tabular shrink-0">
                  {collabCount} {collabCount === 1 ? "collab" : "collabs"}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-muted/60 p-2.5 text-center">
                <div>
                  <p className="text-[10px] font-semibold uppercase text-ink-muted">Paid</p>
                  <p className="text-xs font-extrabold tabular text-ink">{formatINR(earned)}</p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-ink-muted">Pending</p>
                  <p
                    className={`text-xs font-extrabold tabular ${
                      overdue > 0 ? "text-red-600 dark:text-red-400" : "text-ink"
                    }`}
                  >
                    {formatINR(pending)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase text-ink-muted">Avg Pay</p>
                  <p className="text-xs font-extrabold tabular text-ink">
                    {avgDays !== null ? `${avgDays}d` : "—"}
                  </p>
                </div>
              </div>

              {overdue > 0 && (
                <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                  {formatINR(overdue)} overdue
                </p>
              )}
            </Link>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line bg-surface-raised p-5 sm:rounded-3xl safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Brand</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <div>
                <label className="label-base">Brand Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sugar Cosmetics"
                  className="input-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-base">Contact Person</label>
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Name"
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="label-base">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className="input-base"
                  />
                </div>
              </div>
              <div>
                <label className="label-base">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="partnerships@brand.com"
                  className="input-base"
                />
              </div>
              <div>
                <label className="label-base">Billing Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="City, State, PIN"
                  className="input-base"
                />
              </div>
              <div>
                <label className="label-base">GSTIN (Optional)</label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  placeholder="27AABCN1234A1Z1"
                  className="input-base font-mono uppercase"
                />
              </div>
              <div>
                <label className="label-base">Notes (payment habits, POC tips)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-base !min-h-[68px]"
                />
              </div>
              <div className="flex gap-2.5 pt-1">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary flex-1">
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Save Brand
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
