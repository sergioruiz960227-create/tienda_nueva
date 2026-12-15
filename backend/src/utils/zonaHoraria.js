// Zona horaria del negocio. El servidor de base de datos en la nube (TiDB Cloud) trabaja en hora UTC, que va
// 5 horas adelante de Colombia: sin este ajuste, NOW(), CURDATE() y CURRENT_TIMESTAMP guardan la hora de UTC.
// Colombia no tiene horario de verano, por eso basta un desfase fijo (y no hace falta que el servidor de
// base de datos tenga cargada la lista de zonas horarias, como pasa en XAMPP).
const DESFASE_COLOMBIA = '-05:00';

// Fija la zona horaria de una conexión nueva. Recibe la conexión "cruda" del pool (la que usa funciones de
// respuesta) y, si falla, solo avisa en el servidor: abrir una conexión nunca debe romper el sistema.
function fijarZonaHoraria(conexion, desfase = DESFASE_COLOMBIA) {
    conexion.query('SET time_zone = ?', [desfase], (error) => {
        if (error) {
            console.error('No se pudo fijar la zona horaria de la conexión:', error.message);
        }
    });
}

module.exports = { DESFASE_COLOMBIA, fijarZonaHoraria };
