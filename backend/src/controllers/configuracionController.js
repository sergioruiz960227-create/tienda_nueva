// Controlador de Configuración: datos de la tienda, cuenta del usuario, cambio de contraseña y datos del sistema
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { conTransaccion } = require('../utils/transaccion');
const { registrarActividad, cambios } = require('../services/actividadServicio');
const { ErrorNegocio, errorServidor } = require('../utils/respuestas');
const { textoValido, opcional, correoValido } = require('../utils/validaciones');
const {
    RONDAS_CIFRADO,
    LONGITUD_MINIMA_CONTRASENA,
    LONGITUD_MAXIMA_CONTRASENA,
    VALORES_SISTEMA,
} = require('../utils/constantes');
const respaldos = require('../services/respaldosServicio');
const { version } = require('../../package.json');

// Reglas de cada dato de la tienda: largo máximo, si es obligatorio y cómo debe verse
const REGLAS_TIENDA = [
    { campo: 'nombre', etiqueta: 'El nombre', maximo: 100, obligatorio: true },
    {
        campo: 'nit',
        etiqueta: 'El NIT',
        maximo: 20,
        ayuda: 'solo puede tener números, puntos y guion',
        formato: (texto) => /^[0-9][0-9.-]*$/.test(texto),
    },
    {
        campo: 'telefono',
        etiqueta: 'El teléfono',
        maximo: 20,
        ayuda: 'solo puede tener números, espacios, + y paréntesis',
        formato: (texto) => /^[0-9+()\s-]+$/.test(texto),
    },
    { campo: 'direccion', etiqueta: 'La dirección', maximo: 200 },
    { campo: 'correo', etiqueta: 'El correo', maximo: 100, ayuda: 'no es válido', formato: correoValido },
];

// Si falta ejecutar 03_configuracion.sql, se explica qué hacer en lugar de mostrar un error técnico
function explicarErrorSql(error) {
    if (error.code === 'ER_NO_SUCH_TABLE' || error.code === 'ER_BAD_FIELD_ERROR') {
        return new ErrorNegocio(500, 'Falta ejecutar basededatos/03_configuracion.sql en phpMyAdmin');
    }
    return error;
}

// Datos de la tienda (la fila única de "configuracion") y quién la actualizó por última vez
async function leerTienda() {
    const sql =
        'SELECT c.nombre, c.nit, c.telefono, c.direccion, c.correo, c.fecha_actualizacion, ' +
        "CONCAT(u.nombres, ' ', u.apellidos) AS actualizado_por " +
        'FROM configuracion c LEFT JOIN usuarios u ON u.id_usuario = c.actualizado_por WHERE c.id = 1';
    const [filas] = await pool.query(sql);
    return (
        filas[0] || {
            nombre: '',
            nit: null,
            telefono: null,
            direccion: null,
            correo: null,
            fecha_actualizacion: null,
            actualizado_por: null,
        }
    );
}

// Datos de la cuenta del usuario con sesión; "ultimo_acceso" es el del inicio de sesión anterior
async function leerCuenta(idUsuario) {
    const sql =
        'SELECT nombres, apellidos, usuario, rol, correo, telefono, acceso_anterior AS ultimo_acceso ' +
        'FROM usuarios WHERE id_usuario = ?';
    const [filas] = await pool.query(sql, [idUsuario]);
    if (filas.length === 0) {
        throw new ErrorNegocio(404, 'Usuario no encontrado');
    }
    return filas[0];
}

// Comprueba que la base de datos responda (sin lanzar errores)
async function estadoBaseDatos() {
    try {
        await pool.query('SELECT 1');
        return 'Conectada';
    } catch (error) {
        return 'Sin conexión';
    }
}

// GET /api/configuracion: tienda, mi cuenta y sistema; los respaldos solo se incluyen para el Administrador
async function obtener(req, res) {
    try {
        const [tienda, cuenta, baseDatos] = await Promise.all([
            leerTienda(),
            leerCuenta(req.usuario.id),
            estadoBaseDatos(),
        ]);
        const sistema = {
            version,
            servidor: { estado: 'En línea' },
            base_datos: { estado: baseDatos },
            ...VALORES_SISTEMA,
        };
        const datos = { tienda, cuenta, sistema };
        if (req.usuario.rol === 'Administrador') {
            datos.respaldos = await respaldos.resumen();
        }
        return res.status(200).json({ ok: true, mensaje: 'Configuración consultada', datos });
    } catch (error) {
        return errorServidor(res, 'la consulta de configuración', explicarErrorSql(error));
    }
}

// Revisa los datos de la tienda: devuelve { error } con el primer problema, o { datos } listos para guardar
function validarTienda(cuerpo) {
    const datos = {};
    for (const regla of REGLAS_TIENDA) {
        const valor = cuerpo[regla.campo];
        if (valor !== undefined && valor !== null && typeof valor !== 'string') {
            return { error: `${regla.etiqueta} debe ser texto` };
        }
        const texto = opcional(valor);
        if (texto === null && regla.obligatorio) {
            return { error: `${regla.etiqueta} es obligatorio` };
        }
        if (texto !== null && texto.length > regla.maximo) {
            return { error: `${regla.etiqueta} no puede superar ${regla.maximo} caracteres` };
        }
        if (texto !== null && regla.formato && !regla.formato(texto)) {
            return { error: `${regla.etiqueta} ${regla.ayuda}` };
        }
        datos[regla.campo] = texto;
    }
    return { datos };
}

// PUT /api/configuracion/tienda: guarda los datos de la tienda (solo Administrador)
async function actualizarTienda(req, res) {
    const { error, datos } = validarTienda(req.body || {});
    if (error) {
        return res.status(400).json({ ok: false, mensaje: error });
    }
    try {
        // Si por alguna razón la fila única no existe, se crea; si existe, se actualiza
        const sql =
            'INSERT INTO configuracion (id, nombre, nit, telefono, direccion, correo, actualizado_por, ' +
            'fecha_actualizacion) VALUES (1, ?, ?, ?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE ' +
            'nombre = VALUES(nombre), nit = VALUES(nit), telefono = VALUES(telefono), ' +
            'direccion = VALUES(direccion), correo = VALUES(correo), actualizado_por = VALUES(actualizado_por), ' +
            'fecha_actualizacion = NOW()';
        const anterior = await leerTienda();
        const valores = [datos.nombre, datos.nit, datos.telefono, datos.direccion, datos.correo, req.usuario.id];
        await conTransaccion(async (conexion) => {
            await conexion.query(sql, valores);
            await registrarActividad(conexion, {
                idUsuario: req.usuario.id,
                modulo: 'Configuración',
                accion: 'Editar',
                entidad: 'tienda',
                detalle: { cambios: cambios(anterior, datos) },
            });
        });
        return res
            .status(200)
            .json({ ok: true, mensaje: 'Datos de la tienda guardados correctamente', datos: await leerTienda() });
    } catch (errorSql) {
        return errorServidor(res, 'el guardado de la tienda', explicarErrorSql(errorSql));
    }
}

// Revisa la contraseña nueva; devuelve el mensaje del primer problema o null si está bien
function problemaContrasena(actual, nueva, confirmacion) {
    if (![actual, nueva, confirmacion].every(textoValido)) {
        return 'Escriba la contraseña actual, la nueva y su confirmación';
    }
    if (nueva.length < LONGITUD_MINIMA_CONTRASENA) {
        return `La contraseña nueva debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres`;
    }
    if (nueva.length > LONGITUD_MAXIMA_CONTRASENA) {
        return `La contraseña nueva no puede superar ${LONGITUD_MAXIMA_CONTRASENA} caracteres`;
    }
    if (nueva !== confirmacion) {
        return 'La confirmación no coincide con la contraseña nueva';
    }
    return null;
}

// POST /api/configuracion/contrasena: cambia la contraseña del usuario con sesión.
// Una contraseña actual incorrecta responde 400 y no 401, porque la pantalla cierra la sesión ante un 401.
async function cambiarContrasena(req, res) {
    const { actual, nueva, confirmacion } = req.body || {};
    const problema = problemaContrasena(actual, nueva, confirmacion);
    if (problema) {
        return res.status(400).json({ ok: false, mensaje: problema });
    }
    try {
        const [filas] = await pool.query('SELECT contrasena FROM usuarios WHERE id_usuario = ?', [req.usuario.id]);
        if (filas.length === 0) {
            throw new ErrorNegocio(404, 'Usuario no encontrado');
        }
        if (!(await bcrypt.compare(actual, filas[0].contrasena))) {
            throw new ErrorNegocio(400, 'La contraseña actual no es correcta');
        }
        if (nueva === actual) {
            throw new ErrorNegocio(400, 'La contraseña nueva debe ser distinta de la actual');
        }
        const hash = await bcrypt.hash(nueva, RONDAS_CIFRADO);
        await conTransaccion(async (conexion) => {
            await conexion.query('UPDATE usuarios SET contrasena = ? WHERE id_usuario = ?', [hash, req.usuario.id]);
            await registrarActividad(conexion, {
                idUsuario: req.usuario.id,
                modulo: 'Configuración',
                accion: 'Cambiar contraseña',
                entidad: 'usuario',
                idEntidad: req.usuario.id,
            });
        });
        return res.status(200).json({ ok: true, mensaje: 'Contraseña actualizada correctamente' });
    } catch (error) {
        return errorServidor(res, 'el cambio de contraseña', error);
    }
}

module.exports = { obtener, actualizarTienda, cambiarContrasena };
