-- ============================================================
-- 004_aviso_privacidad_v2.sql — specs/014-aviso-privacidad
-- Publicación del texto completo del aviso de privacidad como
-- VERSIÓN 2 (FR-011): la versión 1 no se edita, se conserva y se
-- le sucede; los consentimientos ya registrados mantienen la versión
-- que aceptaron y la consulta pública pasa a leer esta.
-- El texto sigue marcado como borrador pendiente de revisión legal.
-- Aplicar: cd backend && npm run migrate
-- ============================================================

INSERT INTO politica_privacidad (version, titulo, contenido, vigente_desde)
SELECT
  2,
  'Aviso de privacidad — Sistema de Pedidos Anticipados Cafetería ITSH',
  'BORRADOR — PENDIENTE DE REVISIÓN LEGAL

AVISO DE PRIVACIDAD
Sistema de Pedidos Anticipados — Cafetería ITSH

1. Responsable del tratamiento
Responsable del tratamiento de sus datos personales es el Sistema de Pedidos Anticipados de la Cafetería ITSH, administrado por el plantel. Para cualquier asunto relacionado con este aviso puede escribir a admin@itsh.mx o acudir a la administración del sistema.

2. Datos personales que se recaban
El Sistema recaba únicamente los siguientes datos:
a) Identificación y contacto: nombre completo y correo electrónico.
b) Autenticación: su contraseña, que se almacena de forma cifrada; el Sistema no guarda ni recibe contraseñas en texto plano.
c) Pedidos: platillos, cantidades, fecha y hora de recogida, tipo de pedido (anticipado o de mostrador), número de folio y estado.
d) Control y evidencia: registro de la aceptación de este aviso (fecha, hora y versión aceptada) e historial de cambios de estado de sus pedidos.
El Sistema no captura datos de tarjetas de crédito o débito: los pagos se liquidan en efectivo en la caja. Tampoco recaba datos biométricos, de salud, de ubicación ni de archivos financieros.

3. Finalidades del tratamiento
Con los datos señalados en el apartado anterior se:
a) Crea y administra su cuenta de usuario.
b) Procesa, prepara y entrega sus pedidos anticipados y de mostrador.
c) Muestra el estado de sus pedidos y le avisa cuando están listos.
d) Atiende consultas, reclamaciones y validaciones relacionadas con sus pedidos.
e) Conserva la evidencia del aviso aceptado y produce reportes internos de operación sin datos que permitan identificarle.

4. Base del tratamiento (consentimiento)
La base del tratamiento es su consentimiento, otorgado al marcar la casilla "He leído y acepto el Aviso de privacidad" al crear su cuenta. El Sistema registra la versión del aviso que aceptó, junto con la fecha y hora de esa aceptación. Puede consultar el texto vigente en cualquier momento en la ruta /privacidad de la aplicación.

5. Transferencias
No se transfieren sus datos a terceros ni se envían fuera del plantel. No hay transferencias nacionales ni internacionales, y el Sistema no utiliza servicios externos de publicidad, analítica o perfiles de usuario.

6. Derechos ARCO
Usted puede acceder a sus datos, rectificarlos, solicitar su cancelación u oponerse a su tratamiento, así como limitar su uso o solicitar la portación, escribiendo a admin@itsh.mx con el correo registrado en su cuenta o acudiendo a la administración del sistema. Su solicitud se atenderá en un plazo razonable y se le informará el resultado por correo.

7. Revocación del consentimiento y baja de la cuenta
Puede revocar el consentimiento en cualquier momento solicitando la baja de su cuenta. La revocación no afecta la licitud del tratamiento realizado con anterioridad ni los pedidos ya entregados, y la información se conserva durante el tiempo que exista una obligación operativa o legal de conservarla.

8. Conservación y seguridad
Los datos se conservan mientras su cuenta esté activa y durante el tiempo necesario para cumplir las finalidades descritas. Se aplican medidas administrativas y técnicas de seguridad: acceso restringido por roles, sesión con caducidad, contraseñas cifradas y ausencia de datos de pago en el Sistema.

9. Actualizaciones de este aviso
Este aviso se publica por versiones. Cualquier modificación se publica como una versión nueva con su propia fecha de vigencia y se le informará en la aplicación; la versión que usted aceptó se conserva en el registro de su cuenta y puede consultarse en cualquier momento.

10. Uso por menores de edad
El registro está dirigido a alumnos y docentes del plantel. Quien no haya cumplido 18 años debe crear su cuenta con autorización de su tutor o representante legal.

11. Contacto
Dudas sobre este aviso o sobre el tratamiento de sus datos: admin@itsh.mx

Nota: este documento es un borrador pendiente de revisión legal. Cualquier cambio que introduce la revisión se publicará como una versión nueva de este aviso.',
  NOW()
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM politica_privacidad WHERE version = 2
);
