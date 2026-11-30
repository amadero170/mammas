-- ====================================================================
-- Seguridad RLS (2026-11-29)
-- Cierra tres huecos confirmados con la llave pública (anon key):
--   A. Una mamá podía cambiar su propio profiles.role a 'admin'.
--   B. Una mamá podía insertar un proveedor ya aprobado y activo.
--   C. Un visitante anónimo podía insertar su correo como 'approved'
--      en mammas_autorizadas y saltarse la aprobación.
-- Además: search_path fijo en las funciones de public.
-- La app no depende de ninguno de estos permisos: edita profiles y
-- aprueba con el cliente de servicio (service_role), que ignora RLS.
-- ====================================================================

-- --------------------------------------------------
-- A) profiles: nadie puede cambiar role, email ni id con su sesión
-- --------------------------------------------------
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
REVOKE INSERT, DELETE, TRUNCATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (nombre, telefono, avatar_url) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Defensa extra: aunque alguien vuelva a dar permisos de más, el rol
-- solo lo puede cambiar el servidor (service_role) o una admin.
CREATE OR REPLACE FUNCTION public.prevent_role_self_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND auth.role() IN ('anon', 'authenticated')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No tienes permiso para cambiar el rol';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_prevent_role_change ON public.profiles;
CREATE TRIGGER profiles_prevent_role_change
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_change();

REVOKE EXECUTE ON FUNCTION public.prevent_role_self_change() FROM anon, authenticated, public;

-- --------------------------------------------------
-- B) providers: lo que inserta una mamá entra pendiente e inactivo
-- --------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can insert" ON public.providers;
CREATE POLICY "Authenticated users can insert" ON public.providers
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = creado_por
    AND (
      public.is_admin()
      OR (
        aprobacion = 'pendiente'
        AND is_active = false
        AND revisado_por IS NULL
        AND revisado_at IS NULL
        AND aprobado_por IS NULL
        AND aprobado_at IS NULL
        AND motivo_rechazo IS NULL
        AND COALESCE(rating_promedio, 0) = 0
        AND COALESCE(total_reviews, 0) = 0
      )
    )
  );

-- --------------------------------------------------
-- C) mammas_autorizadas: el público solo puede crear solicitudes pendientes
-- --------------------------------------------------
DROP POLICY IF EXISTS "Permitir insertar solicitudes" ON public.mammas_autorizadas;
CREATE POLICY "Permitir insertar solicitudes" ON public.mammas_autorizadas
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    estado = 'pending'
    AND revisado_por IS NULL
    AND revisado_at IS NULL
    AND razon_rechazo IS NULL
    AND invite_token_hash IS NULL
    AND invite_expires_at IS NULL
    AND invite_created_at IS NULL
    AND invite_used_at IS NULL
  );

-- --------------------------------------------------
-- Buenas prácticas: search_path fijo en las funciones
-- --------------------------------------------------
ALTER FUNCTION public.check_authorized_email() SET search_path = public;
ALTER FUNCTION public.check_max_images() SET search_path = public;
ALTER FUNCTION public.create_profile_for_user() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public;
ALTER FUNCTION public.is_admin() SET search_path = public;
ALTER FUNCTION public.update_provider_rating() SET search_path = public;
ALTER FUNCTION public.update_updated_at() SET search_path = public;

-- Las funciones de trigger no se llaman por la API
REVOKE EXECUTE ON FUNCTION public.check_authorized_email() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.create_profile_for_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
