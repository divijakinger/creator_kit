-- ============================================================
-- Brand Collab Tracker — Supabase Postgres Schema (Hardened)
-- Run via Supabase Migration / SQL Editor.
-- ============================================================

-- Extensions
create extension if not exists "pgcrypto";

-- 1. Profiles (single creator business details & defaults)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  business_name text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  pan text not null default '',
  gstin text not null default '',
  bank_name text not null default '',
  bank_account_name text not null default '',
  bank_account_number text not null default '',
  bank_ifsc text not null default '',
  upi_id text not null default '',
  logo_url text,
  signature_url text,
  invoice_prefix text not null default 'INV',
  next_invoice_seq integer not null default 1 check (next_invoice_seq >= 1),
  default_payment_terms integer not null default 30 check (default_payment_terms >= 0),
  default_gst_enabled boolean not null default false,
  default_gst_rate numeric(5,2) not null default 18.00,
  default_clock_start text not null default 'invoice_date' check (default_clock_start in ('invoice_date', 'go_live_date')),
  reminder_content_3d boolean not null default true,
  reminder_content_1d boolean not null default true,
  reminder_payment_7d boolean not null default true,
  reminder_payment_due boolean not null default true,
  reminder_payment_overdue_3d boolean not null default true,
  push_enabled boolean not null default false,
  email_reminders_enabled boolean not null default true,
  reminder_template text not null default E'Hi {{contact}},\n\nHope you''re doing well! Following up on invoice {{invoice_no}} for {{amount}} ({{campaign}}), which was due on {{due_date}} ({{status_text}}).\n\nCould you please share a quick update on the payment timeline?\n\nUPI: {{upi}}\n\nThank you!\n{{creator_name}}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Brands
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  contact_person text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  gstin text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Collabs
create table if not exists public.collabs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  brand_id uuid not null references public.brands(id) on delete restrict,
  campaign_name text not null,
  platform text not null default 'instagram' check (platform in ('instagram', 'youtube', 'other')),
  deliverables jsonb not null default '[]'::jsonb,
  collab_type text not null default 'paid' check (collab_type in ('paid', 'barter', 'hybrid')),
  locked_fee numeric(12,2) not null default 0,
  barter_value numeric(12,2),
  currency text not null default 'INR',
  status text not null default 'pitched' check (
    status in (
      'pitched', 'negotiating', 'locked', 'content_in_progress',
      'submitted', 'live', 'invoiced', 'paid', 'closed', 'cancelled'
    )
  ),
  locked_date date,
  content_due_date date,
  go_live_date date,
  clock_start text not null default 'invoice_date' check (clock_start in ('invoice_date', 'go_live_date')),
  payment_terms_days integer not null default 30 check (payment_terms_days >= 0),
  usage_rights text not null default '',
  revisions_notes text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Invoices
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  collab_id uuid references public.collabs(id) on delete set null,
  brand_id uuid not null references public.brands(id) on delete restrict,
  invoice_number text not null,
  invoice_date date not null default current_date,
  due_date date not null,
  payment_terms_days integer not null default 30,
  line_items jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) not null default 0,
  gst_enabled boolean not null default false,
  gst_rate numeric(5,2) not null default 18.00,
  gst_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  tds_percent numeric(5,2) not null default 0,
  tds_expected_amount numeric(12,2) not null default 0,
  net_payable numeric(12,2) not null default 0,
  bank_snapshot jsonb not null default '{}'::jsonb,
  notes text not null default '',
  terms_text text not null default '',
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid')),
  pdf_path text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, invoice_number)
);

-- 5. Documents Vault
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  collab_id uuid references public.collabs(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  invoice_id uuid references public.invoices(id) on delete set null,
  name text not null,
  tag text not null default 'other' check (tag in ('contract', 'brief', 'invoice', 'payment_proof', 'screenshot', 'other')),
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  storage_path text not null,
  created_at timestamptz not null default now()
);

-- 6. Payments (supports partial payments + TDS tracking)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  collab_id uuid references public.collabs(id) on delete set null,
  date_received date not null default current_date,
  amount_received numeric(12,2) not null default 0,
  tds_deducted numeric(12,2) not null default 0,
  mode text not null default 'upi' check (mode in ('upi', 'bank_transfer', 'other')),
  reference text not null default '',
  notes text not null default '',
  proof_document_id uuid references public.documents(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 7. Activity History
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  collab_id uuid references public.collabs(id) on delete cascade,
  entity_type text not null,
  action text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

-- Indexes (including foreign keys for fast joins & RLS checks)
create index if not exists idx_brands_user on public.brands(user_id);
create index if not exists idx_collabs_user_status on public.collabs(user_id, status);
create index if not exists idx_collabs_brand on public.collabs(brand_id);
create index if not exists idx_invoices_user_due on public.invoices(user_id, due_date);
create index if not exists idx_invoices_collab on public.invoices(collab_id);
create index if not exists idx_invoices_brand on public.invoices(brand_id);
create index if not exists idx_documents_user on public.documents(user_id);
create index if not exists idx_documents_collab on public.documents(collab_id);
create index if not exists idx_documents_brand on public.documents(brand_id);
create index if not exists idx_documents_invoice on public.documents(invoice_id);
create index if not exists idx_payments_user on public.payments(user_id);
create index if not exists idx_payments_invoice on public.payments(invoice_id);
create index if not exists idx_payments_collab on public.payments(collab_id);
create index if not exists idx_payments_proof on public.payments(proof_document_id);
create index if not exists idx_activity_user on public.activity_logs(user_id);
create index if not exists idx_activity_collab on public.activity_logs(collab_id);

-- Explicit Grants (no anon access to private user tables)
revoke all on public.profiles, public.brands, public.collabs, public.invoices, public.documents, public.payments, public.activity_logs from anon;
grant select, insert, update, delete on public.profiles, public.brands, public.collabs, public.invoices, public.documents, public.payments, public.activity_logs to authenticated;

-- Row Level Security (strictly scoped to authenticated owner)
alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.collabs enable row level security;
alter table public.invoices enable row level security;
alter table public.documents enable row level security;
alter table public.payments enable row level security;
alter table public.activity_logs enable row level security;

-- Profiles policies
drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

-- Helper macro replicated explicitly for each owned table
drop policy if exists "brands_own" on public.brands;
create policy "brands_select_own" on public.brands for select to authenticated using ((select auth.uid()) = user_id);
create policy "brands_insert_own" on public.brands for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "brands_update_own" on public.brands for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "brands_delete_own" on public.brands for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "collabs_own" on public.collabs;
create policy "collabs_select_own" on public.collabs for select to authenticated using ((select auth.uid()) = user_id);
create policy "collabs_insert_own" on public.collabs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "collabs_update_own" on public.collabs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "collabs_delete_own" on public.collabs for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "invoices_own" on public.invoices;
create policy "invoices_select_own" on public.invoices for select to authenticated using ((select auth.uid()) = user_id);
create policy "invoices_insert_own" on public.invoices for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "invoices_update_own" on public.invoices for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "invoices_delete_own" on public.invoices for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "documents_own" on public.documents;
create policy "documents_select_own" on public.documents for select to authenticated using ((select auth.uid()) = user_id);
create policy "documents_insert_own" on public.documents for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "documents_update_own" on public.documents for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "documents_delete_own" on public.documents for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "payments_own" on public.payments;
create policy "payments_select_own" on public.payments for select to authenticated using ((select auth.uid()) = user_id);
create policy "payments_insert_own" on public.payments for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "payments_update_own" on public.payments for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "payments_delete_own" on public.payments for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "activity_logs_own" on public.activity_logs;
create policy "activity_logs_select_own" on public.activity_logs for select to authenticated using ((select auth.uid()) = user_id);
create policy "activity_logs_insert_own" on public.activity_logs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "activity_logs_update_own" on public.activity_logs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "activity_logs_delete_own" on public.activity_logs for delete to authenticated using ((select auth.uid()) = user_id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Atomic invoice number generator (never repeats or resets unexpectedly)
create or replace function public.claim_next_invoice_number()
returns text
language plpgsql
security invoker set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prefix text;
  v_seq integer;
  v_year text := to_char(current_date, 'YYYY');
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  update public.profiles
     set next_invoice_seq = next_invoice_seq + 1,
         updated_at = now()
   where id = v_uid
  returning invoice_prefix, next_invoice_seq - 1
       into v_prefix, v_seq;

  if v_prefix is null then
    raise exception 'Profile not found for current user';
  end if;

  return upper(coalesce(nullif(v_prefix, ''), 'INV')) || '-' || v_year || '-' || lpad(v_seq::text, 3, '0');
end;
$$;

revoke execute on function public.claim_next_invoice_number() from public, anon;
grant execute on function public.claim_next_invoice_number() to authenticated;

-- Storage Buckets (private documents vault + assets for logo/signature)
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('assets', 'assets', true)
on conflict (id) do nothing;

-- Storage RLS for documents (SELECT + INSERT + UPDATE + DELETE for upsert support)
drop policy if exists "docs_storage_select" on storage.objects;
drop policy if exists "docs_storage_insert" on storage.objects;
drop policy if exists "docs_storage_update" on storage.objects;
drop policy if exists "docs_storage_delete" on storage.objects;

create policy "docs_storage_select" on storage.objects for select to authenticated using (
  bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "docs_storage_insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "docs_storage_update" on storage.objects for update to authenticated using (
  bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "docs_storage_delete" on storage.objects for delete to authenticated using (
  bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Storage RLS for assets (logo & signature)
drop policy if exists "assets_storage_write" on storage.objects;
drop policy if exists "assets_storage_update" on storage.objects;
drop policy if exists "assets_storage_delete" on storage.objects;

create policy "assets_storage_insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'assets' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "assets_storage_update" on storage.objects for update to authenticated using (
  bucket_id = 'assets' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (
  bucket_id = 'assets' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "assets_storage_delete" on storage.objects for delete to authenticated using (
  bucket_id = 'assets' and (storage.foldername(name))[1] = (select auth.uid())::text
);
