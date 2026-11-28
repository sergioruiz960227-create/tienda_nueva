-- =====================================================================
-- Módulo Configuración de Tienda Nueva
-- Ejecutar DESPUÉS de 01_estructura.sql y 02_datos_iniciales.sql.
-- Se puede ejecutar varias veces sin repetir ni borrar datos.
--   1) Tabla "configuracion": una sola fila (id 1) con los datos de la tienda.
--   2) Columnas nuevas en "usuarios": ultimo_acceso y acceso_anterior.
-- =====================================================================
USE tienda_nueva;

-- ---------------------------------------------------------------------
-- configuracion: datos de la tienda (una sola fila, siempre id = 1)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion (
    id TINYINT UNSIGNED NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    nit VARCHAR(20) NULL,
    telefono VARCHAR(20) NULL,
    direccion VARCHAR(200) NULL,
    correo VARCHAR(100) NULL,
    actualizado_por INT UNSIGNED NULL,           -- usuario que guardó el último cambio
    fecha_actualizacion DATETIME NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_configuracion_fila_unica CHECK (id = 1),
    CONSTRAINT fk_configuracion_usuario FOREIGN KEY (actualizado_por)
        REFERENCES usuarios (id_usuario) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Fila inicial (con los datos que ya mostraba la pantalla); si ya existe, no se toca
INSERT IGNORE INTO configuracion (id, nombre, nit, telefono)
VALUES (1, 'Tienda Nueva del Libertador', '900103400-7', '3228602655');

-- ---------------------------------------------------------------------
-- usuarios: registro de accesos (el login los llena en cada inicio de sesión)
--   ultimo_acceso   -> el inicio de sesión más reciente
--   acceso_anterior -> el inicio de sesión de antes (es el que muestra "Mi cuenta")
-- ---------------------------------------------------------------------
ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS ultimo_acceso DATETIME NULL,
    ADD COLUMN IF NOT EXISTS acceso_anterior DATETIME NULL;