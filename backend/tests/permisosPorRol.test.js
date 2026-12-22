// Pruebas de la regla de los campos que solo cambia el Administrador (src/utils/permisosPorRol.js)
const {
    stockPermitido,
    stockMinimoPermitido,
    estadoPermitido,
    limiteCreditoPermitido,
} = require('../src/utils/permisosPorRol');

describe('stockPermitido', () => {
    test('el Administrador cambia el stock: se usa el valor pedido', () => {
        expect(stockPermitido('Administrador', 7, 10)).toBe(7);
    });

    test('el Vendedor no cambia el stock: se conserva el guardado', () => {
        expect(stockPermitido('Vendedor', 0, 10)).toBe(10);
    });

    test('un rol desconocido o ausente se trata como Vendedor', () => {
        expect(stockPermitido(undefined, 0, 10)).toBe(10);
        expect(stockPermitido('administrador', 0, 10)).toBe(10);
    });
});

describe('stockMinimoPermitido', () => {
    test('el Administrador cambia el stock mínimo: se usa el valor pedido', () => {
        expect(stockMinimoPermitido('Administrador', 8, 5)).toBe(8);
    });

    test('el Vendedor no cambia el stock mínimo: se conserva el guardado', () => {
        expect(stockMinimoPermitido('Vendedor', 0, 5)).toBe(5);
    });

    test('un rol desconocido o ausente se trata como Vendedor', () => {
        expect(stockMinimoPermitido(undefined, 0, 5)).toBe(5);
    });
});

describe('estadoPermitido', () => {
    test('el Administrador cambia el estado: se usa el valor pedido', () => {
        expect(estadoPermitido('Administrador', 'Agotado', 'Disponible')).toBe('Agotado');
    });

    test('el Vendedor no cambia el estado: se conserva el guardado', () => {
        expect(estadoPermitido('Vendedor', 'Agotado', 'Disponible')).toBe('Disponible');
        expect(estadoPermitido('Vendedor', 'Disponible', 'Agotado')).toBe('Agotado');
    });

    test('un rol desconocido o ausente se trata como Vendedor', () => {
        expect(estadoPermitido(undefined, 'Agotado', 'Disponible')).toBe('Disponible');
    });
});

describe('limiteCreditoPermitido', () => {
    test('el Administrador define el límite: se usa el valor pedido', () => {
        expect(limiteCreditoPermitido('Administrador', 500000, 20000)).toBe(500000);
    });

    test('el Vendedor no cambia el límite: se conserva el guardado', () => {
        expect(limiteCreditoPermitido('Vendedor', 999999, 20000)).toBe(20000);
    });

    test('al registrar un cliente un Vendedor no fija límite: queda en 0', () => {
        expect(limiteCreditoPermitido('Vendedor', 500000, 0)).toBe(0);
    });

    test('un rol desconocido o ausente se trata como Vendedor', () => {
        expect(limiteCreditoPermitido(undefined, 500000, 0)).toBe(0);
    });
});
