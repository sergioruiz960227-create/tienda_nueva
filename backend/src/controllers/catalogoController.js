// Listar, crear, renombrar y eliminar categorías y marcas
const { pool } = require('../config/db');
const { conTransaccion } = require('../utils/transaccion');
const { ErrorNegocio, errorServidor } = require('../utils/respuestas');
const { TIPOS, limpiarNombre } = require('../services/catalogoServicio');

// Crea el controlador de una de las dos listas: 'categoria' o 'marca'
function crearControlador(tipo) {
    const { tabla, id, columna, largo, titulo } = TIPOS[tipo];
    const repetido = `${titulo} ya existe`;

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
            const [resultado] = await pool.query(`INSERT INTO ${tabla} (nombre) VALUES (?)`, [nombre]);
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
                const [resultado] = await conexion.query(`UPDATE ${tabla} SET nombre = ? WHERE ${id} = ?`, [
                    nombre,
                    req.params.id,
                ]);
                if (resultado.affectedRows === 0) {
                    throw new ErrorNegocio(404, 'No encontrado');
                }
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
            const [resultado] = await pool.query(`DELETE FROM ${tabla} WHERE ${id} = ?`, [req.params.id]);
            if (resultado.affectedRows === 0) {
                return res.status(404).json({ ok: false, mensaje: 'No encontrado' });
            }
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
