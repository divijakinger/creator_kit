"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  Download,
  FileText,
  FolderOpen,
  HandCoins,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Plus,
  ReceiptIndianRupee,
  Settings,
  Sun,
  X,
  Cloud,
  Sparkles,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { useTheme } from "./ThemeProvider";
import { buildRemindersList } from "@/lib/reminders";
import { getAvailableFinancialYears } from "@/lib/format";
import { RecordPaymentModal } from "./RecordPaymentModal";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    ready,
    user,
    isCloudMode,
    data,
    selectedFY,
    setSelectedFY,
    quickAddOpen,
    setQuickAddOpen,
    openPaymentModal,
    signOut,
    toasts,
  } = useApp();
  const { theme, toggleTheme } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);

  const isLoginPage = pathname === "/login";
  const fyOptions = useMemo(() => getAvailableFinancialYears(3), []);

  const reminderCount = useMemo(() => {
    return buildRemindersList(
      data.profile,
      data.brands,
      data.collabs,
      data.invoices,
      data.payments
    ).length;
  }, [data]);

  if (isLoginPage) {
    return (
      <>
        {children}
        <ToastStack toasts={toasts} />
      </>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
          <p className="text-sm font-medium text-ink-secondary">Loading Brand Collab Tracker...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    router.replace("/login");
    return null;
  }

  const navItems = [
    { href: "/", label: "Dashboard", icon: Home },
    { href: "/collabs", label: "Collabs", icon: LayoutGrid },
    { href: "/invoices", label: "Invoices", icon: ReceiptIndianRupee },
    { href: "/brands", label: "Brands", icon: Building2 },
    { href: "/documents", label: "Documents", icon: FolderOpen },
    { href: "/reminders", label: "Reminders", icon: Bell, badge: reminderCount },
    { href: "/export", label: "Export & Tax", icon: Download },
    { href: "/profile", label: "Settings", icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface-raised lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-line px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-sm">
            <span className="text-lg font-extrabold">₹</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight">Collab Tracker</p>
            <p className="truncate text-[11px] text-ink-muted">
              {data.profile.business_name || data.profile.full_name || "Creator Studio"}
            </p>
          </div>
        </div>

        <div className="p-4">
          <Link
            href="/collabs/new"
            className="btn-primary w-full shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Collab
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navItems.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-brand-50 text-brand-700 dark:bg-brand-900/35 dark:text-brand-200"
                    : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-[18px] w-[18px]" />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white tabular">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-4 space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-xs text-ink-secondary">
            {isCloudMode ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                <span className="truncate font-medium">Supabase Cloud Sync</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <span className="truncate font-medium">Local Mode</span>
              </>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={toggleTheme}
              className="btn-ghost flex-1 justify-start px-2.5 text-xs"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <button
              onClick={async () => {
                await signOut();
                router.push("/login");
              }}
              className="btn-ghost px-2.5 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="lg:pl-64">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface-raised/90 px-4 backdrop-blur-md lg:h-16 lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href="/" className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-violet-600 text-white">
                <span className="text-base font-extrabold">₹</span>
              </div>
            </Link>
            <select
              value={selectedFY}
              onChange={(e) => setSelectedFY(e.target.value)}
              aria-label="Select Financial Year"
              className="rounded-lg border border-line bg-surface-muted px-2.5 py-1.5 text-xs font-semibold text-ink focus:border-brand-500 focus:outline-none"
            >
              {fyOptions.map((fy) => (
                <option key={fy.key} value={fy.key}>
                  {fy.label}
                </option>
              ))}
              <option value="all">All Time</option>
            </select>
            {!isCloudMode && (
              <Link
                href="/profile#cloud"
                className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <Sparkles className="h-3 w-3" />
                Local
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-muted hover:text-ink lg:hidden"
              aria-label="Toggle dark mode"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              href="/reminders"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-muted hover:text-ink"
              aria-label="Reminders"
            >
              <Bell className="h-[19px] w-[19px]" />
              {reminderCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular">
                  {reminderCount > 9 ? "9+" : reminderCount}
                </span>
              )}
            </Link>
            <button
              onClick={() => openPaymentModal()}
              className="hidden sm:inline-flex btn-secondary !min-h-[36px] !py-1.5 !px-3 text-xs"
            >
              <HandCoins className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Log Payment
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto max-w-6xl px-4 py-5 pb-nav lg:px-8 lg:py-7 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface-raised/95 backdrop-blur-md lg:hidden safe-bottom">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-2 pt-1.5">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold min-h-[48px] ${
              isActive("/") ? "text-brand-600 dark:text-brand-400" : "text-ink-muted"
            }`}
          >
            <Home className="h-5 w-5" />
            Home
          </Link>
          <Link
            href="/collabs"
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold min-h-[48px] ${
              isActive("/collabs") ? "text-brand-600 dark:text-brand-400" : "text-ink-muted"
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            Collabs
          </Link>
          <div className="flex justify-center">
            <button
              onClick={() => setQuickAddOpen(true)}
              aria-label="Quick add"
              className="flex h-12 w-12 -translate-y-2.5 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-violet-600 text-white shadow-float transition active:scale-95"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>
          <Link
            href="/invoices"
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold min-h-[48px] ${
              isActive("/invoices") ? "text-brand-600 dark:text-brand-400" : "text-ink-muted"
            }`}
          >
            <ReceiptIndianRupee className="h-5 w-5" />
            Invoices
          </Link>
          <button
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold min-h-[48px] ${
              ["/brands", "/documents", "/export", "/profile", "/reminders"].some((p) =>
                pathname.startsWith(p)
              )
                ? "text-brand-600 dark:text-brand-400"
                : "text-ink-muted"
            }`}
          >
            <Menu className="h-5 w-5" />
            More
          </button>
        </div>
      </nav>

      {/* Quick Add Sheet */}
      {quickAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-4 sm:items-center"
          onClick={() => setQuickAddOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-line bg-surface-raised p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold">Quick Actions</h3>
              <button
                onClick={() => setQuickAddOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              <Link
                href="/collabs/new"
                onClick={() => setQuickAddOpen(false)}
                className="flex items-center gap-3.5 rounded-2xl border border-line p-3.5 transition hover:bg-surface-muted"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Add Brand Collab</p>
                  <p className="text-xs text-ink-muted">Log fee, deliverables & dates</p>
                </div>
              </Link>
              <Link
                href="/invoices/new"
                onClick={() => setQuickAddOpen(false)}
                className="flex items-center gap-3.5 rounded-2xl border border-line p-3.5 transition hover:bg-surface-muted"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Create Invoice (PDF)</p>
                  <p className="text-xs text-ink-muted">Auto-numbered & ready to share</p>
                </div>
              </Link>
              <button
                onClick={() => {
                  setQuickAddOpen(false);
                  openPaymentModal();
                }}
                className="flex w-full items-center gap-3.5 rounded-2xl border border-line p-3.5 text-left transition hover:bg-surface-muted"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300">
                  <HandCoins className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Record Payment</p>
                  <p className="text-xs text-ink-muted">Full, partial or TDS deduction</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-line bg-surface-raised p-5 safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">{data.profile.full_name || "Creator"}</p>
                <p className="text-xs text-ink-muted">
                  {isCloudMode ? "Supabase Cloud Connected" : "Local Storage Mode"}
                </p>
              </div>
              <button
                onClick={() => setMoreOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-surface-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { href: "/brands", label: "Brands", icon: Building2 },
                { href: "/documents", label: "Documents Vault", icon: FolderOpen },
                { href: "/reminders", label: "Reminders", icon: Bell, badge: reminderCount },
                { href: "/export", label: "Export & Tax", icon: Download },
                { href: "/profile", label: "Profile & Settings", icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl border border-line p-3.5 text-sm font-semibold hover:bg-surface-muted"
                  >
                    <Icon className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                    <span className="truncate">{item.label}</span>
                    {item.badge ? (
                      <span className="ml-auto rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
              <button
                onClick={async () => {
                  setMoreOpen(false);
                  await signOut();
                  router.push("/login");
                }}
                className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-sm font-semibold text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Record Payment Modal */}
      <RecordPaymentModal />

      {/* Toast Notifications */}
      <ToastStack toasts={toasts} />
    </div>
  );
}

function ToastStack({ toasts }: { toasts: { id: string; text: string; tone: string }[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-20 right-4 z-[60] flex flex-col gap-2 lg:bottom-5">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-xl px-4 py-2.5 text-sm font-medium shadow-lg ${
            t.tone === "error"
              ? "bg-red-600 text-white"
              : t.tone === "info"
              ? "bg-slate-800 text-white"
              : "bg-emerald-600 text-white"
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
