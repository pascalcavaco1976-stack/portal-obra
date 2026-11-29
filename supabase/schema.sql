-- =====================================================================
--  Portal de Obra — esquema da base de dados (Supabase / PostgreSQL)
--  Executar UMA vez em: Supabase > SQL Editor > New query > Run
--
--  SEGURANÇA: o isolamento entre clientes é garantido AQUI, na base de
--  dados, por Row Level Security (RLS). Mesmo que alguém manipule o
--  site no browser, a base de dados só devolve as linhas das obras a
--  que esse utilizador tem acesso.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Perfis (1 por utilizador autenticado). Papel: 'cliente' ou 'admin'.
-- ---------------------------------------------------------------------
create table public.perfis (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null,
  nome       text,
  telefone   text,
  papel      text not null default 'cliente' check (papel in ('cliente','admin')),
  criado_em  timestamptz not null default now()
);

-- Cria automaticamente o perfil quando um utilizador é convidado/criado
create or replace function public.novo_utilizador()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, email, nome)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger ao_criar_utilizador
  after insert on auth.users
  for each row execute function public.novo_utilizador();

-- ---------------------------------------------------------------------
-- Obras
-- ---------------------------------------------------------------------
create table public.obras (
  id                 uuid primary key default gen_random_uuid(),
  nome               text not null,
  morada             text,
  descricao          text,
  data_inicio        date,
  data_fim_prevista  date,
  estado             text not null default 'em_curso'
                     check (estado in ('planeamento','em_curso','pausada','concluida')),
  estado_prazo       text not null default 'no_prazo'
                     check (estado_prazo in ('no_prazo','atencao','atrasado')),
  nota_prazo         text,
  proximos_passos    text,           -- uma linha por passo
  valor_contrato     numeric(12,2),
  gestor_nome        text,
  gestor_telefone    text,
  gestor_email       text,
  atualizado_em      timestamptz not null default now(),
  criado_em          timestamptz not null default now()
);

-- Quem pode ver cada obra (permite vários utilizadores por obra, ex.: um casal)
create table public.obra_acessos (
  obra_id        uuid not null references public.obras(id) on delete cascade,
  utilizador_id  uuid not null references public.perfis(id) on delete cascade,
  primary key (obra_id, utilizador_id)
);

-- ---------------------------------------------------------------------
-- Dados de cada obra
-- ---------------------------------------------------------------------
create table public.fases (
  id           uuid primary key default gen_random_uuid(),
  obra_id      uuid not null references public.obras(id) on delete cascade,
  nome         text not null,
  ordem        int  not null default 1,
  peso         numeric not null default 1,   -- importância no progresso global
  progresso    int  not null default 0 check (progresso between 0 and 100),
  estado       text not null default 'por_iniciar'
               check (estado in ('por_iniciar','em_curso','concluida')),
  data_inicio  date,
  data_fim     date,
  criado_em    timestamptz not null default now()
);

create table public.atualizacoes (            -- diário de obra
  id         uuid primary key default gen_random_uuid(),
  obra_id    uuid not null references public.obras(id) on delete cascade,
  data       date not null default current_date,
  titulo     text not null,
  texto      text,
  fotos      text[] not null default '{}',    -- caminhos no Storage
  criado_em  timestamptz not null default now()
);

create table public.decisoes (                -- o que o cliente tem de decidir
  id             uuid primary key default gen_random_uuid(),
  obra_id        uuid not null references public.obras(id) on delete cascade,
  titulo         text not null,
  descricao      text,
  prazo          date,
  estado         text not null default 'pendente'
                 check (estado in ('pendente','respondida','fechada')),
  resposta       text,
  respondido_em  timestamptz,
  criado_em      timestamptz not null default now()
);

create table public.pagamentos (
  id             uuid primary key default gen_random_uuid(),
  obra_id        uuid not null references public.obras(id) on delete cascade,
  descricao      text not null,
  valor          numeric(12,2) not null default 0,
  data_prevista  date,
  estado         text not null default 'previsto'
                 check (estado in ('previsto','faturado','pago')),
  criado_em      timestamptz not null default now()
);

create table public.documentos (
  id         uuid primary key default gen_random_uuid(),
  obra_id    uuid not null references public.obras(id) on delete cascade,
  nome       text not null,
  categoria  text not null default 'Outros',
  caminho    text,                              -- caminho no Storage ou URL
  criado_em  timestamptz not null default now()
);

create table public.perguntas (               -- canal assíncrono cliente → empresa
  id             uuid primary key default gen_random_uuid(),
  obra_id        uuid not null references public.obras(id) on delete cascade,
  autor_id       uuid references public.perfis(id) on delete set null default auth.uid(),
  pergunta       text not null,
  resposta       text,
  respondido_em  timestamptz,
  criado_em      timestamptz not null default now()
);

create index on public.fases (obra_id);
create index on public.atualizacoes (obra_id);
create index on public.decisoes (obra_id);
create index on public.pagamentos (obra_id);
create index on public.documentos (obra_id);
create index on public.perguntas (obra_id);
create index on public.obra_acessos (utilizador_id);

-- ---------------------------------------------------------------------
-- Funções de autorização
-- ---------------------------------------------------------------------
create or replace function public.e_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin');
$$;

create or replace function public.tem_acesso(p_obra uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.e_admin()
      or exists (select 1 from public.obra_acessos
                 where obra_id = p_obra and utilizador_id = auth.uid());
$$;

-- Para ficheiros: a 1ª pasta do caminho é o id da obra ("<obra_id>/foto.jpg")
create or replace function public.tem_acesso_ficheiro(p_caminho text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare pasta text := split_part(p_caminho, '/', 1);
begin
  if pasta !~ '^[0-9a-fA-F-]{36}$' then return public.e_admin(); end if;
  return public.tem_acesso(pasta::uuid);
end $$;

-- ---------------------------------------------------------------------
-- Permissões base: só utilizadores com login. Quem não tem login (anon)
-- não acede a nenhuma tabela. As linhas visíveis são decididas pela RLS.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.perfis, public.obras, public.obra_acessos, public.fases, public.atualizacoes,
  public.decisoes, public.pagamentos, public.documentos, public.perguntas
  to authenticated;
revoke all on
  public.perfis, public.obras, public.obra_acessos, public.fases, public.atualizacoes,
  public.decisoes, public.pagamentos, public.documentos, public.perguntas
  from anon;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.perfis       enable row level security;
alter table public.obras        enable row level security;
alter table public.obra_acessos enable row level security;

create policy perfis_ler    on public.perfis for select using (id = auth.uid() or public.e_admin());
create policy perfis_admin  on public.perfis for update using (public.e_admin()) with check (public.e_admin());
-- (sem política de insert: perfis só são criados pelo trigger; ninguém se promove a admin)

create policy obras_ler     on public.obras for select using (public.tem_acesso(id));
create policy obras_admin   on public.obras for all    using (public.e_admin()) with check (public.e_admin());

create policy acessos_ler   on public.obra_acessos for select using (utilizador_id = auth.uid() or public.e_admin());
create policy acessos_admin on public.obra_acessos for all    using (public.e_admin()) with check (public.e_admin());

do $$
declare t text;
begin
  foreach t in array array['fases','atualizacoes','decisoes','pagamentos','documentos','perguntas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select using (public.tem_acesso(obra_id))', t || '_ler', t);
    execute format('create policy %I on public.%I for all using (public.e_admin()) with check (public.e_admin())', t || '_admin', t);
  end loop;
end $$;

-- O cliente pode colocar perguntas na SUA obra (mas não responder nem editar)
create policy perguntas_cliente on public.perguntas for insert
  with check (public.tem_acesso(obra_id) and autor_id = auth.uid() and resposta is null);

-- O cliente responde a decisões apenas através desta função (só altera a resposta)
create or replace function public.responder_decisao(p_id uuid, p_resposta text)
returns void language plpgsql security definer set search_path = public as $$
declare v_obra uuid; v_estado text;
begin
  select obra_id, estado into v_obra, v_estado from public.decisoes where id = p_id;
  if v_obra is null or not public.tem_acesso(v_obra) then
    raise exception 'Sem permissão';
  end if;
  if v_estado <> 'pendente' then
    raise exception 'Esta decisão já foi respondida';
  end if;
  update public.decisoes
     set resposta = left(p_resposta, 4000), estado = 'respondida', respondido_em = now()
   where id = p_id;
end $$;

revoke all on function public.responder_decisao(uuid, text) from public, anon;
grant execute on function public.responder_decisao(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- "Última atualização" da obra: muda sempre que a EMPRESA altera algo
-- ---------------------------------------------------------------------
create or replace function public.tocar_obra()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.e_admin() then
    update public.obras set atualizado_em = now()
     where id = coalesce(new.obra_id, old.obra_id);
  end if;
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['fases','atualizacoes','decisoes','pagamentos','documentos'] loop
    execute format('create trigger %I after insert or update or delete on public.%I
                    for each row execute function public.tocar_obra()', t || '_tocar', t);
  end loop;
end $$;

create or replace function public.obra_atualizada()
returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;

create trigger obras_atualizado before update on public.obras
  for each row execute function public.obra_atualizada();

-- ---------------------------------------------------------------------
-- Tempo real (o dashboard do cliente atualiza-se sozinho). Respeita RLS.
-- ---------------------------------------------------------------------
alter publication supabase_realtime
  add table public.obras, public.fases, public.atualizacoes,
            public.decisoes, public.pagamentos, public.documentos, public.perguntas;

-- ---------------------------------------------------------------------
-- Ficheiros (fotografias e documentos) — bucket PRIVADO
-- Caminho: <obra_id>/<ficheiro>. Acesso via links temporários (1 hora).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('obras', 'obras', false)
on conflict (id) do nothing;

create policy obras_ficheiros_ler on storage.objects for select
  using (bucket_id = 'obras' and public.tem_acesso_ficheiro(name));
create policy obras_ficheiros_inserir on storage.objects for insert
  with check (bucket_id = 'obras' and public.e_admin());
create policy obras_ficheiros_alterar on storage.objects for update
  using (bucket_id = 'obras' and public.e_admin());
create policy obras_ficheiros_apagar on storage.objects for delete
  using (bucket_id = 'obras' and public.e_admin());

-- =====================================================================
-- DEPOIS de se convidar a si próprio (Authentication > Users > Invite),
-- torne-se administrador (substitua pelo seu email):
--
--   update public.perfis set papel = 'admin' where email = 'o-seu@email.pt';
-- =====================================================================
