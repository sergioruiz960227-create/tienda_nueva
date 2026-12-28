// Pruebas del historial de actividad (src/services/actividadServicio.js). La base de datos se simula.
jest.mock('../src/config/db', () => ({ pool: { query: jest.fn() } }));

const { pool } = require('../src/config/db');
const { registrarActividad, registrarActividadSinFallar, cambios } = require('../src/services/actividadServicio');

const accion = { idUsuario: 2, modulo: 'Ventas', accion: 'Anular', entidad: 'venta' };

test('registrarActividad guarda el detalle como texto JSON y el id como número', async () => {
    const conexion = { query: jest.fn() };
    await registrarActividad(conexion, { ...accion, idEntidad: '7', detalle: { total: 1190 } });
    expect(conexion.query.mock.calls[0][1]).toEqual([2, 'Ventas', 'Anular', 'venta', 7, '{"total":1190}']);
});

test('sin registro afectado ni detalle, esas columnas quedan vacías', async () => {
    const conexion = { query: jest.fn() };
    await registrarActividad(conexion, accion);
    expect(conexion.query.mock.calls[0][1].slice(4)).toEqual([null, null]);
});

test('registrarActividadSinFallar no interrumpe la acción si la base falla', async () => {
    const aviso = jest.spyOn(console, 'error').mockImplementation(() => {});
    pool.query.mockRejectedValue(new Error('sin conexión'));
    await expect(registrarActividadSinFallar(accion)).resolves.toBeUndefined();
    expect(aviso).toHaveBeenCalled();
    aviso.mockRestore();
});

test('cambios devuelve solo lo que cambió y oculta los valores privados', () => {
    const antes = { precio_venta: 1000, nombre: 'Sal', telefono: '3000000000' };
    const despues = { precio_venta: 1200, nombre: 'Sal', telefono: '3111111111' };
    expect(cambios(antes, despues, ['telefono'])).toEqual({
        precio_venta: { antes: 1000, despues: 1200 },
        telefono: 'cambiado',
    });
});
