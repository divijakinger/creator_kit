"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { CollabForm } from "@/components/CollabForm";

export default function EditCollabPage() {
  const params = useParams<{ id: string }>();
  const { data } = useApp();
  const collab = data.collabs.find((c) => c.id === params.id);

  if (!collab) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold">Collab not found.</p>
        <Link href="/collabs" className="btn-primary mt-4">
          Back to Collabs
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link
          href={`/collabs/${collab.id}`}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-raised hover:bg-surface-muted"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Edit Collab</h1>
          <p className="text-xs text-ink-muted">{collab.campaign_name}</p>
        </div>
      </div>
      <CollabForm existing={collab} />
    </div>
  );
}
