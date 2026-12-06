-- Los tests de hombro (arco doloroso/Neer/Jobe/Hawkins) solo tenían
-- positivo/negativo, sin un comentario propio — a diferencia de ASLR y
-- rotación torácica, que ya tienen el suyo. Mismo patrón acá.
alter table public.client_pruebas_especiales_historial
  add column hombro_comentario text not null default '';
