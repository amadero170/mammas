-- ====================================================================
-- Eventos en línea (2026-11-30)
-- Agrega events.modalidad: 'presencial' (por defecto) o 'en_linea'.
-- Compatible hacia atrás: la versión anterior de la app no conoce la
-- columna y sigue funcionando, porque tiene valor por defecto y los
-- eventos en línea guardan "En línea" en `ubicacion`.
-- ====================================================================

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS modalidad text NOT NULL DEFAULT 'presencial';

ALTER TABLE public.events
  DROP CONSTRAINT IF EXISTS events_modalidad_check;
ALTER TABLE public.events
  ADD CONSTRAINT events_modalidad_check CHECK (modalidad IN ('presencial', 'en_linea'));
