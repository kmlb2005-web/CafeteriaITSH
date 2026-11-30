-- ============================================================
-- 003_politica_privacidad.sql — specs/014-aviso-privacidad
-- Módulo de aviso de privacidad: tabla de políticas versionadas y
-- bitácora inmutable de consentimientos (data-model.md). La versión 1
-- se siembra aquí como BORRADOR pendiente de revisión legal (FR-009);
-- cualquier texto aprobado se publica como versión 2+ y nunca edita
-- la que alguien ya aceptó (FR-011).
-- Aplicar: cd backend && npm run migrate
-- ============================================================

-- ------------------------------------------------------------
-- Políticas de privacidad (catálogo versionado, sólo-insert)
-- ------------------------------------------------------------
CREATE TABLE politica_privacidad (
  id            INT NOT NULL AUTO_INCREMENT,
  version       INT NOT NULL,
  titulo        VARCHAR(150) NOT NULL,
  contenido     MEDIUMTEXT NOT NULL,
  vigente_desde DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  creado_en     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_politica_version (version)
) ENGINE = InnoDB;

-- ------------------------------------------------------------
-- Consentimientos: quién aceptó qué versión y cuándo (append-only)
-- ------------------------------------------------------------
CREATE TABLE consentimiento_privacidad (
  id           INT NOT NULL AUTO_INCREMENT,
  usuario_id   INT NOT NULL,
  politica_id  INT NOT NULL,
  origen       VARCHAR(20) NOT NULL DEFAULT 'registro',
  aceptado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_consentimiento_usuario_politica (usuario_id, politica_id),
  CONSTRAINT fk_consentimiento_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuario (id) ON DELETE CASCADE,
  CONSTRAINT fk_consentimiento_politica
    FOREIGN KEY (politica_id) REFERENCES politica_privacidad (id)
) ENGINE = InnoDB;

-- ------------------------------------------------------------
-- Siembra idempotente de la versión 1 (borrador)
-- ------------------------------------------------------------
INSERT INTO politica_privacidad (version, titulo, contenido, vigente_desde)
SELECT
  1,
  'Aviso de privacidad — Sistema de Pedidos Anticipados Cafetería ITSH',
  'BORRADOR — PENDIENTE DE REVISIÓN LEGAL

Aviso de privacidad
Sistema de Pedidos Anticipados — Cafetería ITSH

1. Responsable del tratamiento
El Sistema de Pedidos Anticipados de la Cafetería ITSH es responsable de los datos personales que usted comparte a través de esta aplicación.

2. Datos que se recaban
- Nombre completo.
- Correo electrónico.
- Contraseña, que se almacena siempre cifrada y nunca en texto plano.
- Pedidos: platillos, cantidades, fecha y hora de recogida, estado y folio.
- Registro de aceptación de este aviso: fecha, hora y versión aceptada.

3. Finalidades
- Crear y mantener su cuenta de usuario.
- Procesar, preparar y entregar sus pedidos anticipados.
- Mostrar el estado de sus pedidos y avisarle cuando estén listos.
- Conservar la evidencia del aviso de privacidad que fue aceptado.

4. Base del tratamiento
El tratamiento se realiza con su consentimiento, otorgado al marcar la casilla de aceptación de este aviso al crear su cuenta.

5. Transferencias
No se comparten sus datos con terceros ni se envían a servicios fuera del plantel. No se capturan datos de tarjetas: los pagos se realizan en efectivo en la caja.

6. Derechos ARCO
Puede solicitar acceso, rectificación, cancelación u oposición escribiendo al correo de contacto indicado más abajo, o acudir a la administración del sistema.

7. Vigencia y cambios
Este aviso se publica por versión. Cualquier modificación se publica como una versión nueva; los registros de aceptación conservan la versión que fue aceptada.

8. Contacto
Consultas sobre este aviso: admin@itsh.mx',
  NOW()
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM politica_privacidad WHERE version = 1
);
