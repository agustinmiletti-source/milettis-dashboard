-- EJECUTAR EN SUPABASE SQL EDITOR
-- Agrega columna onboarding_done a la tabla negocios
-- Los usuarios existentes quedan con false (verán el onboarding la próxima vez)

ALTER TABLE negocios
ADD COLUMN IF NOT EXISTS onboarding_done boolean DEFAULT false;
