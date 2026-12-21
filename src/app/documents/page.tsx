"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { DOCUMENT_TAG_LABELS } from "@/lib/constants";
import { formatBytes, formatDateShort } from "@/lib/format";
import { getDocumentDownloadUrl } from "@/lib/reminders";
import { DocumentTag } from "@/types/database";
import { EmptyState } from "@/components/EmptyState";

export default function DocumentsVaultPage() {
  const { data, uploadDocument, deleteDocument } = useApp();
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [uploadTag, setUploadTag] = useState<DocumentTag>("contract");
  const [uploadCollabId, setUploadCollabId] = useState<string>(data.collabs[0]?.id || "");
  const [uploading, setUploading] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.documents.filter((doc) => {
      if (tagFilter !== "all" && doc.tag !== tagFilter) return false;
      if (q) {
        const collab = data.collabs.find((c) => c.id === doc.collab_id);
        const brand = data.brands.find((b) => b.id === doc.brand_id);
        const hay = `${doc.name} ${collab?.campaign_name || ""} ${brand?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, search, tagFilter]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const collab = data.collabs.find((c) => c.id === uploadCollabId);
      await uploadDocument({
        file,
        tag: uploadTag,
        collabId: collab?.id || null,
        brandId: collab?.brand_id || null,
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Documents Vault</h1>
        <p className="text-xs text-ink-muted">
          Contracts, briefs, deal chat screenshots, invoice PDFs &amp; payment proofs
        </p>
      </div>

      {/* Upload Box */}
      <div className="card p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label-base">Attach to Collab</label>
            <select
              value={uploadCollabId}
              onChange={(e) => setUploadCollabId(e.target.value)}
              className="input-base"
            >
              <option value="">General (no specific collab)</option>
              {data.collabs.map((c) => {
                const b = data.brands.find((br) => br.id === c.brand_id);
                return (
                  <option key={c.id} value={c.id}>
                    {b?.name} — {c.campaign_name}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="label-base">Document Tag</label>
            <select
              value={uploadTag}
              onChange={(e) => setUploadTag(e.target.value as DocumentTag)}
              className="input-base"
            >
              {Object.entries(DOCUMENT_TAG_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="btn-primary cursor-pointer text-xs sm:text-sm">
            <Upload className="h-4 w-4" />
            {uploading ? "Uploading..." : "Upload File / PDF"}
            <input
              type="file"
              accept="application/pdf,image/*"
              className="hidden"
              onChange={handleUpload}
            />
          </label>
          <label className="btn-secondary cursor-pointer text-xs sm:text-sm">
            <Camera className="h-4 w-4" />
            Take Photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleUpload}
            />
          </label>
        </div>
      </div>

      {/* Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files, brands, campaigns..."
            className="input-base pl-10"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            onClick={() => setTagFilter("all")}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
              tagFilter === "all"
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-line bg-surface-raised text-ink-secondary"
            }`}
          >
            All ({data.documents.length})
          </button>
          {Object.entries(DOCUMENT_TAG_LABELS).map(([k, v]) => (
            <button
              key={k}
              onClick={() => setTagFilter(k)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                tagFilter === k
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-line bg-surface-raised text-ink-secondary"
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No documents here"
          description="Upload contracts, briefs, chat screenshots or payment proofs above."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((doc) => {
            const tag = DOCUMENT_TAG_LABELS[doc.tag];
            const brand = data.brands.find((b) => b.id === doc.brand_id);
            const collab = data.collabs.find((c) => c.id === doc.collab_id);
            const url = getDocumentDownloadUrl(doc);
            const isImage = doc.mime_type.startsWith("image/");
            return (
              <div key={doc.id} className="card p-4 flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-muted text-ink-muted">
                  {isImage && url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={doc.name} className="h-full w-full object-cover" />
                  ) : isImage ? (
                    <ImageIcon className="h-5 w-5" />
                  ) : (
                    <FileText className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{doc.name}</p>
                  <p className="truncate text-xs text-ink-secondary">
                    {brand?.name || "General"}
                    {collab ? ` · ${collab.campaign_name}` : ""}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tag.color}`}>
                      {tag.label}
                    </span>
                    <span className="text-[11px] text-ink-muted tabular">
                      {formatBytes(doc.size_bytes)} · {formatDateShort(doc.created_at)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  {url && (
                    <a
                      href={url}
                      download={doc.name}
                      className="rounded-lg p-2 text-ink-secondary hover:bg-surface-muted"
                      aria-label="Download"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    onClick={() => deleteDocument(doc.id)}
                    className="rounded-lg p-2 text-ink-muted hover:text-red-600"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
