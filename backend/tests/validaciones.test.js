// Pruebas unitarias de las funciones de validación compartidas (src/utils/validaciones.js)
const { textoValido, opcional, correoValido, idValido, fechaValida } = require('../src/utils/validaciones');

describe('textoValido', () => {
    test('acepta un texto con contenido', () => {
        expect(textoValido('Sergio')).toBe(true);
    });

    test('rechaza texto vacío o con solo espacios', () => {
        expect(textoValido('')).toBe(false);
        expect(textoValido('   ')).toBe(false);
    });

    test('rechaza valores que no son texto', () => {
        expect(textoValido(null)).toBe(false);
        expect(textoValido(undefined)).toBe(false);
        expect(textoValido(123)).toBe(false);
    });
});

describe('opcional', () => {
    test('devuelve el texto sin espacios sobrantes', () => {
        expect(opcional('  3001234567 ')).toBe('3001234567');
    });

    test('devuelve null cuando el valor viene vacío o no existe', () => {
        expect(opcional('   ')).toBeNull();
        expect(opcional(undefined)).toBeNull();
    });
});

describe('correoValido', () => {
    test('acepta correos con formato nombre@dominio.ext', () => {
        expect(correoValido('ana@correo.com')).toBe(true);
        expect(correoValido('  ana@correo.com  ')).toBe(true);
    });

    test('rechaza correos sin dominio, sin arroba o con espacios', () => {
        expect(correoValido('ana@correo')).toBe(false);
        expect(correoValido('anacorreo.com')).toBe(false);
        expect(correoValido('ana perez@correo.com')).toBe(false);
        expect(correoValido('@correo.com')).toBe(false);
    });

    test('rechaza valores que no son texto', () => {
        expect(correoValido(null)).toBe(false);
        expect(correoValido(42)).toBe(false);
    });
});

describe('idValido', () => {
    test('acepta enteros positivos, como texto o como número', () => {
        expect(idValido('5')).toBe(true);
        expect(idValido(120)).toBe(true);
    });

    test('rechaza cero, negativos, decimales, ceros a la izquierda y texto', () => {
        expect(idValido('0')).toBe(false);
        expect(idValido('-3')).toBe(false);
        expect(idValido('1.5')).toBe(false);
        expect(idValido('007')).toBe(false);
        expect(idValido('abc')).toBe(false);
        expect(idValido('')).toBe(false);
    });
});

describe('fechaValida', () => {
    test('una fecha vacía o ausente es válida (el campo es opcional)', () => {
        expect(fechaValida('')).toBe(true);
        expect(fechaValida(undefined)).toBe(true);
    });

    test('acepta fechas reales con formato AAAA-MM-DD', () => {
        expect(fechaValida('2026-12-05')).toBe(true);
        expect(fechaValida('2024-02-29')).toBe(true);
    });

    test('rechaza fechas que no existen en el calendario', () => {
        expect(fechaValida('2026-02-30')).toBe(false);
        expect(fechaValida('2025-02-29')).toBe(false);
        expect(fechaValida('2026-13-01')).toBe(false);
    });

    test('rechaza otros formatos de fecha', () => {
        expect(fechaValida('05/12/2026')).toBe(false);
        expect(fechaValida('2026-1-5')).toBe(false);
    });
});
