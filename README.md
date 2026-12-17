# Trader Rehab

A responsive, multi-user trading journal built with Next.js, TypeScript, and Supabase.

## Included in this starter

- Email/password account registration and sign-in through Supabase Auth
- Personal dashboard with total trades, win rate, and net P&L
- Trade logging with market, direction, entry/exit, result, and notes
- User-scoped trade records protected by PostgreSQL Row Level Security (RLS)
- Responsive desktop and mobile layout

## 1. Create a Supabase project

Create a project at https://supabase.com. In the Supabase dashboard, open **SQL Editor** and run the complete contents of `supabase/schema.sql`.

In **Authentication → Providers → Email**, enable email sign-ups. For a quick test you may disable email confirmation, but enable it before launching publicly.

## 2. Configure environment variables

Copy `.env.example` to `.env.local` and add your Supabase project URL and anon/public key from **Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

The anon key is intended for browser use. Never add the Supabase service-role key to a `NEXT_PUBLIC_` variable or commit secrets to GitHub.

## 3. Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## 4. Deploy

Import this GitHub repository into Vercel, add the same two environment variables in the Vercel project settings, and deploy. Add your production domain to Supabase **Authentication → URL Configuration** (Site URL and Redirect URLs).

## Data privacy

Every trade row has a `user_id` referencing the authenticated Supabase user. PostgreSQL RLS policies enforce that users can only select, insert, update, or delete rows where `auth.uid() = user_id`. Do not remove these policies when adding features.

## Current scope

This is the first working foundation. Add-ons such as screenshots, advanced analytics, editable/deletable trades, export, and password reset can be layered on next. The original Canva design could not be fetched by the connected browser, so this implementation uses a clean Trader Rehab visual direction rather than claiming to be a pixel-perfect reproduction.
