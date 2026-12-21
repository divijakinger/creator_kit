"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  HandCoins,
  Mail,
  MessageCircle,
  Send,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { buildRemindersList } from "@/lib/reminders";
import { getEmailShareUrl, getWhatsAppShareUrl } from "@/lib/pdf-generator";
import { EmptyState } from "@/components/EmptyState";

export default function RemindersPage() {
  const { data, openPaymentModal, toast } = useApp();
  const [editedMessages, setEditedMessages] = useState<Record<string, string>>({});

  const reminders = useMemo(
    () =>
      buildRemindersList(
        data.profile,
        data.brands,
        data.collabs,
        data.invoices,
        data.payments
      ),
    [data]
  );

  const handleEnableNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast("Browser notifications are not supported on this device.", "info");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      new Notification("Brand Collab Tracker", {
        body:
          reminders.length > 0
            ? `You have ${reminders.length} active reminder(s) needing attention.`
            : "Reminders enabled! You'll be notified before deadlines and due dates.",
        icon: "/icon-192.png",
      });
      toast("Notifications enabled!");
    } else {
      toast("Notification permission was denied.", "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Reminders</h1>
          <p className="text-xs text-ink-muted">
            Overdue follow-ups, due within 7 days &amp; upcoming content deadlines
          </p>
        </div>
        <button onClick={handleEnableNotifications} className="btn-secondary !min-h-[40px] text-xs">
          <Bell className="h-3.5 w-3.5" />
          Enable Push Alerts
        </button>
      </div>

      {reminders.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-emerald-500" />}
          title="All clear!"
          description="No overdue payments, due-soon invoices, or urgent content deadlines right now."
          actionLabel="Go to Dashboard"
          actionHref="/"
        />
      ) : (
        <div className="space-y-4">
          {reminders.map((item) => {
            const draft = editedMessages[item.id] ?? item.messageText;
            const isOverdue = item.kind === "overdue";
            const isDueSoon = item.kind === "due_soon";
            return (
              <div
                key={item.id}
                className={`card p-4 sm:p-5 space-y-3 border-l-4 ${
                  isOverdue
                    ? "border-l-red-500"
                    : isDueSoon
                    ? "border-l-amber-500"
                    : "border-l-brand-500"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isOverdue
                            ? "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                            : isDueSoon
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            : "bg-brand-100 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300"
                        }`}
                      >
                        {isOverdue ? (
                          <AlertCircle className="h-3 w-3" />
                        ) : isDueSoon ? (
                          <Clock className="h-3 w-3" />
                        ) : (
                          <CalendarClock className="h-3 w-3" />
                        )}
                        {isOverdue ? "Overdue" : isDueSoon ? "Due Soon" : "Content Due"}
                      </span>
                      <span className="text-[11px] font-medium text-ink-muted tabular">
                        {item.dateLabel}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-ink">{item.title}</h3>
                    <p className="text-xs font-semibold text-ink-secondary">{item.subtitle}</p>
                  </div>
                  {item.invoiceId ? (
                    <Link
                      href={`/invoices/${item.invoiceId}`}
                      className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                    >
                      View invoice
                    </Link>
                  ) : item.collabId ? (
                    <Link
                      href={`/collabs/${item.collabId}`}
                      className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                    >
                      View collab
                    </Link>
                  ) : null}
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                    Editable Follow-up Message
                  </label>
                  <textarea
                    rows={4}
                    value={draft}
                    onChange={(e) =>
                      setEditedMessages((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    className="input-base !min-h-[96px] text-xs leading-relaxed"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={getWhatsAppShareUrl(item.brand?.phone, draft)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-primary !bg-emerald-600 hover:!bg-emerald-700 !min-h-[40px] !px-3.5 text-xs"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Send on WhatsApp
                  </a>
                  <a
                    href={getEmailShareUrl(item.brand?.email, item.emailSubject, draft)}
                    className="btn-secondary !min-h-[40px] !px-3.5 text-xs"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Send Email
                  </a>
                  {item.invoiceId && (
                    <button
                      onClick={() => openPaymentModal(item.invoiceId!)}
                      className="btn-secondary !min-h-[40px] !px-3.5 text-xs ml-auto"
                    >
                      <HandCoins className="h-3.5 w-3.5" />
                      Record Payment
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="card p-4 flex items-center justify-between gap-3 text-xs text-ink-secondary">
        <span className="flex items-center gap-2">
          <Send className="h-4 w-4 text-brand-500" />
          Customize your default reminder cadence &amp; message template in Settings.
        </span>
        <Link href="/profile#reminders" className="font-semibold text-brand-600 hover:underline dark:text-brand-400 shrink-0">
          Edit template
        </Link>
      </div>
    </div>
  );
}
