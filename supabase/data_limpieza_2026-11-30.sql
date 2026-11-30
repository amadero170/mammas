-- ====================================================================
-- Limpieza de datos (2026-11-30). Ya aplicada en producción; se guarda
-- como registro. Solo corrige datos inequívocos; lo que requiere decisión
-- de las admins (categorías, pendientes, eventos de prueba) queda fuera.
-- ====================================================================
begin;

-- 5. «Subasta en linea» es un evento en línea
update public.events
set modalidad = 'en_linea', ubicacion = 'En línea', zona = null, google_maps_link = null, direccion = null
where id = '2b31bde2-e501-400a-aeee-d5b7e5f9428c';

-- 6. Links de proveedores
-- Espacios sobrantes y textos vacíos
update public.providers set sitio_web = nullif(btrim(sitio_web), '') where sitio_web is distinct from nullif(btrim(sitio_web), '');
update public.providers set instagram = nullif(btrim(instagram), '') where instagram is distinct from nullif(btrim(instagram), '');
update public.providers set facebook  = nullif(btrim(facebook),  '') where facebook  is distinct from nullif(btrim(facebook),  '');

-- Instagram guardado como usuario o con la primera letra cortada
update public.providers set instagram = 'https://instagram.com/la_cruz_market'
where id = 'f8b16e32-612e-4807-8286-4902167d2257' and instagram = 'la_cruz_market';
update public.providers set instagram = 'https://instagram.com/disenonatural.vallarta/'
where id = '369cec5d-248a-4a77-bc94-8fbf113cb461' and instagram = 'nstagram.com/disenonatural.vallarta/';
-- Texto que no es un link
update public.providers set instagram = null
where id = 'a885f205-0192-4902-8610-9858217b927c' and instagram = 'https;//www,instagram.com';

-- «Sitio web» que en realidad es su Facebook (ya tienen el Facebook en su campo)
update public.providers set sitio_web = null
where id in (
  '020ce971-17ca-4f33-8c7d-ffb483234cf5', -- Uñas Noema
  '9116e7d4-1d8e-4559-968b-acc4d5bd82fd', -- Burguer LAB
  '7a8e6e40-270c-42c6-a61f-291cd22c9df0', -- Jaqueline Abarca
  '165eeb2d-8656-4930-93bb-dc1da667ea36'  -- Karen Manjarrez
) and sitio_web ~* 'facebook\.com' and facebook is not null;
-- «Sitio web» que no es un dominio (Lancy Creaciones: "lancycreaciones")
update public.providers set sitio_web = null
where id = '7cc2e21a-5f0e-4cfd-87c0-34772bf60b70' and sitio_web = 'lancycreaciones';

-- 10. Zonas: "Bucerias" sin acento y zona vacía
update public.providers set zona = 'Bucerías' where zona = 'Bucerias';
update public.providers set zona = null where btrim(zona) = '';

-- 12. Columna estado de proveedores alineada con is_active
update public.providers
set estado = case when is_active then 'active' else 'inactive' end
where estado is distinct from case when is_active then 'active' else 'inactive' end;

-- 12. Política sobrante de events (filtraba por 'published', valor que no se usa)
drop policy if exists "Public read access" on public.events;

commit;
