-- La 0037 parece haber quedado a medias en producción (la tabla
-- client_indicaciones_pdfs no existe) — esta versión es idempotente: se
-- puede correr de nuevo sin romper nada, sea cual sea el estado en el que
-- haya quedado.
create table if not exists public.client_indicaciones_pdfs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  path text not null,
  nombre text not null,
  created_at timestamptz not null default now()
);

create index if not exists client_indicaciones_pdfs_client_idx on public.client_indicaciones_pdfs (client_id);

alter table public.client_indicaciones_pdfs enable row level security;

drop policy if exists "client_indicaciones_pdfs_all_authenticated" on public.client_indicaciones_pdfs;
create policy "client_indicaciones_pdfs_all_authenticated"
  on public.client_indicaciones_pdfs for all to authenticated using (true) with check (true);

-- Migra el PDF único viejo solo si las columnas todavía existen (si la
-- 0037 ya las había borrado, no hace nada acá).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'plan_kine' and column_name = 'indicaciones_pdf_path'
  ) then
    insert into public.client_indicaciones_pdfs (client_id, path, nombre)
    select client_id, indicaciones_pdf_path, coalesce(indicaciones_pdf_nombre, 'indicaciones.pdf')
    from public.plan_kine
    where indicaciones_pdf_path is not null;

    alter table public.plan_kine drop column indicaciones_pdf_path;
    alter table public.plan_kine drop column indicaciones_pdf_nombre;
  end if;
end $$;
