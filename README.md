# Brand Collab Tracker (PWA)

A mobile-first Progressive Web App for Indian Instagram content creators to track brand collaborations, agreed fees in INR (`₹1,25,000`), auto-numbered PDF invoices, payment countdowns, documents, reminders, and FY tax exports.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without Supabase env vars configured, the app opens an empty workspace saved locally in the browser so you can start right away. Connect Supabase below for Email/Google login, cloud database backups, and cross-device sync.

## Connect Supabase (Cloud Database, Auth & Storage)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run the full script in [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates `profiles`, `brands`, `collabs`, `invoices`, `payments`, `documents`, and `activity_logs` tables with Row Level Security (`auth.uid() = user_id`).
   - Adds an atomic `claim_next_invoice_number()` RPC so invoice numbers (`PREFIX-YYYY-NNN`) never repeat.
   - Provisions private `documents` and `assets` Storage buckets.
3. Enable **Email** and/or **Google** under **Authentication → Providers**.
4. Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

5. Deploy to **Vercel** or **Netlify** and add the same two environment variables there.

## Install as a Phone App (PWA)

- **iPhone (Safari)**: Open the live URL → tap **Share** → **Add to Home Screen**.
- **Android (Chrome)**: Open the live URL → tap **Install App** (or menu → **Add to Home screen**).

## Key Features Included

- **Dashboard**: 10-second answer to *"Who owes me money?"*, Locked this month / FY (Apr–Mar), Received + TDS credit, Pending, Overdue (red), Needs Attention queue, Pipeline summary, Monthly Income chart, Quick Actions.
- **Collabs Tracker**: Fast <60s mobile form with deliverable steppers, Paid / Barter / Hybrid types, List view + swipeable Pipeline Board, search/filter/sort, Collab Detail with contact quick-actions and activity history.
- **Invoice Generator**: 2-tap prefill from any collab, editable line items, optional GST toggle & TDS preview, live A4 preview, real PDF download, native Share Sheet / WhatsApp / Email sharing, duplicate previous invoice.
- **Payment Timeline Tracker**: Auto-calculated due date (invoice date or go-live date per collab), live progress bar & countdown (`Day 12 of 30`, `Due in 5 days`, `Overdue by 8 days`, `Paid`), colour-coded (green / amber / red / blue), partial payments + TDS tracking.
- **Document Vault**: Upload PDFs & photos (camera capture supported), tag by type (`contract`, `brief`, `invoice`, `payment_proof`, `screenshot`, `other`).
- **Reminders**: Content deadlines and overdue/due-soon payment alerts with editable WhatsApp / Email templates and browser push notification toggle.
- **Export & Tax Backup**: Excel-ready CSV exports (Collabs, Invoices, Payments/TDS) filterable by Indian Financial Year, plus **Download All Invoices as ZIP**.
