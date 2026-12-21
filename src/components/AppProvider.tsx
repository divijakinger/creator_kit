"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  ActivityLog,
  AppDataSnapshot,
  Brand,
  Collab,
  CollabStatus,
  DocumentTag,
  Invoice,
  Payment,
  Profile,
  VaultDocument,
} from "@/types/database";
import { createDemoSnapshot, DEMO_USER_ID } from "@/lib/demo-data";
import { generateId, getCurrentFinancialYear, todayISO } from "@/lib/format";
import { computePaymentTimeline } from "@/lib/payment-logic";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { fileToDataUrl } from "@/lib/reminders";

const DEMO_STORAGE_KEY = "bct_workspace_data_v2";
const LEGACY_DEMO_STORAGE_KEY = "bct_demo_data_v1";
const DEMO_AUTH_KEY = "bct_demo_signed_in_v1";

export interface ToastMessage {
  id: string;
  text: string;
  tone: "success" | "error" | "info";
}

interface AuthUser {
  id: string;
  email: string;
  isDemo: boolean;
}

interface AppContextValue {
  ready: boolean;
  isCloudMode: boolean;
  user: AuthUser | null;
  data: AppDataSnapshot;
  selectedFY: string; // e.g. "2026-27" or "all"
  setSelectedFY: (fy: string) => void;
  // Auth
  signInDemo: () => void;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<{ error?: string; needsConfirm?: boolean }>;
  signInWithGoogle: () => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  resetDemoData: () => void;
  // Profile
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  // Brands
  addBrand: (brand: Omit<Brand, "id" | "user_id" | "created_at" | "updated_at">) => Promise<Brand>;
  updateBrand: (id: string, patch: Partial<Brand>) => Promise<void>;
  deleteBrand: (id: string) => Promise<{ error?: string }>;
  // Collabs
  addCollab: (collab: Omit<Collab, "id" | "user_id" | "created_at" | "updated_at">) => Promise<Collab>;
  updateCollab: (id: string, patch: Partial<Collab>, activityNote?: string) => Promise<void>;
  deleteCollab: (id: string) => Promise<void>;
  // Invoices
  previewNextInvoiceNumber: () => string;
  createInvoice: (invoice: Omit<Invoice, "id" | "user_id" | "created_at" | "updated_at">) => Promise<Invoice>;
  updateInvoice: (id: string, patch: Partial<Invoice>) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  // Payments
  recordPayment: (
    payment: Omit<Payment, "id" | "user_id" | "created_at">,
    proofFile?: File | null
  ) => Promise<{ markedPaid: boolean }>;
  deletePayment: (id: string) => Promise<void>;
  // Documents
  uploadDocument: (params: {
    file: File;
    tag: DocumentTag;
    collabId?: string | null;
    brandId?: string | null;
    invoiceId?: string | null;
    customName?: string;
  }) => Promise<VaultDocument>;
  deleteDocument: (id: string) => Promise<void>;
  // Quick modals & Toast
  paymentModalInvoiceId: string | null;
  openPaymentModal: (invoiceId?: string) => void;
  closePaymentModal: () => void;
  paymentModalOpen: boolean;
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  toast: (text: string, tone?: ToastMessage["tone"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadDemoFromStorage(): AppDataSnapshot {
  if (typeof window === "undefined") return createDemoSnapshot();
  try {
    // Wipe legacy sample-data snapshot if present
    window.localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY);
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDataSnapshot;
      if (parsed?.profile && Array.isArray(parsed.collabs)) return parsed;
    }
  } catch {
    // Fallback to clean empty snapshot
  }
  const seed = createDemoSnapshot();
  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const isCloudMode = useMemo(() => isSupabaseConfigured(), []);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<AppDataSnapshot>(() => createDemoSnapshot());
  const [selectedFY, setSelectedFY] = useState<string>(() => getCurrentFinancialYear().key);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalInvoiceId, setPaymentModalInvoiceId] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((text: string, tone: ToastMessage["tone"] = "success") => {
    const id = generateId();
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const persistDemo = useCallback((next: AppDataSnapshot) => {
    setData(next);
    if (typeof window !== "undefined" && !isCloudMode) {
      try {
        window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage quota exceeded (e.g., large file upload)
      }
    }
  }, [isCloudMode]);

  const loadCloudData = useCallback(async (userId: string, email: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const [profileRes, brandsRes, collabsRes, invoicesRes, paymentsRes, docsRes, actRes] =
      await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).single(),
        supabase.from("brands").select("*").order("name"),
        supabase.from("collabs").select("*").order("created_at", { ascending: false }),
        supabase.from("invoices").select("*").order("invoice_date", { ascending: false }),
        supabase.from("payments").select("*").order("date_received", { ascending: false }),
        supabase.from("documents").select("*").order("created_at", { ascending: false }),
        supabase.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(200),
      ]);

    const fallback = createDemoSnapshot().profile;
    const profile: Profile = profileRes.data
      ? (profileRes.data as Profile)
      : { ...fallback, id: userId, email, full_name: email.split("@")[0], business_name: "" };

    setData({
      profile,
      brands: (brandsRes.data || []) as Brand[],
      collabs: (collabsRes.data || []) as Collab[],
      invoices: (invoicesRes.data || []) as Invoice[],
      payments: (paymentsRes.data || []) as Payment[],
      documents: (docsRes.data || []) as VaultDocument[],
      activities: (actRes.data || []) as ActivityLog[],
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      // Register PWA service worker silently
      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }

      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: sessionData } = await supabase.auth.getSession();
          const sessionUser = sessionData?.session?.user;
          if (sessionUser && mounted) {
            setUser({ id: sessionUser.id, email: sessionUser.email || "", isDemo: false });
            await loadCloudData(sessionUser.id, sessionUser.email || "");
          }
          supabase.auth.onAuthStateChange(async (_event, session) => {
            if (!mounted) return;
            if (session?.user) {
              setUser({ id: session.user.id, email: session.user.email || "", isDemo: false });
              await loadCloudData(session.user.id, session.user.email || "");
            } else {
              setUser(null);
            }
          });
        }
      } else {
        // Demo Mode: auto-load local snapshot; allow seamless instant use
        const snapshot = loadDemoFromStorage();
        if (mounted) {
          setData(snapshot);
          const signedInFlag = window.localStorage.getItem(DEMO_AUTH_KEY);
          if (signedInFlag !== "signed_out") {
            setUser({
              id: DEMO_USER_ID,
              email: snapshot.profile.email,
              isDemo: true,
            });
          }
        }
      }
      if (mounted) setReady(true);
    }
    init();
    return () => {
      mounted = false;
    };
  }, [isCloudMode, loadCloudData]);

  const signInDemo = useCallback(() => {
    const snapshot = loadDemoFromStorage();
    setData(snapshot);
    window.localStorage.setItem(DEMO_AUTH_KEY, "signed_in");
    setUser({ id: DEMO_USER_ID, email: snapshot.profile.email, isDemo: true });
    toast("Welcome back to Brand Collab Tracker!");
  }, [toast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        signInDemo();
        return {};
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      return {};
    },
    [signInDemo]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName: string) => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        signInDemo();
        return {};
      }
      const { data: res, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo:
            typeof window !== "undefined" ? `${window.location.origin}/` : undefined,
        },
      });
      if (error) return { error: error.message };
      return { needsConfirm: !res.session };
    },
    [signInDemo]
  );

  const signInWithGoogle = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { error: "Supabase is not configured. Add env vars to enable Google login." };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: typeof window !== "undefined" ? `${window.location.origin}/` : undefined },
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signOut = useCallback(async () => {
    if (isCloudMode) {
      const supabase = getSupabaseBrowserClient();
      await supabase?.auth.signOut();
    } else {
      window.localStorage.setItem(DEMO_AUTH_KEY, "signed_out");
    }
    setUser(null);
  }, [isCloudMode]);

  const resetDemoData = useCallback(() => {
    if (isCloudMode) return;
    const fresh = createDemoSnapshot();
    persistDemo(fresh);
    toast("All local data cleared.");
  }, [isCloudMode, persistDemo, toast]);

  const appendActivityLocal = (
    current: AppDataSnapshot,
    entry: Omit<ActivityLog, "id" | "user_id" | "created_at">
  ): ActivityLog[] => {
    const item: ActivityLog = {
      id: generateId(),
      user_id: current.profile.id,
      created_at: new Date().toISOString(),
      ...entry,
    };
    return [item, ...current.activities].slice(0, 200);
  };

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const updated: Profile = {
        ...data.profile,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase && user) {
          await supabase.from("profiles").upsert({ ...updated, id: user.id });
        }
        setData((prev) => ({ ...prev, profile: updated }));
      } else {
        persistDemo({ ...data, profile: updated });
      }
      toast("Profile & settings saved.");
    },
    [data, isCloudMode, persistDemo, toast, user]
  );

  const addBrand = useCallback(
    async (input: Omit<Brand, "id" | "user_id" | "created_at" | "updated_at">): Promise<Brand> => {
      const now = new Date().toISOString();
      const brand: Brand = {
        ...input,
        id: generateId(),
        user_id: user?.id || DEMO_USER_ID,
        created_at: now,
        updated_at: now,
      };
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: inserted } = await supabase.from("brands").insert(input).select().single();
          const finalBrand = (inserted as Brand) || brand;
          setData((prev) => ({
            ...prev,
            brands: [...prev.brands, finalBrand].sort((a, b) => a.name.localeCompare(b.name)),
          }));
          toast(`Added brand "${finalBrand.name}".`);
          return finalBrand;
        }
      }
      persistDemo({
        ...data,
        brands: [...data.brands, brand].sort((a, b) => a.name.localeCompare(b.name)),
      });
      toast(`Added brand "${brand.name}".`);
      return brand;
    },
    [data, isCloudMode, persistDemo, toast, user]
  );

  const updateBrand = useCallback(
    async (id: string, patch: Partial<Brand>) => {
      const now = new Date().toISOString();
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) await supabase.from("brands").update({ ...patch, updated_at: now }).eq("id", id);
        setData((prev) => ({
          ...prev,
          brands: prev.brands.map((b) => (b.id === id ? { ...b, ...patch, updated_at: now } : b)),
        }));
      } else {
        persistDemo({
          ...data,
          brands: data.brands.map((b) => (b.id === id ? { ...b, ...patch, updated_at: now } : b)),
        });
      }
      toast("Brand updated.");
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const deleteBrand = useCallback(
    async (id: string): Promise<{ error?: string }> => {
      const used = data.collabs.some((c) => c.brand_id === id);
      if (used) return { error: "Cannot delete a brand that has collaborations linked." };
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) await supabase.from("brands").delete().eq("id", id);
        setData((prev) => ({ ...prev, brands: prev.brands.filter((b) => b.id !== id) }));
      } else {
        persistDemo({ ...data, brands: data.brands.filter((b) => b.id !== id) });
      }
      toast("Brand removed.");
      return {};
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const addCollab = useCallback(
    async (input: Omit<Collab, "id" | "user_id" | "created_at" | "updated_at">): Promise<Collab> => {
      const now = new Date().toISOString();
      const collab: Collab = {
        ...input,
        id: generateId(),
        user_id: user?.id || DEMO_USER_ID,
        created_at: now,
        updated_at: now,
      };
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: inserted } = await supabase.from("collabs").insert(input).select().single();
          const finalCollab = (inserted as Collab) || collab;
          await supabase.from("activity_logs").insert({
            collab_id: finalCollab.id,
            entity_type: "collab",
            action: "Collab created",
            details: `${finalCollab.campaign_name} · ${finalCollab.status}`,
          });
          setData((prev) => ({
            ...prev,
            collabs: [finalCollab, ...prev.collabs],
            activities: appendActivityLocal(prev, {
              collab_id: finalCollab.id,
              entity_type: "collab",
              action: "Collab created",
              details: finalCollab.campaign_name,
            }),
          }));
          toast("Collab added!");
          return finalCollab;
        }
      }
      const next: AppDataSnapshot = {
        ...data,
        collabs: [collab, ...data.collabs],
        activities: appendActivityLocal(data, {
          collab_id: collab.id,
          entity_type: "collab",
          action: "Collab created",
          details: collab.campaign_name,
        }),
      };
      persistDemo(next);
      toast("Collab added!");
      return collab;
    },
    [data, isCloudMode, persistDemo, toast, user]
  );

  const updateCollab = useCallback(
    async (id: string, patch: Partial<Collab>, activityNote?: string) => {
      const now = new Date().toISOString();
      const existing = data.collabs.find((c) => c.id === id);
      const statusChanged = patch.status && existing && patch.status !== existing.status;
      const actionLabel = activityNote || (statusChanged ? `Moved to ${patch.status?.replace(/_/g, " ")}` : "Collab updated");

      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("collabs").update({ ...patch, updated_at: now }).eq("id", id);
          if (statusChanged || activityNote) {
            await supabase.from("activity_logs").insert({
              collab_id: id,
              entity_type: "collab",
              action: actionLabel,
              details: existing?.campaign_name || "",
            });
          }
        }
        setData((prev) => ({
          ...prev,
          collabs: prev.collabs.map((c) => (c.id === id ? { ...c, ...patch, updated_at: now } : c)),
          activities:
            statusChanged || activityNote
              ? appendActivityLocal(prev, {
                  collab_id: id,
                  entity_type: "collab",
                  action: actionLabel,
                  details: existing?.campaign_name || "",
                })
              : prev.activities,
        }));
      } else {
        const next: AppDataSnapshot = {
          ...data,
          collabs: data.collabs.map((c) => (c.id === id ? { ...c, ...patch, updated_at: now } : c)),
          activities:
            statusChanged || activityNote
              ? appendActivityLocal(data, {
                  collab_id: id,
                  entity_type: "collab",
                  action: actionLabel,
                  details: existing?.campaign_name || "",
                })
              : data.activities,
        };
        persistDemo(next);
      }
      toast(statusChanged ? actionLabel : "Collab updated.");
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const deleteCollab = useCallback(
    async (id: string) => {
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) await supabase.from("collabs").delete().eq("id", id);
        setData((prev) => ({ ...prev, collabs: prev.collabs.filter((c) => c.id !== id) }));
      } else {
        persistDemo({ ...data, collabs: data.collabs.filter((c) => c.id !== id) });
      }
      toast("Collab deleted.");
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const previewNextInvoiceNumber = useCallback(() => {
    const prefix = (data.profile.invoice_prefix || "INV").toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const year = new Date().getFullYear();
    const seq = String(data.profile.next_invoice_seq || 1).padStart(3, "0");
    return `${prefix}-${year}-${seq}`;
  }, [data.profile.invoice_prefix, data.profile.next_invoice_seq]);

  const createInvoice = useCallback(
    async (input: Omit<Invoice, "id" | "user_id" | "created_at" | "updated_at">): Promise<Invoice> => {
      const now = new Date().toISOString();
      const inv: Invoice = {
        ...input,
        id: generateId(),
        user_id: user?.id || DEMO_USER_ID,
        created_at: now,
        updated_at: now,
      };
      const nextSeq = (data.profile.next_invoice_seq || 1) + 1;

      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: inserted } = await supabase.from("invoices").insert(input).select().single();
          const finalInv = (inserted as Invoice) || inv;
          await supabase.from("profiles").update({ next_invoice_seq: nextSeq }).eq("id", user!.id);
          if (finalInv.collab_id) {
            await supabase
              .from("collabs")
              .update({ status: "invoiced", updated_at: now })
              .eq("id", finalInv.collab_id);
            await supabase.from("activity_logs").insert({
              collab_id: finalInv.collab_id,
              entity_type: "invoice",
              action: `Invoice ${finalInv.invoice_number} created`,
              details: `Total ₹${finalInv.total_amount}`,
            });
          }
          setData((prev) => ({
            ...prev,
            profile: { ...prev.profile, next_invoice_seq: nextSeq },
            invoices: [finalInv, ...prev.invoices],
            collabs: finalInv.collab_id
              ? prev.collabs.map((c) =>
                  c.id === finalInv.collab_id && c.status !== "paid"
                    ? { ...c, status: "invoiced" as CollabStatus, updated_at: now }
                    : c
                )
              : prev.collabs,
            activities: finalInv.collab_id
              ? appendActivityLocal(prev, {
                  collab_id: finalInv.collab_id,
                  entity_type: "invoice",
                  action: `Invoice ${finalInv.invoice_number} created`,
                  details: `Net ${finalInv.payment_terms_days} days`,
                })
              : prev.activities,
          }));
          toast(`Invoice ${finalInv.invoice_number} saved!`);
          return finalInv;
        }
      }

      const next: AppDataSnapshot = {
        ...data,
        profile: { ...data.profile, next_invoice_seq: nextSeq },
        invoices: [inv, ...data.invoices],
        collabs: inv.collab_id
          ? data.collabs.map((c) =>
              c.id === inv.collab_id && c.status !== "paid"
                ? { ...c, status: "invoiced" as CollabStatus, updated_at: now }
                : c
            )
          : data.collabs,
        activities: inv.collab_id
          ? appendActivityLocal(data, {
              collab_id: inv.collab_id,
              entity_type: "invoice",
              action: `Invoice ${inv.invoice_number} created`,
              details: `Net ${inv.payment_terms_days} days`,
            })
          : data.activities,
      };
      persistDemo(next);
      toast(`Invoice ${inv.invoice_number} saved!`);
      return inv;
    },
    [data, isCloudMode, persistDemo, toast, user]
  );

  const updateInvoice = useCallback(
    async (id: string, patch: Partial<Invoice>) => {
      const now = new Date().toISOString();
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) await supabase.from("invoices").update({ ...patch, updated_at: now }).eq("id", id);
        setData((prev) => ({
          ...prev,
          invoices: prev.invoices.map((i) => (i.id === id ? { ...i, ...patch, updated_at: now } : i)),
        }));
      } else {
        persistDemo({
          ...data,
          invoices: data.invoices.map((i) => (i.id === id ? { ...i, ...patch, updated_at: now } : i)),
        });
      }
      toast("Invoice updated.");
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const deleteInvoice = useCallback(
    async (id: string) => {
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) await supabase.from("invoices").delete().eq("id", id);
        setData((prev) => ({
          ...prev,
          invoices: prev.invoices.filter((i) => i.id !== id),
          payments: prev.payments.filter((p) => p.invoice_id !== id),
        }));
      } else {
        persistDemo({
          ...data,
          invoices: data.invoices.filter((i) => i.id !== id),
          payments: data.payments.filter((p) => p.invoice_id !== id),
        });
      }
      toast("Invoice deleted.");
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const uploadDocument = useCallback(
    async (params: {
      file: File;
      tag: DocumentTag;
      collabId?: string | null;
      brandId?: string | null;
      invoiceId?: string | null;
      customName?: string;
    }): Promise<VaultDocument> => {
      const now = new Date().toISOString();
      const docName = params.customName?.trim() || params.file.name;
      let storagePath = "";

      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase && user) {
          const path = `${user.id}/${Date.now()}_${params.file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
          const { error: uploadErr } = await supabase.storage.from("documents").upload(path, params.file);
          if (!uploadErr) {
            storagePath = path;
          }
          const { data: inserted } = await supabase
            .from("documents")
            .insert({
              collab_id: params.collabId || null,
              brand_id: params.brandId || null,
              invoice_id: params.invoiceId || null,
              name: docName,
              tag: params.tag,
              mime_type: params.file.type || "application/octet-stream",
              size_bytes: params.file.size,
              storage_path: storagePath,
            })
            .select()
            .single();
          const finalDoc = inserted as VaultDocument;
          setData((prev) => ({ ...prev, documents: [finalDoc, ...prev.documents] }));
          toast("Document saved to vault.");
          return finalDoc;
        }
      }

      // Demo mode: store small files as Data URL so preview/download works immediately
      if (params.file.size <= 1_500_000) {
        try {
          storagePath = await fileToDataUrl(params.file);
        } catch {
          storagePath = "";
        }
      }

      const newDoc: VaultDocument = {
        id: generateId(),
        user_id: user?.id || DEMO_USER_ID,
        collab_id: params.collabId || null,
        brand_id: params.brandId || null,
        invoice_id: params.invoiceId || null,
        name: docName,
        tag: params.tag,
        mime_type: params.file.type || "application/octet-stream",
        size_bytes: params.file.size,
        storage_path: storagePath,
        created_at: now,
      };
      persistDemo({
        ...data,
        documents: [newDoc, ...data.documents],
        activities: params.collabId
          ? appendActivityLocal(data, {
              collab_id: params.collabId,
              entity_type: "document",
              action: `Attached ${docName}`,
              details: params.tag.replace(/_/g, " "),
            })
          : data.activities,
      });
      toast("Document attached to vault.");
      return newDoc;
    },
    [data, isCloudMode, persistDemo, toast, user]
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      const target = data.documents.find((d) => d.id === id);
      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          if (target?.storage_path) {
            await supabase.storage.from("documents").remove([target.storage_path]);
          }
          await supabase.from("documents").delete().eq("id", id);
        }
        setData((prev) => ({ ...prev, documents: prev.documents.filter((d) => d.id !== id) }));
      } else {
        persistDemo({ ...data, documents: data.documents.filter((d) => d.id !== id) });
      }
      toast("Document removed.");
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const recordPayment = useCallback(
    async (
      input: Omit<Payment, "id" | "user_id" | "created_at">,
      proofFile?: File | null
    ): Promise<{ markedPaid: boolean }> => {
      const invoice = data.invoices.find((i) => i.id === input.invoice_id);
      if (!invoice) return { markedPaid: false };

      let proofDocId: string | null = input.proof_document_id || null;
      if (proofFile) {
        const uploaded = await uploadDocument({
          file: proofFile,
          tag: "payment_proof",
          collabId: invoice.collab_id,
          brandId: invoice.brand_id,
          invoiceId: invoice.id,
        });
        proofDocId = uploaded.id;
      }

      const now = new Date().toISOString();
      const payment: Payment = {
        ...input,
        proof_document_id: proofDocId,
        id: generateId(),
        user_id: user?.id || DEMO_USER_ID,
        created_at: now,
      };

      const updatedPayments = [payment, ...data.payments];
      const tl = computePaymentTimeline(invoice, updatedPayments);
      const markedPaid = tl.remainingBalance <= 1;

      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: inserted } = await supabase
            .from("payments")
            .insert({ ...input, proof_document_id: proofDocId })
            .select()
            .single();
          const finalPayment = (inserted as Payment) || payment;
          if (markedPaid) {
            await supabase.from("invoices").update({ status: "paid", updated_at: now }).eq("id", invoice.id);
            if (invoice.collab_id) {
              await supabase.from("collabs").update({ status: "paid", updated_at: now }).eq("id", invoice.collab_id);
            }
          }
          setData((prev) => ({
            ...prev,
            payments: [finalPayment, ...prev.payments],
            invoices: markedPaid
              ? prev.invoices.map((i) => (i.id === invoice.id ? { ...i, status: "paid", updated_at: now } : i))
              : prev.invoices,
            collabs:
              markedPaid && invoice.collab_id
                ? prev.collabs.map((c) =>
                    c.id === invoice.collab_id ? { ...c, status: "paid", updated_at: now } : c
                  )
                : prev.collabs,
            activities: invoice.collab_id
              ? appendActivityLocal(prev, {
                  collab_id: invoice.collab_id,
                  entity_type: "payment",
                  action: markedPaid ? "Paid in full" : "Partial payment recorded",
                  details: `₹${input.amount_received.toLocaleString("en-IN")}${
                    input.tds_deducted > 0 ? ` + ₹${input.tds_deducted.toLocaleString("en-IN")} TDS` : ""
                  }`,
                })
              : prev.activities,
          }));
        }
      } else {
        const next: AppDataSnapshot = {
          ...data,
          payments: updatedPayments,
          invoices: markedPaid
            ? data.invoices.map((i) => (i.id === invoice.id ? { ...i, status: "paid", updated_at: now } : i))
            : data.invoices,
          collabs:
            markedPaid && invoice.collab_id
              ? data.collabs.map((c) =>
                  c.id === invoice.collab_id ? { ...c, status: "paid", updated_at: now } : c
                )
              : data.collabs,
          activities: invoice.collab_id
            ? appendActivityLocal(data, {
                collab_id: invoice.collab_id,
                entity_type: "payment",
                action: markedPaid ? "Paid in full" : "Partial payment recorded",
                details: `₹${input.amount_received.toLocaleString("en-IN")}${
                  input.tds_deducted > 0 ? ` + ₹${input.tds_deducted.toLocaleString("en-IN")} TDS` : ""
                }`,
              })
            : data.activities,
        };
        persistDemo(next);
      }

      toast(markedPaid ? "Payment recorded — marked Paid!" : "Partial payment recorded!");
      return { markedPaid };
    },
    [data, isCloudMode, persistDemo, toast, uploadDocument, user]
  );

  const deletePayment = useCallback(
    async (id: string) => {
      const existing = data.payments.find((p) => p.id === id);
      const remainingPayments = data.payments.filter((p) => p.id !== id);
      const inv = existing ? data.invoices.find((i) => i.id === existing.invoice_id) : null;
      const shouldReopen = inv && inv.status === "paid" && computePaymentTimeline(inv, remainingPayments).remainingBalance > 1;

      if (isCloudMode) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase.from("payments").delete().eq("id", id);
          if (shouldReopen && inv) {
            await supabase.from("invoices").update({ status: "sent" }).eq("id", inv.id);
          }
        }
        setData((prev) => ({
          ...prev,
          payments: remainingPayments,
          invoices: shouldReopen && inv
            ? prev.invoices.map((i) => (i.id === inv.id ? { ...i, status: "sent" } : i))
            : prev.invoices,
        }));
      } else {
        persistDemo({
          ...data,
          payments: remainingPayments,
          invoices: shouldReopen && inv
            ? data.invoices.map((i) => (i.id === inv.id ? { ...i, status: "sent" } : i))
            : data.invoices,
        });
      }
      toast("Payment removed.");
    },
    [data, isCloudMode, persistDemo, toast]
  );

  const openPaymentModal = useCallback((invoiceId?: string) => {
    setPaymentModalInvoiceId(invoiceId || null);
    setPaymentModalOpen(true);
  }, []);

  const closePaymentModal = useCallback(() => {
    setPaymentModalOpen(false);
    setPaymentModalInvoiceId(null);
  }, []);

  const value: AppContextValue = {
    ready,
    isCloudMode,
    user,
    data,
    selectedFY,
    setSelectedFY,
    signInDemo,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
    resetDemoData,
    updateProfile,
    addBrand,
    updateBrand,
    deleteBrand,
    addCollab,
    updateCollab,
    deleteCollab,
    previewNextInvoiceNumber,
    createInvoice,
    updateInvoice,
    deleteInvoice,
    recordPayment,
    deletePayment,
    uploadDocument,
    deleteDocument,
    paymentModalInvoiceId,
    openPaymentModal,
    closePaymentModal,
    paymentModalOpen,
    quickAddOpen,
    setQuickAddOpen,
    toasts,
    toast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
