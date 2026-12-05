// Pruebas unitarias del middleware de seguridad (src/middlewares/auth.js): token JWT, usuario activo y roles (RNF03)
// La base de datos se simula: cada prueba prepara lo que devolvería la consulta del usuario.
jest.mock('../src/config/db', () => ({ pool: { query: jest.fn() } }));

const jwt = require('jsonwebtoken');
const { pool } = require('../src/config/db');
const { verificarToken, tokenOpcional, soloAdmin } = require('../src/middlewares/auth');

const SECRETO = 'secreto_solo_para_pruebas';

// Fila que devolvería la base de datos para un usuario Activo
function usuarioEnBd(rol = 'Administrador') {
    return [[{ id_usuario: 1, usuario: 'admin', rol }]];
}

// Crea una petición simulada con el encabezado Authorization indicado
function peticion(autorizacion) {
    return { headers: autorizacion ? { authorization: autorizacion } : {} };
}

// Crea una respuesta simulada que recuerda el código y el cuerpo que se envían
function respuesta() {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
}

// Firma un token de prueba con los datos del usuario
function crearToken(datos, opciones = {}) {
    return jwt.sign(datos, SECRETO, opciones);
}

beforeAll(() => {
    process.env.JWT_SECRET = SECRETO;
});

beforeEach(() => {
    pool.query.mockReset();
});

describe('verificarToken', () => {
    test('con token válido y usuario Activo deja pasar y guarda sus datos', async () => {
        pool.query.mockResolvedValueOnce(usuarioEnBd('Administrador'));
        const token = crearToken({ id: 1, usuario: 'admin', rol: 'Administrador' });
        const req = peticion(`Bearer ${token}`);
        const res = respuesta();
        const siguiente = jest.fn();

        await verificarToken(req, res, siguiente);

        expect(siguiente).toHaveBeenCalledTimes(1);
        expect(req.usuario).toEqual({ id: 1, usuario: 'admin', rol: 'Administrador' });
        expect(res.status).not.toHaveBeenCalled();
    });

    test('consulta en la base solo a usuarios con estado Activo, usando el id del token', async () => {
        pool.query.mockResolvedValueOnce(usuarioEnBd());
        const token = crearToken({ id: 7, usuario: 'admin', rol: 'Administrador' });

        await verificarToken(peticion(`Bearer ${token}`), respuesta(), jest.fn());

        const [sql, parametros] = pool.query.mock.calls[0];
        expect(sql).toContain("estado = 'Activo'");
        expect(parametros).toEqual([7]);
    });

    test('el rol sale de la base de datos y no del token (cambio de rol con efecto inmediato)', async () => {
        // El token dice Administrador, pero en la base el usuario ya es Vendedor
        pool.query.mockResolvedValueOnce(usuarioEnBd('Vendedor'));
        const token = crearToken({ id: 1, usuario: 'admin', rol: 'Administrador' });
        const req = peticion(`Bearer ${token}`);

        await verificarToken(req, respuesta(), jest.fn());

        expect(req.usuario.rol).toBe('Vendedor');
    });

    test('responde 401 si el usuario está inactivo o ya no existe, aunque el token sea válido', async () => {
        pool.query.mockResolvedValueOnce([[]]);
        const token = crearToken({ id: 3, usuario: 'vendedor1', rol: 'Vendedor' });
        const res = respuesta();
        const siguiente = jest.fn();

        await verificarToken(peticion(`Bearer ${token}`), res, siguiente);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({
            ok: false,
            mensaje: 'Sesión no válida: el usuario está inactivo o ya no existe',
        });
        expect(siguiente).not.toHaveBeenCalled();
    });

    test('responde 500 si falla la consulta a la base de datos', async () => {
        const consola = jest.spyOn(console, 'error').mockImplementation(() => {});
        pool.query.mockRejectedValueOnce(new Error('conexión perdida'));
        const token = crearToken({ id: 1, usuario: 'admin', rol: 'Administrador' });
        const res = respuesta();
        const siguiente = jest.fn();

        await verificarToken(peticion(`Bearer ${token}`), res, siguiente);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(siguiente).not.toHaveBeenCalled();
        consola.mockRestore();
    });

    test.each([
        ['no trae el encabezado Authorization', undefined],
        ['usa un esquema distinto de Bearer', 'Basic abc123'],
        ['trae Bearer sin token', 'Bearer'],
        ['trae un token mal formado', 'Bearer esto.no.es.un.token'],
    ])('responde 401 sin consultar la base si la petición %s', async (_descripcion, autorizacion) => {
        const res = respuesta();
        const siguiente = jest.fn();

        await verificarToken(peticion(autorizacion), res, siguiente);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(siguiente).not.toHaveBeenCalled();
        expect(pool.query).not.toHaveBeenCalled();
    });

    test('responde 401 si el token fue firmado con otro secreto', async () => {
        const falso = jwt.sign({ id: 1, rol: 'Administrador' }, 'otro_secreto');
        const res = respuesta();
        const siguiente = jest.fn();

        await verificarToken(peticion(`Bearer ${falso}`), res, siguiente);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(siguiente).not.toHaveBeenCalled();
        expect(pool.query).not.toHaveBeenCalled();
    });

    test('responde 401 si el token ya venció', async () => {
        const vencido = crearToken({ id: 1, rol: 'Vendedor' }, { expiresIn: -10 });
        const res = respuesta();
        const siguiente = jest.fn();

        await verificarToken(peticion(`Bearer ${vencido}`), res, siguiente);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(siguiente).not.toHaveBeenCalled();
        expect(pool.query).not.toHaveBeenCalled();
    });
});

describe('tokenOpcional', () => {
    test('con token válido y usuario Activo guarda el usuario y continúa', async () => {
        pool.query.mockResolvedValueOnce(usuarioEnBd('Vendedor'));
        const token = crearToken({ id: 2, usuario: 'vendedor1', rol: 'Vendedor' });
        const req = peticion(`Bearer ${token}`);
        const siguiente = jest.fn();

        await tokenOpcional(req, respuesta(), siguiente);

        expect(req.usuario).toEqual({ id: 1, usuario: 'admin', rol: 'Vendedor' });
        expect(siguiente).toHaveBeenCalledTimes(1);
    });

    test('sin token continúa igual, sin usuario y sin consultar la base', async () => {
        const req = peticion(undefined);
        const siguiente = jest.fn();

        await tokenOpcional(req, respuesta(), siguiente);

        expect(req.usuario).toBeNull();
        expect(siguiente).toHaveBeenCalledTimes(1);
        expect(pool.query).not.toHaveBeenCalled();
    });

    test('con token de un usuario inactivo continúa, pero sin usuario', async () => {
        pool.query.mockResolvedValueOnce([[]]);
        const token = crearToken({ id: 3, usuario: 'vendedor1', rol: 'Vendedor' });
        const req = peticion(`Bearer ${token}`);
        const res = respuesta();
        const siguiente = jest.fn();

        await tokenOpcional(req, res, siguiente);

        expect(req.usuario).toBeNull();
        expect(siguiente).toHaveBeenCalledTimes(1);
        expect(res.status).not.toHaveBeenCalled();
    });

    test('responde 500 si falla la consulta a la base de datos', async () => {
        const consola = jest.spyOn(console, 'error').mockImplementation(() => {});
        pool.query.mockRejectedValueOnce(new Error('conexión perdida'));
        const token = crearToken({ id: 1, usuario: 'admin', rol: 'Administrador' });
        const res = respuesta();
        const siguiente = jest.fn();

        await tokenOpcional(peticion(`Bearer ${token}`), res, siguiente);

        expect(res.status).toHaveBeenCalledWith(500);
        expect(siguiente).not.toHaveBeenCalled();
        consola.mockRestore();
    });
});

describe('soloAdmin', () => {
    test('deja pasar al Administrador', () => {
        const siguiente = jest.fn();

        soloAdmin({ usuario: { rol: 'Administrador' } }, respuesta(), siguiente);

        expect(siguiente).toHaveBeenCalledTimes(1);
    });

    test('responde 403 al Vendedor', () => {
        const res = respuesta();
        const siguiente = jest.fn();

        soloAdmin({ usuario: { rol: 'Vendedor' } }, res, siguiente);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(siguiente).not.toHaveBeenCalled();
    });

    test('responde 403 si no hay usuario en la petición', () => {
        const res = respuesta();
        const siguiente = jest.fn();

        soloAdmin({}, res, siguiente);

        expect(res.status).toHaveBeenCalledWith(403);
        expect(siguiente).not.toHaveBeenCalled();
    });
});
