-- Trader Rehab AI coach review history. Each review belongs to the signed-in user.
create table if not exists public.ai_trade_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trade_id uuid references public.trades(id) on delete cascade,
  review_type text not null check (review_type in ('trade_review','journal_review')),
  review_text text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_trade_reviews_user_created_idx
  on public.ai_trade_reviews (user_id, created_at desc);
alter table public.ai_trade_reviews enable row level security;
drop policy if exists "Users can read their own AI reviews" on public.ai_trade_reviews;
create policy "Users can read their own AI reviews" on public.ai_trade_reviews
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own AI reviews" on public.ai_trade_reviews;
create policy "Users can insert their own AI reviews" on public.ai_trade_reviews
  for insert to authenticated with check (auth.uid() = user_id);
