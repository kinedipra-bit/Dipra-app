-- El dolor se registraba en una escala 0-5, pero clínicamente se trabaja
-- con la escala EVA de 0 a 10 — se amplía el rango permitido. La energía
-- se deja igual (0-5), no es una escala clínica estándar.
alter table public.client_checkins_diarios
  drop constraint if exists client_checkins_diarios_dolor_check;

alter table public.client_checkins_diarios
  add constraint client_checkins_diarios_dolor_check check (dolor between 0 and 10);
