// Middlewares de autenticación y autorización basados en JWT.
// El token solo prueba quién inició sesión; el estado y el rol se consultan en la base de datos en cada
// petición, para que desactivar, eliminar o cambiar de rol a un usuario tenga efecto inmediato.
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');

// Lee el token del encabezado "Authorization: Bearer <token>" y devuelve sus datos, o null si no es válido
function leerToken(req) {
    const encabezado = req.headers.authorization || '';
    const [tipo, token] = encabezado.split(' ');
    if (tipo !== 'Bearer' || !token) {
        return null;
    }
    try {
        return jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return null;
    }
}

// Busca al dueño del token en la base de datos. Devuelve sus datos actuales (el rol sale de aquí, no del token)
// o null si el usuario ya no existe o no está Activo
async function buscarUsuarioActivo(datosToken) {
    const sql = "SELECT id_usuario, usuario, rol FROM usuarios WHERE id_usuario = ? AND estado = 'Activo'";
    const [filas] = await pool.query(sql, [datosToken.id]);
    if (filas.length === 0) {
        return null;
    }
    return { id: filas[0].id_usuario, usuario: filas[0].usuario, rol: filas[0].rol };
}

// Exige un token válido de un usuario Activo: deja sus datos actuales en req.usuario.
// Responde 401 (y no 403) cuando el usuario ya no puede entrar, para que la pantalla cierre la sesión
async function verificarToken(req, res, next) {
    const datos = leerToken(req);
    if (!datos) {
        return res.status(401).json({ ok: false, mensaje: 'Token inválido o ausente' });
    }
    try {
        const usuario = await buscarUsuarioActivo(datos);
        if (!usuario) {
            const mensaje = 'Sesión no válida: el usuario está inactivo o ya no existe';
            return res.status(401).json({ ok: false, mensaje });
        }
        req.usuario = usuario;
        return next();
    } catch (error) {
        console.error('Error al verificar la sesión:', error.message);
        return res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
    }
}

// Si llega un token válido de un usuario Activo guarda sus datos; si no, continúa sin ellos
async function tokenOpcional(req, res, next) {
    const datos = leerToken(req);
    if (!datos) {
        req.usuario = null;
        return next();
    }
    try {
        req.usuario = await buscarUsuarioActivo(datos);
        return next();
    } catch (error) {
        console.error('Error al verificar la sesión:', error.message);
        return res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
    }
}

// Permite el paso solo al rol Administrador (se usa después de verificarToken)
function soloAdmin(req, res, next) {
    if (!req.usuario || req.usuario.rol !== 'Administrador') {
        return res.status(403).json({ ok: false, mensaje: 'Acceso permitido solo al Administrador' });
    }
    return next();
}

module.exports = { verificarToken, tokenOpcional, soloAdmin };
