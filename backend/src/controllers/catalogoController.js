// Listar, crear, renombrar y eliminar categorías y marcas
const { pool } = require('../config/db');
const { conTransaccion } = require('../utils/transaccion');
const { ErrorNegocio, errorServidor } = require('../utils/respuestas');
const { TIPOS, limpiarNombre } = require('../services/catalogoServicio');
const { registrarActividad } = require('../services/actividadServicio');

// Crea el controlador de una de las dos listas: 'categoria' o 'marca'
function crearControlador(tipo) {
    const { tabla, id, columna, largo, titulo } = TIPOS[tipo];
    const repetido = `${titulo} ya existe`;

    // Anota en el historial una acción sobre esta lista
    function anotar(conexion, req, accion, idEntidad, detalle) {
        return registrarActividad(conexion, {
            idUsuario: req.usuario.id,
            modulo: 'Inventario',
            accion,
            entidad: tipo,
            idEntidad,
            detalle,
        });
    }

    // Lee el nombre guardado y bloquea la fila; devuelve null si no existe
    async function nombreActual(conexion, idPedido) {
        const [filas] = await conexion.query(`SELECT nombre FROM ${tabla} WHERE ${id} = ? FOR UPDATE`, [idPedido]);
        return filas[0] ? filas[0].nombre : null;
    }

    // Devuelve el mensaje de error del nombre o del id, o null si están bien
    function revisar(nombre, idPedido) {
        if (idPedido !== undefined && !/^[1-9]\d*$/.test(idPedido)) {
            return 'El id no es válido';
        }
        if (nombre !== undefined && (!nombre || nombre.length > largo)) {
            return `El nombre es obligatorio y no puede superar los ${largo} caracteres`;
        }
        return null;
    }

    function responderError(res, contexto, error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ ok: false, mensaje: repetido });
        }
        return errorServidor(res, contexto, error);
    }

    async function listar(req, res) {
        try {
            const [datos] = await pool.query(
                `SELECT t.${id} AS id, t.nombre, COUNT(p.id_producto) AS productos FROM ${tabla} t ` +
                    `LEFT JOIN productos p ON p.${id} = t.${id} GROUP BY t.${id}, t.nombre ORDER BY t.nombre`,
            );
            return res.json({ ok: true, datos });
        } catch (error) {
            return errorServidor(res, `la lista de ${tabla}`, error);
        }
    }

    async function crear(req, res) {
        const nombre = limpiarNombre((req.body || {}).nombre);
        const problema = revisar(nombre);
        if (problema) {
            return res.status(400).json({ ok: false, mensaje: problema });
        }
        try {
            const resultado = await conTransaccion(async (conexion) => {
                const [insercion] = await conexion.query(`INSERT INTO ${tabla} (nombre) VALUES (?)`, [nombre]);
                await anotar(conexion, req, 'Crear', insercion.insertId, { nombre });
                return insercion;
            });
            return res
                .status(201)
                .json({ ok: true, mensaje: 'Guardado correctamente', id: resultado.insertId, nombre });
        } catch (error) {
            return responderError(res, `el registro en ${tabla}`, error);
        }
    }

    // El nombre también se cambia en los productos que la usan, en la misma transacción
    async function renombrar(req, res) {
        const nombre = limpiarNombre((req.body || {}).nombre);
        const problema = revisar(nombre, req.params.id);
        if (problema) {
            return res.status(400).json({ ok: false, mensaje: problema });
        }
        try {
            await conTransaccion(async (conexion) => {
                const anterior = await nombreActual(conexion, req.params.id);
                if (anterior === null) {
                    throw new ErrorNegocio(404, 'No encontrado');
                }
                await conexion.query(`UPDATE ${tabla} SET nombre = ? WHERE ${id} = ?`, [nombre, req.params.id]);
                await anotar(conexion, req, 'Renombrar', req.params.id, {
                    cambios: { nombre: { antes: anterior, despues: nombre } },
                });
                await conexion.query(`UPDATE productos SET ${columna} = ? WHERE ${id} = ?`, [nombre, req.params.id]);
            });
            return res.json({ ok: true, mensaje: 'Nombre actualizado correctamente' });
        } catch (error) {
            return responderError(res, `el cambio de nombre en ${tabla}`, error);
        }
    }

    async function eliminar(req, res) {
        const problema = revisar(undefined, req.params.id);
        if (problema) {
            return res.status(400).json({ ok: false, mensaje: problema });
        }
        const enUso = `${titulo} tiene productos y no se puede eliminar`;
        try {
            await conTransaccion(async (conexion) => {
                const anterior = await nombreActual(conexion, req.params.id);
                if (anterior === null) {
                    throw new ErrorNegocio(404, 'No encontrado');
                }
                await conexion.query(`DELETE FROM ${tabla} WHERE ${id} = ?`, [req.params.id]);
                await anotar(conexion, req, 'Eliminar', req.params.id, { nombre: anterior });
            });
            return res.json({ ok: true, mensaje: 'Eliminado correctamente' });
        } catch (error) {
            // La llave foránea de productos rechaza el borrado
            if (error.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(409).json({ ok: false, mensaje: enUso });
            }
            return errorServidor(res, `la eliminación en ${tabla}`, error);
        }
    }

    return { listar, crear, renombrar, eliminar };
}

module.exports = { crearControlador };
