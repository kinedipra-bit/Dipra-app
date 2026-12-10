-- Antes el límite de tamaño de los PDF de indicaciones (4 MB) lo imponía
-- solo el código de la app, pasando el archivo entero por un Server Action
-- de Next.js — en Vercel eso tiene un techo duro de ~4.5 MB por el límite
-- de tamaño de body de las funciones serverless, así que no alcanzaba con
-- subir el número en el código (ver KinePlanView.tsx/actions.ts: ahora el
-- archivo se sube directo del navegador a Storage, sin pasar por el
-- servidor de la app). Acá se sube el límite propio del bucket para que
-- Storage no lo siga rechazando antes de tiempo.
update storage.buckets
set file_size_limit = 20971520, -- 20 MB
    allowed_mime_types = array['application/pdf']
where id = 'indicaciones';
