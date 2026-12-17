-- Trader Rehab: run this in the Supabase SQL Editor.
-- Each row belongs to its authenticated owner. RLS is the security boundary.
create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  market text not null,
  direction text not null check (direction in ('Long', 'Short')),
  entry_price numeric(20, 8) not null,
  exit_price numeric(20, 8),
  pnl numeric(20, 2) not null default 0,
  outcome text not null check (outcome in ('Win', 'Loss', 'Breakeven')),
  notes text,
  traded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists trades_user_traded_at_idx
  on public.trades (user_id, traded_at desc);

alter table public.trades enable row level security;

drop policy if exists "Users can read their own trades" on public.trades;
create policy "Users can read their own trades"
  on public.trades for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own trades" on public.trades;
create policy "Users can insert their own trades"
  on public.trades for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own trades" on public.trades;
create policy "Users can update their own trades"
  on public.trades for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own trades" on public.trades;
create policy "Users can delete their own trades"
  on public.trades for delete
  to authenticated
  using (auth.uid() = user_id);

-- Never expose the Supabase service-role key in the browser.
