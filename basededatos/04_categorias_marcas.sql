-- =====================================================================
-- Categorías y marcas como tablas propias
-- Ejecutar DESPUÉS de 01, 02 y 03. Se puede ejecutar varias veces sin repetir ni borrar datos.
--   1) Tablas "categorias" y "marcas", con nombres únicos (sin distinguir mayúsculas ni tildes).
--   2) Se llenan con las opciones iniciales y con las que ya usan los productos.
--   3) Cada producto queda enlazado con id_categoria e id_marca.
-- Las columnas de texto productos.categoria y productos.marca se conservan.
-- =====================================================================
SET NAMES utf8mb4;
USE tienda_nueva;

CREATE TABLE IF NOT EXISTS categorias (
    id_categoria INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    PRIMARY KEY (id_categoria),
    UNIQUE KEY uq_categorias_nombre (nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS marcas (
    id_marca INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    PRIMARY KEY (id_marca),
    UNIQUE KEY uq_marcas_nombre (nombre)
) ENGINE=InnoDB;

INSERT IGNORE INTO categorias (nombre) VALUES ('Abarrotes'), ('Lácteos'), ('Aseo'), ('Snacks'), ('Bebidas');
INSERT IGNORE INTO marcas (nombre) VALUES ('Alquería'), ('Diana'), ('Colgate'), ('Otros');

INSERT IGNORE INTO categorias (nombre)
    SELECT DISTINCT TRIM(categoria) FROM productos WHERE TRIM(categoria) <> '';
INSERT IGNORE INTO marcas (nombre)
    SELECT DISTINCT TRIM(marca) FROM productos WHERE marca IS NOT NULL AND TRIM(marca) <> '';

ALTER TABLE productos ADD COLUMN IF NOT EXISTS id_categoria INT UNSIGNED NULL;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS id_marca INT UNSIGNED NULL;

UPDATE productos p JOIN categorias c ON c.nombre = TRIM(p.categoria)
    SET p.id_categoria = c.id_categoria, p.categoria = c.nombre;
UPDATE productos p JOIN marcas m ON m.nombre = TRIM(p.marca)
    SET p.id_marca = m.id_marca, p.marca = m.nombre;

-- Llaves foráneas: impiden borrar una categoría o marca en uso. Se crean solo si todavía no existen.
SET @existe = (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = 'tienda_nueva' AND CONSTRAINT_NAME = 'fk_productos_categoria');
SET @sql = IF(@existe = 0, 'ALTER TABLE productos ADD CONSTRAINT fk_productos_categoria
    FOREIGN KEY (id_categoria) REFERENCES categorias (id_categoria)', 'DO 0');
PREPARE instruccion FROM @sql;
EXECUTE instruccion;
DEALLOCATE PREPARE instruccion;

SET @existe = (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = 'tienda_nueva' AND CONSTRAINT_NAME = 'fk_productos_marca');
SET @sql = IF(@existe = 0, 'ALTER TABLE productos ADD CONSTRAINT fk_productos_marca
    FOREIGN KEY (id_marca) REFERENCES marcas (id_marca)', 'DO 0');
PREPARE instruccion FROM @sql;
EXECUTE instruccion;
DEALLOCATE PREPARE instruccion;

-- Verificación: las dos columnas "sin_enlazar" deben ser 0
SELECT COUNT(*) AS productos,
    COALESCE(SUM(id_categoria IS NULL), 0) AS categoria_sin_enlazar,
    COALESCE(SUM(id_marca IS NULL AND TRIM(COALESCE(marca, '')) <> ''), 0) AS marca_sin_enlazar
FROM productos;
