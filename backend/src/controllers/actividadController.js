// Consulta del historial de actividad (solo Administrador). Este módulo solo lee: no edita ni borra registros.
const { pool } = require('../config/db');
const { idValido, fechaValida } = require('../utils/validaciones');
const { errorServidor } = require('../utils/respuestas');

const LIMITE_POR_DEFECTO = 10;
const LIMITE_MAXIMO = 100;

// Valida los filtros y la paginación; devuelve el mensaje de error o null si todo está bien
function validarConsulta({ usuario, desde, hasta, pagina, limite }) {
    if (usuario && !idValido(usuario)) {
        return 'El usuario del filtro no es válido';
    }
    if ((desde && !fechaValida(desde)) || (hasta && !fechaValida(hasta))) {
        return 'Las fechas deben tener el formato AAAA-MM-DD';
    }
    if (desde && hasta && desde > hasta) {
        return 'La fecha «desde» no puede ser posterior a la fecha «hasta»';
    }
    if ((pagina && !idValido(pagina)) || (limite && (!idValido(limite) || Number(limite) > LIMITE_MAXIMO))) {
        return `La página debe ser un entero positivo y el límite un entero entre 1 y ${LIMITE_MAXIMO}`;
    }
    return null;
}

// Arma el WHERE según los filtros. "hasta" incluye todo ese día: se compara con el día siguiente
function armarFiltros({ usuario, desde, hasta }) {
    const condiciones = [];
    const valores = [];
    if (usuario) {
        condiciones.push('a.id_usuario = ?');
        valores.push(Number(usuario));
    }
    if (desde) {
        condiciones.push('a.fecha >= ?');
        valores.push(desde);
    }
    if (hasta) {
        condiciones.push('a.fecha < DATE_ADD(?, INTERVAL 1 DAY)');
        valores.push(hasta);
    }
    return { donde: condiciones.length > 0 ? ` WHERE ${condiciones.join(' AND ')}` : '', valores };
}

// El detalle se guarda como texto JSON: se entrega convertido en objeto (null si no hay o no se puede leer)
function leerDetalle(texto) {
    try {
        return texto ? JSON.parse(texto) : null;
    } catch (error) {
        return null;
    }
}

// GET /api/actividad: historial paginado, del más reciente al más antiguo (filtros: usuario, desde, hasta)
async function listar(req, res) {
    const problema = validarConsulta(req.query);
    if (problema) {
        return res.status(400).json({ ok: false, mensaje: problema });
    }
    const limite = Number(req.query.limite) || LIMITE_POR_DEFECTO;
    const pagina = Number(req.query.pagina) || 1;
    try {
        const { donde, valores } = armarFiltros(req.query);
        const [[conteo]] = await pool.query(`SELECT COUNT(*) AS total FROM bitacora_actividad a${donde}`, valores);
        const [filas] = await pool.query(
            'SELECT a.id_actividad, a.fecha, a.id_usuario, u.usuario, ' +
                "CONCAT(u.nombres, ' ', u.apellidos) AS nombre, u.rol, a.modulo, a.accion, a.entidad, " +
                'a.id_entidad, a.detalle FROM bitacora_actividad a ' +
                `JOIN usuarios u ON u.id_usuario = a.id_usuario${donde} ` +
                'ORDER BY a.fecha DESC, a.id_actividad DESC LIMIT ? OFFSET ?',
            [...valores, limite, (pagina - 1) * limite],
        );
        return res.json({
            ok: true,
            total: conteo.total,
            pagina,
            paginas: Math.max(Math.ceil(conteo.total / limite), 1),
            datos: filas.map((fila) => ({ ...fila, detalle: leerDetalle(fila.detalle) })),
        });
    } catch (error) {
        return errorServidor(res, 'el historial de actividad', error);
    }
}

module.exports = { listar };
