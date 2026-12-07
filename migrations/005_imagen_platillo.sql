-- ============================================================
-- 005_imagen_platillo.sql — PWA + imágenes por platillo
-- (specs/015-pwa-imagenes-platillos, data-model.md)
--
-- Agrega la ruta de la foto del platillo. NULL = sin imagen
-- (comportamiento previo: la UI muestra el ícono de categoría).
-- La ruta apunta a /uploads/platillos/<uuid>.<ext>, servida por
-- express.static desde backend/uploads/ (fuera de git).
-- ============================================================

ALTER TABLE platillo
  ADD COLUMN imagen VARCHAR(255) NULL AFTER descripcion;
