-- La alerta "Semana completa — falta programar la siguiente" decidía si
-- una sesión correspondía a la semana ACTIVA comparando solo fecha +
-- nombre del día ("Día 1", "Día 2"...) — como toda semana nueva arranca
-- con esos mismos nombres por defecto, una sesión cargada con fechas que
-- se solapan al cambio de semana podía contarse por error como si fuera
-- de la semana nueva, disparando la alerta aunque el cliente recién
-- hubiera arrancado esa semana. Ahora cada sesión queda ligada a la
-- semana exacta en la que se registró.
alter table public.sesiones
  add column semana_id uuid references public.plan_semanas (id) on delete set null;

create index sesiones_semana_id_idx on public.sesiones (semana_id);
