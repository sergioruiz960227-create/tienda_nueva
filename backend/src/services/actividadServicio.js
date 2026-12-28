// Historial de actividad: el único lugar del sistema que escribe en la tabla bitacora_actividad
const SQL_REGISTRAR =
    'INSERT INTO bitacora_actividad (id_usuario, modulo, accion, entidad, id_entidad, detalle) ' +
    'VALUES (?, ?, ?, ?, ?, ?)';

// Anota una acción. Recibe la conexión de la transacción en curso, así la acción y su registro
// se guardan juntos o no se guarda ninguno. Nunca se le pasan contraseñas.
function registrarActividad(conexion, { idUsuario, modulo, accion, entidad, idEntidad = null, detalle = null }) {
    return conexion.query(SQL_REGISTRAR, [
        idUsuario,
        modulo,
        accion,
        entidad,
        idEntidad === null ? null : Number(idEntidad),
        detalle === null ? null : JSON.stringify(detalle),
    ]);
}

// Para lo que no modifica datos en una transacción (inicio de sesión y copias de seguridad):
// si el registro falla, se avisa en el servidor y la acción continúa
async function registrarActividadSinFallar(datos) {
    try {
        // Se carga aquí para que quien solo registra dentro de una transacción no abra la configuración de la base
        const { pool } = require('../config/db');
        await registrarActividad(pool, datos);
    } catch (error) {
        console.error('No se pudo registrar la actividad:', error.message);
    }
}

// Compara dos versiones de un registro y devuelve solo los campos que cambiaron.
// De los campos "privados" (datos personales) se anota que cambiaron, pero no sus valores.
function cambios(antes, despues, privados = []) {
    const resultado = {};
    for (const campo of Object.keys(despues)) {
        const anterior = antes[campo] ?? null;
        const nuevo = despues[campo] ?? null;
        if (String(anterior) !== String(nuevo)) {
            resultado[campo] = privados.includes(campo) ? 'cambiado' : { antes: anterior, despues: nuevo };
        }
    }
    return resultado;
}

module.exports = { registrarActividad, registrarActividadSinFallar, cambios };
