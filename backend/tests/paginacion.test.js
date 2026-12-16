// Pruebas de la función que reparte las listas de Clientes e Inventario en páginas (frontend/js/paginacion.js)
const { paginar } = require('../../frontend/js/paginacion');

const numeros = (cantidad) => Array.from({ length: cantidad }, (_, i) => i + 1);

describe('paginar', () => {
    test('con 2 elementos hay una sola página («Página 1 de 1»), no cinco', () => {
        const resultado = paginar(numeros(2), 1, 10);
        expect(resultado.totalPaginas).toBe(1);
        expect(resultado.pagina).toBe(1);
        expect(resultado.elementos).toEqual([1, 2]);
        expect(resultado.total).toBe(2);
    });

    test('una lista vacía tiene una página sin elementos', () => {
        const resultado = paginar([], 1, 10);
        expect(resultado.totalPaginas).toBe(1);
        expect(resultado.elementos).toEqual([]);
        expect(resultado.total).toBe(0);
    });

    test('25 elementos de a 10 son 3 páginas y la última trae 5', () => {
        expect(paginar(numeros(25), 1, 10).totalPaginas).toBe(3);
        expect(paginar(numeros(25), 2, 10).elementos).toEqual(numeros(20).slice(10));
        expect(paginar(numeros(25), 3, 10).elementos).toEqual([21, 22, 23, 24, 25]);
    });

    test('una cantidad exacta de páginas no deja una página vacía al final', () => {
        expect(paginar(numeros(20), 1, 10).totalPaginas).toBe(2);
        expect(paginar(numeros(10), 1, 10).totalPaginas).toBe(1);
        expect(paginar(numeros(11), 1, 10).totalPaginas).toBe(2);
    });

    test('si se pide una página que ya no existe se usa la última (por ejemplo, tras eliminar un registro)', () => {
        const resultado = paginar(numeros(10), 2, 10);
        expect(resultado.pagina).toBe(1);
        expect(resultado.elementos).toEqual(numeros(10));
    });

    test('una página menor que 1 se corrige a la primera', () => {
        const resultado = paginar(numeros(25), 0, 10);
        expect(resultado.pagina).toBe(1);
        expect(resultado.elementos).toEqual(numeros(10));
    });
});
