-- "Dar de alta": cliente que ya no necesita programación activa (entrena
-- independiente, aunque siga usando el portal para registrar sesiones).
-- Sin esto, el aviso de "semana completa — falta programar la siguiente"
-- seguía sonando para siempre si el cliente seguía completando sus días
-- por su cuenta, aunque Nicolás ya no fuera a programarle nada más.
alter table public.clients
  add column de_alta boolean not null default false;
