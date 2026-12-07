-- Hasta ahora solo se podía subir 1 PDF de indicaciones por cliente (se
-- pisaba al subir uno nuevo, siempre al mismo path
-- "<client_id>/indicaciones.pdf") — ahora se puede subir más de uno.
create table public.client_indicaciones_pdfs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  path text not null,
  nombre text not null,
  created_at timestamptz not null default now()
);

create index client_indicaciones_pdfs_client_idx on public.client_indicaciones_pdfs (client_id);

alter table public.client_indicaciones_pdfs enable row level security;
create policy "client_indicaciones_pdfs_all_authenticated"
  on public.client_indicaciones_pdfs for all to authenticated using (true) with check (true);

-- Migra el PDF único que ya hubiera cargado cada cliente a la tabla nueva,
-- para no perder acceso a lo que ya se había subido.
insert into public.client_indicaciones_pdfs (client_id, path, nombre)
select client_id, indicaciones_pdf_path, coalesce(indicaciones_pdf_nombre, 'indicaciones.pdf')
from public.plan_kine
where indicaciones_pdf_path is not null;

alter table public.plan_kine drop column indicaciones_pdf_path;
alter table public.plan_kine drop column indicaciones_pdf_nombre;
