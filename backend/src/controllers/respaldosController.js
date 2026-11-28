// Controlador de respaldos: lista, genera y descarga copias de la base de datos (solo Administrador)
const respaldos = require('../services/respaldosServicio');
const { ErrorNegocio, errorServidor } = require('../utils/respuestas');

// GET /api/respaldos: estado, última copia y listado de copias
async function listar(req, res) {
    try {
        const consulta = await respaldos.consultar();
        return res.status(200).json({ ok: true, mensaje: 'Copias consultadas', ...consulta });
    } catch (error) {
        return errorServidor(res, 'la consulta de respaldos', error);
    }
}

// POST /api/respaldos: genera una copia nueva con mysqldump
async function generar(req, res) {
    try {
        const copia = await respaldos.generar();
        return res.status(201).json({ ok: true, mensaje: 'Copia generada correctamente', datos: copia });
    } catch (error) {
        return errorServidor(res, 'la generación del respaldo', error);
    }
}

// GET /api/respaldos/:archivo: descarga una copia (el nombre se valida con una expresión regular estricta)
async function descargar(req, res) {
    try {
        const nombre = req.params.archivo;
        if (!(await respaldos.existeCopia(nombre))) {
            throw new ErrorNegocio(404, 'Copia no encontrada');
        }
        // "root" fija la carpeta de donde se puede leer; el archivo se envía como descarga y sin memoria del navegador
        const opciones = { root: respaldos.DIRECTORIO, headers: { 'Cache-Control': 'no-store' } };
        return res.download(nombre, nombre, opciones, (error) => {
            if (error && !res.headersSent) {
                errorServidor(res, 'la descarga del respaldo', error);
            }
        });
    } catch (error) {
        return errorServidor(res, 'la descarga del respaldo', error);
    }
}

module.exports = { listar, generar, descargar };
