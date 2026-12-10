# Amrita Dispatch — Campus News & Events Platform (Chennai Campus)

A full-stack, mobile-first Campus News & Events newsroom for **Amrita Vishwa Vidyapeetham (Chennai Campus)** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, and **Supabase** (PostgreSQL, Auth, Storage, and Row-Level Security).

---

## Key Features

- **Email-Thread Event Lifecycle (`/events/[slug]`)**: One permanent URL per event combining **Part 1 (Pre-Event Announcement)** and **Part 2 (Post-Event Recap)** with a vertical timeline connector, context-aware accordion collapse (`?view=recap` minimizes Part 1 while expanding Part 2), and a floating `01. Announcement` / `02. Recap` section jumper.
- **Distraction-Free Live Feed (`/`)**: Warm newsprint Light Mode (`#FAF9F6`) by default with a Navbar Dark Mode toggle (`#121212`), Campus Masthead, auto-computed status pills (`OPEN`, `CLOSING TONIGHT`, `REGISTRATIONS CLOSED`, `COMPLETED`), and automatic promotion of freshly published Recap cards to the top of the feed.
- **Explore Archive (`/explore`)**: Real-time search across titles, recap headlines, venues, clubs, and winners, plus combinable Club, Category, and sliding-pill Status filters.
- **Zero-Cost Media Pipeline**: Client-side `browser-image-compression` resizes and converts posters and recap galleries to ~200–300 KB WebP before uploading to Supabase Storage with 1-year `Cache-Control` headers.
- **Invite-Only 4-Tier RBAC & Secret Audit Logbook (`/admin`)**:
  - **Tier 1 (Super Admin)**: Global access, Club Directory management, invite Tier 2 & Tier 3, Trash/Restore, and exclusive access to the RLS-protected **Audit Logbook**.
  - **Tier 2 (Core Team Staff)**: Global scope gated by individual `can_add`, `can_edit`, `can_delete` checkboxes.
  - **Tier 3 (Club Lead)**: Scoped to 1 assigned club; can invite Tier 4 Sub-Admins for that club.
  - **Tier 4 (Club Sub-Admin)**: Scoped to 1 assigned club and specific permission checkboxes.

---

## 1. Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.local.example` to `.env.local`:
   ```bash
   cp .env.local.example .env.local
   ```
   > Without `.env.local`, the public pages (`/`, `/explore`, `/events/[slug]`) render with built-in demo data so you can preview the newsroom UI immediately. `/admin` requires Supabase Auth & database configuration.

---

## 2. Connecting Supabase

1. Create a new project in [Supabase](https://supabase.com/).
2. Open the **SQL Editor** in your Supabase Dashboard and run the migrations in order:
   1. `supabase/migrations/001_initial_schema.sql` (tables, 4-tier RLS policies, auth user link trigger, and audit logbook schema)
   2. `supabase/migrations/002_storage_setup.sql` (creates `campus-media` bucket + club-scoped Storage RLS)
   3. `supabase/migrations/003_server_audit_immutability.sql` (drops duplicate triggers in favor of server-side API audit logging and blocks `UPDATE`/`DELETE` on `audit_logs`)
   4. `supabase/migrations/004_audit_change_password.sql` (adds `CHANGE_PASSWORD` to `audit_logs` action_type constraint)
   5. `supabase/seed.sql` (inserts 6 Amrita Chennai clubs + 7 realistic Upcoming & Completed demo threads)
3. Copy your credentials from **Project Settings -> API** into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (keep server-only; never expose with `NEXT_PUBLIC_`)
4. In **Authentication -> URL Configuration**, add `http://localhost:3000/auth/callback` (and your production Vercel URL `https://<your-app>.vercel.app/auth/callback`) to **Redirect URLs**.
5. **Bootstrap your first Tier 1 Super Admin**:
   - In **Authentication -> Users**, click **Add User -> Create new user** with your email & password (auto-confirm).
   - Run this SQL once in the Supabase SQL Editor (replace with your email and name):
     ```sql
     INSERT INTO public.admin_profiles (
       user_id,
       email,
       full_name,
       tier,
       club_id,
       can_add,
       can_edit,
       can_delete
     )
     SELECT
       id,
       email,
       'Campus Chief Editor',
       1,
       NULL,
       true,
       true,
       true
     FROM auth.users
     WHERE lower(email) = lower('your-email@ch.amrita.edu');
     ```
6. Visit `http://localhost:3000/admin/login` to sign in and begin inviting Tier 2 Core Staff or Tier 3 Club Leads from the **Team & Invites** tab.

---

## 3. Deploying to Vercel

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/).
3. Set the following **Environment Variables** in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (e.g., `https://amrita-chennai-dispatch.vercel.app`)
4. Deploy. Update Supabase **Authentication -> URL Configuration** with your live Vercel `/auth/callback` URL so invite links and magic links redirect properly.

