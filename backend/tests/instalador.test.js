const fs = require('fs');
const path = require('path');
const { nombreBaseValido, cambiarNombreBase, problemaClave } = require('../scripts/instalar_base.cjs');

test('cambia el nombre de la base en el SQL', () => {
    const sql = "USE tienda_nueva; WHERE TABLE_SCHEMA = 'tienda_nueva';";
    expect(cambiarNombreBase(sql, 'mi_tienda')).toBe("USE mi_tienda; WHERE TABLE_SCHEMA = 'mi_tienda';");
});

test('rechaza nombres de base que podrían alterar el SQL', () => {
    expect(nombreBaseValido('mi_tienda2')).toBe(true);
    expect(nombreBaseValido('x; DROP DATABASE y')).toBe(false);
    expect(nombreBaseValido(undefined)).toBe(false);
});

test('valida la contraseña del administrador', () => {
    expect(problemaClave('abc', 'abc')).not.toBeNull();
    expect(problemaClave('abcdef', 'abcdeg')).not.toBeNull();
    expect(problemaClave('abcdef', 'abcdef')).toBeNull();
});

test('los datos iniciales no crean usuarios', () => {
    const sql = fs.readFileSync(path.join(__dirname, '..', '..', 'basededatos', '02_datos_iniciales.sql'), 'utf8');
    expect(sql).not.toMatch(/INTO\s+usuarios/i);
});
