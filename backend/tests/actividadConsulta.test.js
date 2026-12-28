// Pruebas de la consulta del historial (src/controllers/actividadController.js). La base de datos se simula.
jest.mock('../src/config/db', () => ({ pool: { query: jest.fn() } }));

const { pool } = require('../src/config/db');
const { listar } = require('../src/controllers/actividadController');

function respuesta() {
    const res = { status: jest.fn(), json: jest.fn() };
    res.status.mockReturnValue(res);
    return res;
}

beforeEach(() => pool.query.mockReset());

test.each([
    { usuario: 'abc' },
    { desde: '27/12/2026' },
    { desde: '2026-12-28', hasta: '2026-12-27' },
    { limite: '500' },
])('rechaza el filtro no válido %o sin consultar la base', async (query) => {
    const res = respuesta();
    await listar({ query }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(pool.query).not.toHaveBeenCalled();
});

test('filtra por usuario y fechas, pagina y entrega el detalle como objeto', async () => {
    pool.query
        .mockResolvedValueOnce([[{ total: 12 }]])
        .mockResolvedValueOnce([[{ id_actividad: 3, detalle: '{"total":1190}' }]]);
    const res = respuesta();
    await listar({ query: { usuario: '2', desde: '2026-12-01', hasta: '2026-12-27', pagina: '2' } }, res);

    expect(pool.query.mock.calls[1][1]).toEqual([2, '2026-12-01', '2026-12-27', 10, 10]);
    expect(res.json).toHaveBeenCalledWith({
        ok: true,
        total: 12,
        pagina: 2,
        paginas: 2,
        datos: [{ id_actividad: 3, detalle: { total: 1190 } }],
    });
});
