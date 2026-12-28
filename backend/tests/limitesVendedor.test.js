// Pruebas de los límites del Vendedor en los controladores: lo que realmente se guarda en la base de datos.
// La base de datos se simula: se revisan los valores que cada controlador envía en sus consultas.
jest.mock('../src/config/db', () => ({ pool: { query: jest.fn() } }));
jest.mock('../src/utils/transaccion', () => ({ conTransaccion: jest.fn() }));

// Las categorías y marcas tienen sus propias pruebas: aquí se devuelven tal cual llegan
jest.mock('../src/services/catalogoServicio', () => ({
    resolver: jest.fn(async (conexion, tipo, nombre) => ({ id: 1, nombre })),
}));

const { pool } = require('../src/config/db');
const { conTransaccion } = require('../src/utils/transaccion');
const productos = require('../src/controllers/productosController');
const clientes = require('../src/controllers/clientesController');

const vendedor = { id: 2, rol: 'Vendedor' };
const administrador = { id: 1, rol: 'Administrador' };

function respuesta() {
    const res = { status: jest.fn(), json: jest.fn() };
    res.status.mockReturnValue(res);
    return res;
}

// Busca la consulta que contiene un texto y devuelve sus valores
function valoresDe(consultas, texto) {
    const llamada = consultas.mock.calls.find(([sql]) => sql.includes(texto));
    return llamada ? llamada[1] : null;
}

describe('editar un producto (PUT /api/productos/:id)', () => {
    let conexion;
    const pedido = (stock) => ({
        nombre: 'Aceite 1 L',
        categoria: 'Abarrotes',
        precio_venta: 1500,
        precio_compra: 1000,
        stock_actual: stock,
        stock_minimo: 2,
        estado: 'Disponible',
    });

    // Prepara lo que la base de datos tiene guardado del producto
    const guardado = (fila) => {
        conexion.query.mockReset();
        conexion.query.mockResolvedValueOnce([[fila]]).mockResolvedValue([[]]);
    };

    beforeEach(() => {
        conexion = { query: jest.fn() };
        // La primera consulta lee lo guardado (10 unidades, mínimo 5 y Disponible); las demás no devuelven nada
        guardado({ stock_actual: 10, stock_minimo: 5, estado: 'Disponible' });
        conTransaccion.mockImplementation((tarea) => tarea(conexion));
    });

    test('un Vendedor que intenta bajar el stock a 0 lo deja como estaba y no se anota ajuste', async () => {
        const res = respuesta();
        await productos.actualizar({ params: { id: '1' }, body: pedido(0), usuario: vendedor }, res);

        const valores = valoresDe(conexion.query, 'UPDATE productos');
        expect(valores[6]).toBe(10);
        expect(valoresDe(conexion.query, 'INSERT INTO movimientos_inventario')).toBeNull();
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
    });

    test('un Vendedor que intenta bajar el stock mínimo a 0 lo deja como estaba', async () => {
        const res = respuesta();
        const cuerpo = { ...pedido(10), stock_minimo: 0 };
        await productos.actualizar({ params: { id: '1' }, body: cuerpo, usuario: vendedor }, res);

        expect(valoresDe(conexion.query, 'UPDATE productos')[7]).toBe(5);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ ok: true }));
    });

    test('un Administrador sí puede cambiar el stock mínimo', async () => {
        const cuerpo = { ...pedido(10), stock_minimo: 8 };
        await productos.actualizar({ params: { id: '1' }, body: cuerpo, usuario: administrador }, respuesta());

        expect(valoresDe(conexion.query, 'UPDATE productos')[7]).toBe(8);
    });

    test('un Vendedor que intenta marcar el producto como Agotado lo deja Disponible', async () => {
        const cuerpo = { ...pedido(10), estado: 'Agotado' };
        await productos.actualizar({ params: { id: '1' }, body: cuerpo, usuario: vendedor }, respuesta());

        expect(valoresDe(conexion.query, 'UPDATE productos')[8]).toBe('Disponible');
    });

    test('un Vendedor no puede volver a habilitar un producto que el Administrador dejó Agotado', async () => {
        guardado({ stock_actual: 10, stock_minimo: 5, estado: 'Agotado' });
        const cuerpo = { ...pedido(10), estado: 'Disponible' };
        await productos.actualizar({ params: { id: '1' }, body: cuerpo, usuario: vendedor }, respuesta());

        expect(valoresDe(conexion.query, 'UPDATE productos')[8]).toBe('Agotado');
    });

    test('un Administrador sí puede marcar el producto como Agotado', async () => {
        const cuerpo = { ...pedido(10), estado: 'Agotado' };
        await productos.actualizar({ params: { id: '1' }, body: cuerpo, usuario: administrador }, respuesta());

        expect(valoresDe(conexion.query, 'UPDATE productos')[8]).toBe('Agotado');
    });

    test('un Vendedor sí puede cambiar el precio del producto', async () => {
        await productos.actualizar({ params: { id: '1' }, body: pedido(0), usuario: vendedor }, respuesta());

        expect(valoresDe(conexion.query, 'UPDATE productos')[5]).toBe(1500);
    });

    test('un Administrador cambia el stock y queda anotada la salida por ajuste manual', async () => {
        await productos.actualizar({ params: { id: '1' }, body: pedido(7), usuario: administrador }, respuesta());

        expect(valoresDe(conexion.query, 'UPDATE productos')[6]).toBe(7);
        expect(valoresDe(conexion.query, 'INSERT INTO movimientos_inventario')).toEqual([
            '1',
            1,
            null,
            'Salida',
            'Ajuste manual',
            3,
        ]);
    });
});

describe('límite de crédito de los clientes', () => {
    const cliente = (limite) => ({ nombre: 'Ana Pérez', telefono: '3001234567', limite_credito: limite });

    beforeEach(() => {
        pool.query.mockReset();
        // Las consultas de la transacción se revisan en la misma simulación
        conTransaccion.mockImplementation((tarea) => tarea(pool));
    });

    test('un cliente registrado por un Vendedor queda con límite 0', async () => {
        pool.query.mockResolvedValue([{ insertId: 9 }]);
        await clientes.crear({ body: cliente(500000), usuario: vendedor }, respuesta());

        expect(valoresDe(pool.query, 'INSERT INTO clientes')[6]).toBe(0);
    });

    test('un cliente registrado por el Administrador conserva el límite que se indica', async () => {
        pool.query.mockResolvedValue([{ insertId: 9 }]);
        await clientes.crear({ body: cliente(500000), usuario: administrador }, respuesta());

        expect(valoresDe(pool.query, 'INSERT INTO clientes')[6]).toBe(500000);
    });

    describe('editar un cliente (PUT /api/clientes/:id)', () => {
        beforeEach(() => {
            // La primera consulta lee el cliente guardado (límite de 20.000); la segunda es el UPDATE
            pool.query
                .mockResolvedValueOnce([[{ id_cliente: 3, nombre: 'Ana Pérez', limite_credito: 20000 }]])
                .mockResolvedValue([{}]);
        });

        test('un Vendedor que intenta subir el límite deja el que estaba guardado', async () => {
            await clientes.actualizar({ params: { id: '3' }, body: cliente(999999), usuario: vendedor }, respuesta());

            expect(valoresDe(pool.query, 'UPDATE clientes')[6]).toBe(20000);
        });

        test('un Vendedor sí puede cambiar los demás datos del cliente', async () => {
            const cuerpo = { ...cliente(999999), telefono: '3109998877' };
            const req = { params: { id: '3' }, body: cuerpo, usuario: vendedor };
            await clientes.actualizar(req, respuesta());

            expect(valoresDe(pool.query, 'UPDATE clientes')[1]).toBe('3109998877');
        });

        test('el Administrador cambia el límite', async () => {
            const req = { params: { id: '3' }, body: cliente(999999), usuario: administrador };
            await clientes.actualizar(req, respuesta());

            expect(valoresDe(pool.query, 'UPDATE clientes')[6]).toBe(999999);
        });
    });
});

describe('surtir un producto', () => {
    async function surtir(anterior, usuario) {
        const conexion = { query: jest.fn().mockResolvedValue([[{ precio_compra: 1000, ...anterior }]]) };
        conTransaccion.mockImplementation((trabajo) => trabajo(conexion));
        const res = respuesta();
        await productos.surtir({ params: { id: '5' }, body: { cantidad: 4 }, usuario }, res);
        return { valores: valoresDe(conexion.query, 'UPDATE productos'), cuerpo: res.json.mock.calls[0][0] };
    }

    test.each([vendedor, administrador])('reactiva el que estaba en 0 ($rol)', async (usuario) => {
        const { valores, cuerpo } = await surtir({ stock_actual: 0, estado: 'Agotado' }, usuario);
        expect(valores).toEqual([4, 1000, 'Disponible', '5']);
        expect(cuerpo.mensaje).toBe('Surtido registrado correctamente');
    });

    test.each([vendedor, administrador])('conserva el bloqueo si tenía unidades ($rol)', async (usuario) => {
        const { valores, cuerpo } = await surtir({ stock_actual: 3, estado: 'Agotado' }, usuario);
        expect(valores).toEqual([7, 1000, 'Agotado', '5']);
        expect(cuerpo.mensaje).toContain('sigue marcado como Agotado');
    });

    test('un producto disponible sigue disponible', async () => {
        const { valores } = await surtir({ stock_actual: 3, estado: 'Disponible' }, vendedor);
        expect(valores).toEqual([7, 1000, 'Disponible', '5']);
    });
});
