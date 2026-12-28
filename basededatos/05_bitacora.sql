-- =====================================================================
-- Historial de actividad por usuario
-- Ejecutar DESPUÉS de 01, 02, 03 y 04. Se puede ejecutar varias veces sin repetir ni borrar datos.
--   Tabla "bitacora_actividad": quién hizo qué y cuándo. El sistema solo agrega filas:
--   no tiene ninguna ruta para editarlas ni borrarlas.
-- =====================================================================
SET NAMES utf8mb4;
USE tienda_nueva;

CREATE TABLE IF NOT EXISTS bitacora_actividad (
    id_actividad INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_usuario INT UNSIGNED NOT NULL,
    fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modulo VARCHAR(30) NOT NULL,
    accion VARCHAR(40) NOT NULL,
    entidad VARCHAR(30) NOT NULL,
    id_entidad INT UNSIGNED NULL,          -- id del registro afectado (vacío si no aplica)
    detalle TEXT NULL,                     -- texto en formato JSON con los valores anteriores y nuevos
    PRIMARY KEY (id_actividad),
    KEY ix_bitacora_fecha (fecha),
    KEY ix_bitacora_usuario (id_usuario, fecha),
    CONSTRAINT fk_bitacora_usuarios FOREIGN KEY (id_usuario)
        REFERENCES usuarios (id_usuario) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Verificación: "columnas" debe ser 8
SELECT COUNT(*) AS columnas FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'tienda_nueva' AND TABLE_NAME = 'bitacora_actividad';
    