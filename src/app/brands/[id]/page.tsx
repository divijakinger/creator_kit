"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Edit3,
  Mail,
  MessageCircle,
  Phone,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { DOCUMENT_TAG_LABELS, STATUS_CONFIG } from "@/lib/constants";
import { formatBytes, formatDateShort, formatINR } from "@/lib/format";
import { computePaymentTimeline } from "@/lib/payment-logic";
import { getWhatsAppShareUrl } from "@/lib/pdf-generator";
import { getDocumentDownloadUrl } from "@/lib/reminders";
import { PaymentCountdownBar } from "@/components/PaymentCountdownBar";

export default function BrandDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data, updateBrand, deleteBrand, toast } = useApp();
  const brand = data.brands.find((b) => b.id === params.id);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(brand?.name || "");
  const [contact, setContact] = useState(brand?.contact_person || "");
  const [email, setEmail] = useState(brand?.email || "");
  const [phone, setPhone] = useState(brand?.phone || "");
  const [address, setAddress] = useState(brand?.address || "");
  const [gstin, setGstin] = useState(brand?.gstin || "");
  const [notes, setNotes] = useState(brand?.notes || "");

  if (!brand) {
    return (
      <div className="card p-10 text-center">
        <p className="font-bold">Brand not found</p>
        <Link href="/brands" className="btn-primary mt-4">
          Back to Brands
        </Link>
      </div>
    );
  }

  const collabs = data.collabs.filter((c) => c.brand_id === brand.id);
  const invoices = data.invoices.filter((i) => i.brand_id === brand.id);
  const docs = data.documents.filter(
    (d) => d.brand_id === brand.id || collabs.some((c) => c.id === d.collab_id)
  );

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateBrand(brand.id, {
      name: name.trim(),
      contact_person: contact.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
      gstin: gstin.trim().toUpperCase(),
      notes: notes.trim(),
    });
    setEditing(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/brands"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-raised hover:bg-surface-muted"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">{brand.name}</h1>
            <p className="text-xs text-ink-muted">{brand.contact_person || "Brand Partner"}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setEditing((v) => !v)}
            className="btn-secondary !min-h-[40px] !px-3 text-xs"
          >
            <Edit3 className="h-3.5 w-3.5" />
            {editing ? "Close" : "Edit"}
          </button>
          <button
            onClick={async () => {
              const res = await deleteBrand(brand.id);
              if (res.error) toast(res.error, "error");
              else router.push("/brands");
            }}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-raised text-ink-muted hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={saveEdit} className="card p-5 space-y-3 max-w-xl">
          <input value={name} onChange={(e) => setName(e.target.value)} required className="input-base" placeholder="Brand name" />
          <div className="grid grid-cols-2 gap-3">
            <input value={contact} onChange={(e) => setContact(e.target.value)} className="input-base" placeholder="Contact person" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-base" placeholder="Phone" />
          </div>
          <input value={email} onChange={(e) => setEmail(e.target.value)} className="input-base" placeholder="Email" />
          <input value={address} onChange={(e) => setAddress(e.target.value)} className="input-base" placeholder="Address" />
          <input value={gstin} onChange={(e) => setGstin(e.target.value)} className="input-base font-mono uppercase" placeholder="GSTIN" />
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="input-base !min-h-[68px]" placeholder="Notes" />
          <button type="submit" className="btn-primary">
            Save Changes
          </button>
        </form>
      ) : (
        <div className="card p-5 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 text-sm">
            {brand.address && <p className="text-ink-secondary text-xs">{brand.address}</p>}
            {brand.email && <p className="text-xs text-ink-secondary">{brand.email}</p>}
            {brand.phone && <p className="text-xs text-ink-secondary tabular">{brand.phone}</p>}
            {brand.gstin && <p className="text-xs font-mono font-semibold text-ink">GSTIN: {brand.gstin}</p>}
            {brand.notes && <p className="pt-2 text-xs text-ink-muted italic">{brand.notes}</p>}
          </div>
          <div className="flex gap-2">
            {brand.phone && (
              <>
                <a href={`tel:${brand.phone}`} className="btn-secondary !min-h-[38px] !px-3 text-xs">
                  <Phone className="h-3.5 w-3.5" />
                  Call
                </a>
                <a
                  href={getWhatsAppShareUrl(brand.phone, `Hi ${brand.contact_person || "team"},`)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary !min-h-[38px] !px-3 text-xs"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  WhatsApp
                </a>
              </>
            )}
            {brand.email && (
              <a href={`mailto:${brand.email}`} className="btn-secondary !min-h-[38px] !px-3 text-xs">
                <Mail className="h-3.5 w-3.5" />
                Email
              </a>
            )}
          </div>
        </div>
      )}

      {/* Collabs */}
      <section className="card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
            Collaborations ({collabs.length})
          </h2>
          <Link href="/collabs/new" className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
            + Add Collab
          </Link>
        </div>
        {collabs.length === 0 ? (
          <p className="text-xs text-ink-muted">No collabs with this brand yet.</p>
        ) : (
          <div className="space-y-2.5">
            {collabs.map((c) => {
              const meta = STATUS_CONFIG[c.status];
              return (
                <Link
                  key={c.id}
                  href={`/collabs/${c.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/40 p-3 hover:border-brand-400"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{c.campaign_name}</p>
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.color}`}>
                      {meta.shortLabel}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold tabular text-ink shrink-0">
                    {c.collab_type === "barter" ? "Barter" : formatINR(c.locked_fee)}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Invoices */}
      <section className="card p-5 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
          Invoices ({invoices.length})
        </h2>
        {invoices.length === 0 ? (
          <p className="text-xs text-ink-muted">No invoices issued yet.</p>
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => {
              const tl = computePaymentTimeline(inv, data.payments);
              return (
                <Link
                  key={inv.id}
                  href={`/invoices/${inv.id}`}
                  className="block rounded-xl border border-line bg-surface-muted/40 p-3.5 space-y-2 hover:border-brand-400"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-brand-600 dark:text-brand-400">
                      {inv.invoice_number}
                    </span>
                    <span className="text-sm font-extrabold tabular">{formatINR(inv.total_amount)}</span>
                  </div>
                  <PaymentCountdownBar timeline={tl} compact />
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Documents */}
      <section className="card p-5 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink-secondary">
          Documents ({docs.length})
        </h2>
        {docs.length === 0 ? (
          <p className="text-xs text-ink-muted">No documents attached for this brand.</p>
        ) : (
          <div className="space-y-2">
            {docs.map((doc) => {
              const tag = DOCUMENT_TAG_LABELS[doc.tag];
              const url = getDocumentDownloadUrl(doc);
              return (
                <div key={doc.id} className="flex items-center justify-between rounded-xl border border-line bg-surface-muted/40 p-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{doc.name}</p>
                    <p className="text-ink-muted mt-0.5">
                      <span className={`mr-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${tag.color}`}>
                        {tag.label}
                      </span>
                      {formatBytes(doc.size_bytes)} · {formatDateShort(doc.created_at)}
                    </p>
                  </div>
                  {url && (
                    <a href={url} download={doc.name} className="p-2 text-ink-secondary hover:text-ink">
                      <Download className="h-4 w-4" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
