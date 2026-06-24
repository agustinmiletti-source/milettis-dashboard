-- PIN del dueño para proteger las pantallas con números (Dashboard, Ingresos,
-- Resumen, Reportes) de los empleados. Guardamos solo el hash, nunca el PIN.
alter table public.negocios add column if not exists pin_hash text;
