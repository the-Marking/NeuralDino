-- F7a — schema da nuvem (Supabase/Postgres).
-- Rodar UMA vez no SQL Editor do dashboard do projeto.
-- Segurança: tudo atrás de RLS; a anon/publishable key só consegue o que as
-- políticas abaixo deixam. Escrita em duelos/elo fica para a service_role
-- (Edge Functions, F7b) — não há política de insert/update para authenticated.

create extension if not exists pgcrypto; -- gen_random_uuid()

-- ---------------------------------------------------------------- perfis --
-- Uma linha por usuário de auth (convidado anônimo hoje, social depois:
-- o Supabase faz o link anonymous -> OAuth mantendo o mesmo auth.uid()).
create table if not exists public.perfis_nuvem (
  id              uuid primary key references auth.users(id) on delete cascade,
  username        text unique,
  nome_exibicao   text not null default '',
  avatar          jsonb not null default '{}'::jsonb,
  moedas          integer not null default 0 check (moedas >= 0),
  elo             integer not null default 100,
  slots_comprados integer not null default 0 check (slots_comprados between 0 and 10),
  cosmeticos      jsonb not null default '{}'::jsonb, -- { possui: [], equipado: {} }
  versao_perfil   integer not null default 2,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);

-- ------------------------------------------------------------------ bots --
-- Espelho dos slots do perfil local (máx. 15 = índice 0..14).
create table if not exists public.bots_nuvem (
  id            uuid primary key default gen_random_uuid(),
  dono          uuid not null references public.perfis_nuvem(id) on delete cascade,
  slot          integer not null check (slot between 0 and 14),
  nome          text not null default '',
  modo          text not null default 'classico',
  genoma        jsonb not null,
  atualizado_em timestamptz not null default now(),
  unique (dono, slot)
);

-- ---------------------------------------------------------------- duelos --
-- Registro do melhor-de-3 (F7b). Rounds/resultado escritos só pela
-- service_role; authenticated apenas lê os próprios.
create table if not exists public.duelos (
  id        uuid primary key default gen_random_uuid(),
  jogador_a uuid not null references public.perfis_nuvem(id),
  jogador_b uuid not null references public.perfis_nuvem(id),
  seeds     integer[] not null,
  rounds    jsonb not null default '[]'::jsonb,
  vencedor  uuid references public.perfis_nuvem(id),
  criado_em timestamptz not null default now(),
  check (jogador_a <> jogador_b)
);

-- ------------------------------------------------------------ elo history --
create table if not exists public.elo_historico (
  id         bigint generated always as identity primary key,
  jogador    uuid not null references public.perfis_nuvem(id) on delete cascade,
  duelo      uuid references public.duelos(id) on delete set null,
  delta      integer not null,
  elo_depois integer not null,
  criado_em  timestamptz not null default now()
);

create index if not exists idx_bots_dono on public.bots_nuvem (dono);
create index if not exists idx_duelos_par on public.duelos (
  least(jogador_a, jogador_b), greatest(jogador_a, jogador_b), criado_em
);
create index if not exists idx_elo_jogador on public.elo_historico (jogador, criado_em);

-- --------------------------------------------------------------- triggers --
create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end $$;

drop trigger if exists trg_perfis_atualizado on public.perfis_nuvem;
create trigger trg_perfis_atualizado
  before update on public.perfis_nuvem
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists trg_bots_atualizado on public.bots_nuvem;
create trigger trg_bots_atualizado
  before update on public.bots_nuvem
  for each row execute function public.tocar_atualizado_em();

-- -------------------------------------------------------------------- RLS --
alter table public.perfis_nuvem  enable row level security;
alter table public.bots_nuvem    enable row level security;
alter table public.duelos        enable row level security;
alter table public.elo_historico enable row level security;

-- Perfis: escrita e leitura só do próprio dono. O ranking (F7c) NÃO lê esta
-- tabela direto: lê a view `ranking_publico` abaixo (id/nome/avatar/elo), porque
-- moedas e cosméticos comprados não são dado público.
create policy perfis_leitura on public.perfis_nuvem
  for select to authenticated using (id = auth.uid());
create policy perfis_criacao on public.perfis_nuvem
  for insert to authenticated with check (id = auth.uid());
create policy perfis_escrita on public.perfis_nuvem
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- View pública do ranking: roda com privilégio do dono (postgres), então
-- authenticated consegue ler nome/elo sem tocar nas colunas privadas.
-- (drop+create: `create or replace view` não aceita mudar a lista de colunas.)
drop view if exists public.ranking_publico;
create view public.ranking_publico as
  select id, nome_exibicao, avatar, elo
  from public.perfis_nuvem
  order by elo desc;

-- Bots: só o dono vê e mexe (genoma é propriedade do jogador; o servidor
-- busca via service_role quando valida duelo).
create policy bots_dono on public.bots_nuvem
  for all to authenticated using (dono = auth.uid()) with check (dono = auth.uid());

-- Duelos: participantes leem; insert/update só service_role (sem política
-- para authenticated de propósito).
create policy duelos_participantes on public.duelos
  for select to authenticated
  using (jogador_a = auth.uid() or jogador_b = auth.uid());

-- Histórico de elo: só o próprio jogador.
create policy elo_dono on public.elo_historico
  for select to authenticated using (jogador = auth.uid());
