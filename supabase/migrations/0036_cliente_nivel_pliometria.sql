-- Nivel de pliometría del cliente (NSCA: Principiante/Intermedio/Avanzado)
-- — para poder comparar los contactos de pliometría programados por
-- SESIÓN contra el rango sugerido de su nivel (ver PLIOMETRIA_NSCA en
-- tablaIntensidad.ts). Null = todavía sin definir, no se muestra semáforo.
alter table public.clients
  add column nivel_pliometria text;

alter table public.clients
  add constraint clients_nivel_pliometria_check
  check (nivel_pliometria is null or nivel_pliometria in ('Principiante', 'Intermedio', 'Avanzado'));
