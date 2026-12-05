// Pruebas unitarias de las reglas de una venta (src/services/ventasServicio.js): precios, stock e IVA (RF01, RF08)
// Se prueban solo los cálculos y validaciones; no se necesita base de datos.
// Se simula la transacción para que Jest no intente abrir una conexión a MySQL.
jest.mock('../src/utils/transaccion', () => ({ conTransaccion: jest.fn() }));

const { redondear, armarLineas, calcularTotales } = require('../src/services/ventasServicio');
const { ErrorNegocio } = require('../src/utils/respuestas');

// Ejecuta una función que debe fallar y devuelve el error para revisarlo
function capturarError(funcion) {
    try {
        funcion();
    } catch (error) {
        return error;
    }
    throw new Error('Se esperaba un error y la función terminó sin fallar');
}

// Productos simulados, indexados por id, como los devuelve la base de datos
function crearProductos() {
    return new Map([
        [1, { id_producto: 1, nombre: 'Arroz 500 g', precio_venta: 2500, stock_actual: 10, estado: 'Disponible' }],
        [2, { id_producto: 2, nombre: 'Aceite 1 L', precio_venta: 12000, stock_actual: 3, estado: 'Disponible' }],
        [3, { id_producto: 3, nombre: 'Sal 1 kg', precio_venta: 1800, stock_actual: 0, estado: 'Agotado' }],
    ]);
}

describe('redondear', () => {
    test('deja dos decimales', () => {
        expect(redondear(1.234)).toBe(1.23);
        expect(redondear(1.236)).toBe(1.24);
    });

    test('corrige los errores de decimales de JavaScript', () => {
        // 0.1 + 0.2 da 0.30000000000000004 sin redondear
        expect(redondear(0.1 + 0.2)).toBe(0.3);
    });
});

describe('calcularTotales', () => {
    test('suma las líneas y agrega el IVA del 19 %', () => {
        const totales = calcularTotales([{ subtotal: 10000 }, { subtotal: 5000 }]);

        expect(totales).toEqual({ subtotal: 15000, iva: 2850, total: 17850 });
    });

    test('calcula bien una venta de una sola línea', () => {
        expect(calcularTotales([{ subtotal: 1000 }])).toEqual({ subtotal: 1000, iva: 190, total: 1190 });
    });

    test('redondea el IVA a dos decimales', () => {
        // 333.33 * 0.19 = 63.3327 y debe quedar 63.33
        expect(calcularTotales([{ subtotal: 333.33 }])).toEqual({ subtotal: 333.33, iva: 63.33, total: 396.66 });
    });

    test('una venta sin líneas da todo en cero', () => {
        expect(calcularTotales([])).toEqual({ subtotal: 0, iva: 0, total: 0 });
    });
});

describe('armarLineas', () => {
    test('usa el precio de la base de datos y calcula el subtotal de cada línea', () => {
        const items = [
            { id_producto: 1, cantidad: 4 },
            { id_producto: 2, cantidad: 2 },
        ];

        const lineas = armarLineas(items, crearProductos());

        expect(lineas).toHaveLength(2);
        expect(lineas[0]).toMatchObject({ cantidad: 4, precio: 2500, subtotal: 10000 });
        expect(lineas[1]).toMatchObject({ cantidad: 2, precio: 12000, subtotal: 24000 });
    });

    test('permite vender justo todas las unidades que hay (caso límite)', () => {
        const lineas = armarLineas([{ id_producto: 2, cantidad: 3 }], crearProductos());

        expect(lineas[0].subtotal).toBe(36000);
    });

    test('responde 404 si el producto no existe', () => {
        const error = capturarError(() => armarLineas([{ id_producto: 99, cantidad: 1 }], crearProductos()));

        expect(error).toBeInstanceOf(ErrorNegocio);
        expect(error.estado).toBe(404);
        expect(error.message).toBe('El producto 99 no existe');
    });

    test('responde 409 si el producto no está disponible', () => {
        const error = capturarError(() => armarLineas([{ id_producto: 3, cantidad: 1 }], crearProductos()));

        expect(error.estado).toBe(409);
        expect(error.message).toBe('El producto Sal 1 kg no está disponible');
    });

    test('responde 409 si se piden más unidades que el stock', () => {
        const error = capturarError(() => armarLineas([{ id_producto: 2, cantidad: 4 }], crearProductos()));

        expect(error.estado).toBe(409);
        expect(error.message).toBe('Stock insuficiente de Aceite 1 L: hay 3 y se piden 4');
    });
});
