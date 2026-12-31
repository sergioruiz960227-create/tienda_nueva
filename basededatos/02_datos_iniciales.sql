-- =====================================================================
-- Datos iniciales de Tienda Nueva
-- Ejecutar DESPUÉS de 01_estructura.sql. Se puede ejecutar varias veces
-- (no repite el Cliente General si ya existe).
-- Aquí no se crean usuarios ni contraseñas: el Administrador lo crea
-- backend/scripts/instalar_base.cjs con la contraseña que se escriba.
-- =====================================================================
USE tienda_nueva;

-- Cliente General: se usa para ventas de mostrador a personas que no están registradas.
-- Tiene límite de crédito 0, por eso nunca se le puede vender a crédito.
-- (Los clientes no tienen un campo único, así que se evita repetirlo con NOT EXISTS.)
INSERT INTO clientes (nombre, tipo_cliente, limite_credito, estado, observaciones)
SELECT 'Cliente General', 'Ocasional', 0, 'Activo', 'Ventas de mostrador a clientes no registrados'
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE nombre = 'Cliente General');
