// Controlador de autenticación: registro e inicio de sesión de usuarios
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { conTransaccion } = require('../utils/transaccion');
const { registrarActividad, registrarActividadSinFallar } = require('../services/actividadServicio');
const { textoValido, opcional, correoValido, fechaValida } = require('../utils/validaciones');
const { RONDAS_CIFRADO, LONGITUD_MINIMA_CONTRASENA } = require('../utils/constantes');

const CAMPOS_OBLIGATORIOS = ['nombres', 'apellidos', 'cedula', 'correo', 'usuario', 'contrasena'];

// Devuelve los campos obligatorios que faltan en el cuerpo de la petición
function camposFaltantes(cuerpo) {
    return CAMPOS_OBLIGATORIOS.filter((campo) => !textoValido(cuerpo[campo]));
}

// Un Administrador autenticado puede elegir el rol; el registro público siempre crea Vendedores
function definirRol(req) {
    const pedido = req.body.rol;
    const esAdmin = req.usuario && req.usuario.rol === 'Administrador';
    return esAdmin && ['Administrador', 'Vendedor'].includes(pedido) ? pedido : 'Vendedor';
}

// Guarda el usuario en la base de datos con la contraseña ya cifrada
async function insertarUsuario(conexion, cuerpo, rol, hash) {
    const sql =
        'INSERT INTO usuarios (nombres, apellidos, cedula, fecha_nacimiento, correo, telefono, ' +
        'usuario, contrasena, rol) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';
    const datos = [
        cuerpo.nombres.trim(),
        cuerpo.apellidos.trim(),
        cuerpo.cedula.trim(),
        opcional(cuerpo.fecha_nacimiento),
        cuerpo.correo.trim(),
        opcional(cuerpo.telefono),
        cuerpo.usuario.trim(),
        hash,
        rol,
    ];
    const [resultado] = await conexion.query(sql, datos);
    return resultado.insertId;
}

// POST /api/register: registra un usuario nuevo
async function registrar(req, res) {
    const cuerpo = req.body || {};
    const faltan = camposFaltantes(cuerpo);
    if (faltan.length > 0) {
        return res.status(400).json({ ok: false, mensaje: `Campos obligatorios: ${faltan.join(', ')}` });
    }
    if (cuerpo.contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
        return res.status(400).json({ ok: false, mensaje: 'La contraseña debe tener al menos 6 caracteres' });
    }
    if (!correoValido(cuerpo.correo)) {
        return res.status(400).json({ ok: false, mensaje: 'El correo no es válido' });
    }
    if (!fechaValida(cuerpo.fecha_nacimiento)) {
        return res.status(400).json({ ok: false, mensaje: 'La fecha de nacimiento no es válida (use AAAA-MM-DD)' });
    }
    try {
        const hash = await bcrypt.hash(cuerpo.contrasena, RONDAS_CIFRADO);
        const rol = definirRol(req);
        const id = await conTransaccion(async (conexion) => {
            const nuevo = await insertarUsuario(conexion, cuerpo, rol, hash);
            // En el registro público no hay sesión: la acción queda a nombre del propio usuario nuevo
            await registrarActividad(conexion, {
                idUsuario: req.usuario ? req.usuario.id : nuevo,
                modulo: 'Usuarios',
                accion: 'Crear',
                entidad: 'usuario',
                idEntidad: nuevo,
                detalle: { usuario: cuerpo.usuario.trim(), rol },
            });
            return nuevo;
        });
        return res.status(201).json({ ok: true, mensaje: 'Usuario registrado correctamente', id });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ ok: false, mensaje: 'El usuario, la cédula o el correo ya existen' });
        }
        console.error('Error en el registro:', error.message);
        return res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
    }
}

// Crea el token firmado que identifica al usuario en las siguientes peticiones
function crearToken(fila) {
    const datos = { id: fila.id_usuario, usuario: fila.usuario, rol: fila.rol };
    return jwt.sign(datos, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '8h' });
}

// Anota el acceso: el anterior pasa a acceso_anterior y el de ahora queda en ultimo_acceso.
// Si falla (por ejemplo, si aún no se ejecutó 03_configuracion.sql) solo se avisa en el servidor:
// el inicio de sesión nunca debe fallar por esto.
async function registrarAcceso(idUsuario) {
    try {
        const sql = 'UPDATE usuarios SET acceso_anterior = ultimo_acceso, ultimo_acceso = NOW() WHERE id_usuario = ?';
        await pool.query(sql, [idUsuario]);
    } catch (error) {
        console.error('No se pudo registrar el acceso:', error.message);
    }
}

// POST /api/login: valida usuario y contraseña y entrega el token
async function iniciarSesion(req, res) {
    const { usuario, contrasena } = req.body || {};
    if (!textoValido(usuario) || !textoValido(contrasena)) {
        return res.status(400).json({ ok: false, mensaje: 'Usuario y contraseña son obligatorios' });
    }
    try {
        const sql =
            'SELECT id_usuario, nombres, apellidos, usuario, contrasena, rol, estado FROM usuarios ' +
            'WHERE usuario = ?';
        const [filas] = await pool.query(sql, [usuario.trim()]);
        const fila = filas[0];
        // Mismo mensaje si falla el usuario o la contraseña, para no dar pistas
        if (!fila || !(await bcrypt.compare(contrasena, fila.contrasena))) {
            return res.status(401).json({ ok: false, mensaje: 'Error en la autenticación' });
        }
        if (fila.estado !== 'Activo') {
            return res.status(403).json({ ok: false, mensaje: 'Usuario inactivo' });
        }
        await registrarAcceso(fila.id_usuario);
        await registrarActividadSinFallar({
            idUsuario: fila.id_usuario,
            modulo: 'Sesión',
            accion: 'Iniciar sesión',
            entidad: 'usuario',
            idEntidad: fila.id_usuario,
        });
        const perfil = {
            id: fila.id_usuario,
            nombres: fila.nombres,
            apellidos: fila.apellidos,
            usuario: fila.usuario,
            rol: fila.rol,
        };
        return res
            .status(200)
            .json({ ok: true, mensaje: 'Autenticación satisfactoria', token: crearToken(fila), usuario: perfil });
    } catch (error) {
        console.error('Error en el inicio de sesión:', error.message);
        return res.status(500).json({ ok: false, mensaje: 'Error interno del servidor' });
    }
}

module.exports = { registrar, iniciarSesion };
