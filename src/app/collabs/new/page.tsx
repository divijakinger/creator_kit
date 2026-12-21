"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CollabForm } from "@/components/CollabForm";

export default function NewCollabPage() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/collabs" className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-raised hover:bg-surface-muted">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Add Brand Collab</h1>
          <p className="text-xs text-ink-muted">Under 60 seconds from your phone</p>
        </div>
      </div>
      <CollabForm />
    </div>
  );
}
