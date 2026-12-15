-- =====================================================================
-- Corrección ÚNICA de las horas ya guardadas en la nube (TiDB Cloud).
-- Hasta ahora el servidor de la nube guardaba la hora en UTC (5 horas adelante de Colombia).
-- Este script resta 5 horas a las columnas DATETIME existentes (ventas, abonos, movimientos de
-- inventario, accesos de usuarios y fecha de Configuración).
--   * Se ejecuta SOLO en TiDB Cloud (en XAMPP las horas ya eran las de Colombia).
--   * Se ejecuta ANTES de subir el cambio del backend (db.js con la zona horaria de Colombia).
--   * Es seguro ejecutarlo dos veces: la segunda vez no cambia nada (queda anotado en ajustes_aplicados).
--   * Las columnas TIMESTAMP (fecha_creacion, fecha_registro) no se tocan: se corrigen solas.
--   * Las columnas DATE (fecha_credito, fecha_limite) tampoco se tocan.
-- No va en la carpeta basededatos para que cargar_estructura_nube.cjs no lo ejecute por error.
-- =====================================================================
USE tienda_nueva;

CREATE TABLE IF NOT EXISTS ajustes_aplicados (
    nombre VARCHAR(50) NOT NULL,
    fecha_aplicado DATETIME NOT NULL,
    PRIMARY KEY (nombre)
) ENGINE=InnoDB;

UPDATE ventas SET fecha = fecha - INTERVAL 5 HOUR
WHERE NOT EXISTS (SELECT 1 FROM ajustes_aplicados WHERE nombre = 'hora_colombia');

UPDATE abonos SET fecha = fecha - INTERVAL 5 HOUR
WHERE NOT EXISTS (SELECT 1 FROM ajustes_aplicados WHERE nombre = 'hora_colombia');

UPDATE movimientos_inventario SET fecha = fecha - INTERVAL 5 HOUR
WHERE NOT EXISTS (SELECT 1 FROM ajustes_aplicados WHERE nombre = 'hora_colombia');

UPDATE usuarios
SET ultimo_acceso = ultimo_acceso - INTERVAL 5 HOUR, acceso_anterior = acceso_anterior - INTERVAL 5 HOUR
WHERE NOT EXISTS (SELECT 1 FROM ajustes_aplicados WHERE nombre = 'hora_colombia');

UPDATE configuracion SET fecha_actualizacion = fecha_actualizacion - INTERVAL 5 HOUR
WHERE NOT EXISTS (SELECT 1 FROM ajustes_aplicados WHERE nombre = 'hora_colombia');

-- Siempre al final: deja anotado que la corrección ya se aplicó
INSERT IGNORE INTO ajustes_aplicados (nombre, fecha_aplicado) VALUES ('hora_colombia', NOW());

-- Verificación: debe mostrar una fila con 'hora_colombia'
SELECT nombre, fecha_aplicado FROM ajustes_aplicados;