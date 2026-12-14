-- Comentario de la semana en Plan (fuerza) — texto libre para explicarle al
-- cliente qué cambió y por qué (ej. "esta semana subimos el peso en
-- sentadilla según lo que hablamos"). Se ve en su portal igual que
-- mesociclo/objetivo (en vivo, no depende de "Compartir rutina" — mismo
-- criterio que esos dos campos).
alter table public.plan_semanas
  add column comentario text not null default '';
