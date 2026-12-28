// Pruebas de categorías y marcas. La base de datos se simula: la unicidad sin tildes la garantiza la tabla.
jest.mock('../src/config/db', () => ({ pool: { query: jest.fn() } }));
jest.mock('../src/utils/transaccion', () => ({ conTransaccion: jest.fn() }));

const { pool } = require('../src/config/db');
const { conTransaccion } = require('../src/utils/transaccion');
const { limpiarNombre, resolver } = require('../src/services/catalogoServicio');
const { crearControlador } = require('../src/controllers/catalogoController');

const categorias = crearControlador('categoria');

function respuesta() {
    const res = { status: jest.fn(), json: jest.fn() };
    res.status.mockReturnValue(res);
    return res;
}

const errorBase = (code) => Object.assign(new Error(code), { code });

beforeEach(() => pool.query.mockReset());

test('limpiarNombre quita los espacios sobrantes', () => {
    expect(limpiarNombre('  Aseo   del hogar ')).toBe('Aseo del hogar');
    expect(limpiarNombre(undefined)).toBe('');
});

test('resolver devuelve el nombre que ya estaba guardado', async () => {
    const conexion = { query: jest.fn().mockResolvedValue([[{ id: 2, nombre: 'Lácteos' }]]) };
    await expect(resolver(conexion, 'categoria', ' lacteos ')).resolves.toEqual({
        id: 2,
        nombre: 'Lácteos',
        nueva: false,
    });
    expect(conexion.query.mock.calls[0]).toEqual(['INSERT IGNORE INTO categorias (nombre) VALUES (?)', ['lacteos']]);
});

test('un producto sin marca no crea ninguna', async () => {
    const conexion = { query: jest.fn() };
    await expect(resolver(conexion, 'marca', null)).resolves.toEqual({ id: null, nombre: null });
    expect(conexion.query).not.toHaveBeenCalled();
});

test.each(['', '   ', 'x'.repeat(51)])('rechaza el nombre no válido «%s»', async (nombre) => {
    const res = respuesta();
    await categorias.crear({ body: { nombre } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(pool.query).not.toHaveBeenCalled();
});

test('crear una categoría repetida responde 409', async () => {
    conTransaccion.mockRejectedValueOnce(errorBase('ER_DUP_ENTRY'));
    const res = respuesta();
    await categorias.crear({ body: { nombre: 'Aseo' } }, res);
    expect(res.status).toHaveBeenCalledWith(409);
});

test('renombrar cambia también los productos que la usan', async () => {
    const conexion = { query: jest.fn().mockResolvedValue([[{ nombre: 'Aseo' }]]) };
    conTransaccion.mockImplementation((tarea) => tarea(conexion));
    const req = { params: { id: '3' }, body: { nombre: 'Aseo hogar' }, usuario: { id: 1 } };
    await categorias.renombrar(req, respuesta());
    expect(conexion.query).toHaveBeenCalledWith('UPDATE productos SET categoria = ? WHERE id_categoria = ?', [
        'Aseo hogar',
        '3',
    ]);
});

test('no se puede eliminar una categoría con productos', async () => {
    conTransaccion.mockRejectedValueOnce(errorBase('ER_ROW_IS_REFERENCED_2'));
    const res = respuesta();
    await categorias.eliminar({ params: { id: '1' } }, res);
    expect(res.status).toHaveBeenCalledWith(409);
});
