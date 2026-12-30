-- Inscrições de notificação push (Web Push) por aparelho.
-- Só a conta dona ativa hoje (aviso diário de orçamentos vencendo para a
-- Nylce), mas a tabela é por usuário para poder abrir para a equipe depois.
-- O agendamento diário (pg_cron chamando a Edge Function quote-expiry-push)
-- é configurado no painel, fora do repositório, porque carrega o segredo
-- de chamada da função.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
