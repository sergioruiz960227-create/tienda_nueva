// Pruebas unitarias de los abonos a créditos (src/services/creditosServicio.js)
// La base de datos se simula: cada llamada a conexion.query devuelve, en orden, la respuesta que se prepara
// en la prueba. Así se verifica la regla del negocio sin necesitar MySQL.
jest.mock('../src/utils/transaccion', () => ({ conTransaccion: jest.fn() }));

const { conTransaccion } = require('../src/utils/transaccion');
const { registrarAbono } = require('../src/services/creditosServicio');
const { ErrorNegocio } = require('../src/utils/respuestas');

const ID_CUENTA = 5;
const ID_USUARIO = 2;

let conexion;

// Respuesta de la consulta que bloquea y lee la cuenta por cobrar
function cuentaConSaldo(saldo) {
    return [
        [
            {
                id_cuenta: ID_CUENTA,
                id_venta: null,
                fecha_credito: '2026-12-01',
                fecha_limite: '2026-12-31',
                saldo_pendiente: saldo,
            },
        ],
    ];
}

beforeEach(() => {
    conexion = { query: jest.fn() };
    // La transacción simulada ejecuta la operación con la conexión simulada
    conTransaccion.mockImplementation((operacion) => operacion(conexion));
});

describe('registrarAbono', () => {
    test('un abono parcial baja el saldo y el crédito sigue pendiente', async () => {
        conexion.query
            .mockResolvedValueOnce(cuentaConSaldo(100000))
            .mockResolvedValueOnce([{ insertId: 7 }])
            .mockResolvedValueOnce([{}]);

        const resultado = await registrarAbono(ID_CUENTA, { valor: 40000, metodoPago: 'Efectivo' }, ID_USUARIO);

        expect(resultado).toEqual({ id_abono: 7, saldo_pendiente: 60000, pagado: false });
        const [sqlActualizar, parametros] = conexion.query.mock.calls[2];
        expect(sqlActualizar).toContain('SET saldo_pendiente = ?');
        expect(parametros).toEqual([60000, ID_CUENTA]);
    });

    test('un abono por el saldo completo deja el crédito Pagado', async () => {
        conexion.query
            .mockResolvedValueOnce(cuentaConSaldo(50000))
            .mockResolvedValueOnce([{ insertId: 8 }])
            .mockResolvedValueOnce([{}]);

        const resultado = await registrarAbono(ID_CUENTA, { valor: 50000, metodoPago: 'Transferencia' }, ID_USUARIO);

        expect(resultado).toEqual({ id_abono: 8, saldo_pendiente: 0, pagado: true });
        expect(conexion.query.mock.calls[2][0]).toContain("estado = 'Pagado'");
    });

    test('corrige los errores de decimales al calcular el saldo', async () => {
        conexion.query
            .mockResolvedValueOnce(cuentaConSaldo(0.3))
            .mockResolvedValueOnce([{ insertId: 9 }])
            .mockResolvedValueOnce([{}]);

        const resultado = await registrarAbono(ID_CUENTA, { valor: 0.1, metodoPago: 'Efectivo' }, ID_USUARIO);

        // 0.3 - 0.1 da 0.19999999999999998 sin redondear
        expect(resultado.saldo_pendiente).toBe(0.2);
    });

    test('responde 409 si el abono supera el saldo y no guarda nada', async () => {
        conexion.query.mockResolvedValueOnce(cuentaConSaldo(30000));

        const promesa = registrarAbono(ID_CUENTA, { valor: 30001, metodoPago: 'Efectivo' }, ID_USUARIO);

        await expect(promesa).rejects.toBeInstanceOf(ErrorNegocio);
        await expect(promesa).rejects.toMatchObject({
            estado: 409,
            message: 'El abono ($30001) supera el saldo pendiente del crédito ($30000)',
        });
        // Solo se hizo la consulta de la cuenta: no hubo INSERT ni UPDATE
        expect(conexion.query).toHaveBeenCalledTimes(1);
    });

    test('responde 409 si el crédito ya está pagado', async () => {
        conexion.query.mockResolvedValueOnce(cuentaConSaldo(0));

        const promesa = registrarAbono(ID_CUENTA, { valor: 1000, metodoPago: 'Efectivo' }, ID_USUARIO);

        await expect(promesa).rejects.toMatchObject({ estado: 409, message: 'El crédito ya está pagado' });
        expect(conexion.query).toHaveBeenCalledTimes(1);
    });

    test('responde 404 si el crédito no existe', async () => {
        conexion.query.mockResolvedValueOnce([[]]);

        const promesa = registrarAbono(999, { valor: 1000, metodoPago: 'Efectivo' }, ID_USUARIO);

        await expect(promesa).rejects.toMatchObject({ estado: 404, message: 'Crédito no encontrado' });
    });
});
