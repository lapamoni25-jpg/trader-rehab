-- Expand Trader Rehab into the full two-page backtesting journal.
alter table public.trades
  add column if not exists trade_date date,
  add column if not exists timeframe text,
  add column if not exists confirmation text,
  add column if not exists setup_reason text,
  add column if not exists market_analysis text,
  add column if not exists stop_loss numeric(20,8),
  add column if not exists take_profit numeric(20,8),
  add column if not exists planned_rr numeric(10,2),
  add column if not exists actual_rr numeric(10,2),
  add column if not exists followed_rules boolean,
  add column if not exists price_behaved_as_expected boolean,
  add column if not exists what_went_well text,
  add column if not exists what_to_improve text,
  add column if not exists lesson_learned text,
  add column if not exists emotional_state text,
  add column if not exists rushed_trade boolean,
  add column if not exists interfered_with_sl_tp boolean,
  add column if not exists what_learned text,
  add column if not exists differently_next_time text,
  add column if not exists next_focus text,
  add column if not exists before_chart_path text,
  add column if not exists after_chart_path text;

update public.trades
set trade_date = coalesce(trade_date, traded_at::date)
where trade_date is null;

-- Private storage for each user's before/after chart screenshots.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trade-charts', 'trade-charts', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Users can view their own trade chart images" on storage.objects;
create policy "Users can view their own trade chart images"
on storage.objects for select to authenticated
using (bucket_id = 'trade-charts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can upload their own trade chart images" on storage.objects;
create policy "Users can upload their own trade chart images"
on storage.objects for insert to authenticated
with check (bucket_id = 'trade-charts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can update their own trade chart images" on storage.objects;
create policy "Users can update their own trade chart images"
on storage.objects for update to authenticated
using (bucket_id = 'trade-charts' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'trade-charts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete their own trade chart images" on storage.objects;
create policy "Users can delete their own trade chart images"
on storage.objects for delete to authenticated
using (bucket_id = 'trade-charts' and (storage.foldername(name))[1] = auth.uid()::text);
