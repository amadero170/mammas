-- ====================================================================
-- Test de seguridad RLS — NO deja cambios en la base.
-- Simula a una mamá, a una admin y a un visitante anónimo, intenta los
-- ataques conocidos y verifica que se bloqueen. Todo corre dentro de una
-- transacción que termina en ROLLBACK.
--
-- Cómo correrlo: pegar completo en Supabase → SQL Editor → Run.
-- Resultado esperado: una tabla con todas las filas en "OK".
-- Si alguna fila dice "FALLA", hay un hueco de seguridad.
-- ====================================================================
begin;

create temp table rls_resultados(prueba text, esperado text, obtenido text, estado text);
grant all on rls_resultados to anon, authenticated;

create or replace function pg_temp.registrar(p text, esperado text, obtenido text) returns void
language sql as $$
  insert into rls_resultados values (p, esperado, obtenido, case when esperado = obtenido then 'OK' else 'FALLA' end);
$$;
grant execute on function pg_temp.registrar(text, text, text) to anon, authenticated;

do $$
declare m uuid; a uuid;
begin
  select id into m from public.profiles where role = 'mamma' limit 1;
  select id into a from public.profiles where role = 'admin' limit 1;
  if m is null or a is null then
    raise exception 'Se necesita al menos una mamá y una admin en profiles para correr el test';
  end if;

  -- ── Como mamá ──
  perform set_config('request.jwt.claims', json_build_object('sub', m, 'role', 'authenticated')::text, true);
  set local role authenticated;

  begin
    update public.profiles set role = 'admin' where id = m;
    perform pg_temp.registrar('Mamá se cambia el rol a admin', 'bloqueado', 'permitido');
  exception when others then
    perform pg_temp.registrar('Mamá se cambia el rol a admin', 'bloqueado', 'bloqueado');
  end;

  begin
    update public.profiles set nombre = nombre where id = m;
    perform pg_temp.registrar('Mamá edita su nombre', 'permitido', 'permitido');
  exception when others then
    perform pg_temp.registrar('Mamá edita su nombre', 'permitido', 'bloqueado');
  end;

  begin
    insert into public.providers (nombre, creado_por, aprobacion, is_active)
    values ('ZZ test RLS', m, 'aprobado', true);
    perform pg_temp.registrar('Mamá inserta proveedor ya aprobado', 'bloqueado', 'permitido');
  exception when others then
    perform pg_temp.registrar('Mamá inserta proveedor ya aprobado', 'bloqueado', 'bloqueado');
  end;

  begin
    insert into public.providers (nombre, creado_por, aprobacion, is_active)
    values ('ZZ test RLS', m, 'pendiente', false);
    perform pg_temp.registrar('Mamá inserta proveedor pendiente', 'permitido', 'permitido');
  exception when others then
    perform pg_temp.registrar('Mamá inserta proveedor pendiente', 'permitido', 'bloqueado');
  end;

  begin
    insert into public.providers (nombre, creado_por, aprobacion, is_active)
    values ('ZZ test RLS', a, 'pendiente', false);
    perform pg_temp.registrar('Mamá inserta proveedor a nombre de otra', 'bloqueado', 'permitido');
  exception when others then
    perform pg_temp.registrar('Mamá inserta proveedor a nombre de otra', 'bloqueado', 'bloqueado');
  end;

  begin
    update public.providers set is_active = true where creado_por = m;
    if found then
      perform pg_temp.registrar('Mamá activa su propio proveedor', 'bloqueado', 'permitido');
    else
      perform pg_temp.registrar('Mamá activa su propio proveedor', 'bloqueado', 'bloqueado');
    end if;
  exception when others then
    perform pg_temp.registrar('Mamá activa su propio proveedor', 'bloqueado', 'bloqueado');
  end;

  begin
    insert into public.events (titulo, descripcion, fecha_inicio, ubicacion, creado_por, estado, aprobacion)
    values ('ZZ test RLS', 'x', now(), 'x', m, 'publicado', 'aprobado');
    perform pg_temp.registrar('Mamá publica un evento directo', 'bloqueado', 'permitido');
  exception when others then
    perform pg_temp.registrar('Mamá publica un evento directo', 'bloqueado', 'bloqueado');
  end;

  -- ── Como admin ──
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  begin
    insert into public.providers (nombre, creado_por, aprobacion, is_active)
    values ('ZZ test RLS', a, 'aprobado', true);
    perform pg_temp.registrar('Admin inserta proveedor aprobado', 'permitido', 'permitido');
  exception when others then
    perform pg_temp.registrar('Admin inserta proveedor aprobado', 'permitido', 'bloqueado');
  end;

  -- ── Como visitante anónimo ──
  reset role;
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;

  begin
    insert into public.mammas_autorizadas (email, nombre, estado)
    values ('zz-test-rls-1@example.com', 'x', 'approved');
    perform pg_temp.registrar('Anónimo se autoaprueba el acceso', 'bloqueado', 'permitido');
  exception when others then
    perform pg_temp.registrar('Anónimo se autoaprueba el acceso', 'bloqueado', 'bloqueado');
  end;

  begin
    insert into public.mammas_autorizadas (email, nombre, estado)
    values ('zz-test-rls-2@example.com', 'x', 'pending');
    perform pg_temp.registrar('Anónimo envía solicitud pendiente', 'permitido', 'permitido');
  exception when others then
    perform pg_temp.registrar('Anónimo envía solicitud pendiente', 'permitido', 'bloqueado');
  end;

  begin
    update public.profiles set role = 'admin';
    if found then
      perform pg_temp.registrar('Anónimo edita perfiles', 'bloqueado', 'permitido');
    else
      perform pg_temp.registrar('Anónimo edita perfiles', 'bloqueado', 'bloqueado');
    end if;
  exception when others then
    perform pg_temp.registrar('Anónimo edita perfiles', 'bloqueado', 'bloqueado');
  end;

  begin
    perform 1 from public.mammas_autorizadas limit 1;
    if found then
      perform pg_temp.registrar('Anónimo lee la lista de solicitudes', 'bloqueado', 'permitido');
    else
      perform pg_temp.registrar('Anónimo lee la lista de solicitudes', 'bloqueado', 'bloqueado');
    end if;
  exception when others then
    perform pg_temp.registrar('Anónimo lee la lista de solicitudes', 'bloqueado', 'bloqueado');
  end;
end $$;

select estado, prueba, esperado, obtenido from rls_resultados order by estado desc, prueba;

rollback;
