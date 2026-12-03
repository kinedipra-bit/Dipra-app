-- Agrupa varios mesociclos bajo un nombre común (ej. macrociclo
-- "Pretemporada" = Mesociclo 1 + Mesociclo 2 + Mesociclo 3) — mismo patrón
-- que mesociclo: texto libre, editable por el profesional.
alter table public.plan_semanas
  add column macrociclo text not null default '';
