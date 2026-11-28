// Servicio de respaldos: genera copias de la base de datos con mysqldump y administra los archivos guardados
const fs = require('fs/promises');
const path = require('path');
const { execFile } = require('child_process');
const { ErrorNegocio } = require('../utils/respuestas');

// Las copias se guardan en backend/respaldos/ (esa carpeta está en .gitignore: nunca se sube a GitHub)
const DIRECTORIO = path.join(__dirname, '..', '..', 'respaldos');

// Nombre exacto de una copia: respaldo_AAAA-MM-DD_HH-mm-ss.sql (no admite rutas ni otros caracteres)
const PATRON_ARCHIVO = /^respaldo_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})\.sql$/;

const MAXIMO_COPIAS = 20;
const DIAS_AL_DIA = 7;
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const TIEMPO_MAXIMO_MS = 60 * 1000;

// Evita que dos copias se generen al mismo tiempo
let copiaEnCurso = false;

function dosDigitos(numero) {
    return String(numero).padStart(2, '0');
}

// Arma el nombre del archivo con la fecha y hora del servidor
function nombreDeCopia(fecha) {
    const dia = `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
    const hora = `${dosDigitos(fecha.getHours())}-${dosDigitos(fecha.getMinutes())}-${dosDigitos(fecha.getSeconds())}`;
    return `respaldo_${dia}_${hora}.sql`;
}

// Describe una copia: su nombre, su fecha (leída del nombre, 'AAAA-MM-DD HH:mm:ss') y su tamaño en bytes
function describirCopia(archivo, tamano) {
    const [, a, m, d, h, mi, s] = PATRON_ARCHIVO.exec(archivo);
    return { archivo, fecha: `${a}-${m}-${d} ${h}:${mi}:${s}`, tamano };
}

// Lista las copias guardadas, de la más reciente a la más antigua
async function listar() {
    let nombres;
    try {
        nombres = await fs.readdir(DIRECTORIO);
    } catch (error) {
        if (error.code === 'ENOENT') {
            return [];
        }
        throw error;
    }
    const copias = [];
    for (const nombre of nombres.filter((n) => PATRON_ARCHIVO.test(n))) {
        const info = await fs.stat(path.join(DIRECTORIO, nombre));
        copias.push(describirCopia(nombre, info.size));
    }
    return copias.sort((a, b) => b.archivo.localeCompare(a.archivo));
}

// Estado según la copia más reciente: "Al día" (7 días o menos), "Desactualizado" o "Sin respaldos"
function estadoDe(copias, ahora = new Date()) {
    if (copias.length === 0) {
        return 'Sin respaldos';
    }
    const [a, m, d, h, mi, s] = PATRON_ARCHIVO.exec(copias[0].archivo).slice(1).map(Number);
    const ultima = new Date(a, m - 1, d, h, mi, s);
    return ahora - ultima <= DIAS_AL_DIA * MS_POR_DIA ? 'Al día' : 'Desactualizado';
}

// Estado y última copia, para el resumen de Configuración.
// El campo se llama "estado_copias" y no "estado" para no confundirse con el código HTTP que arma api.js
async function resumen() {
    const copias = await listar();
    return { estado_copias: estadoDe(copias), ultima_copia: copias.length > 0 ? copias[0].fecha : null };
}

// Estado, última copia y listado completo, para la sección Respaldos
async function consultar() {
    const copias = await listar();
    return {
        estado_copias: estadoDe(copias),
        ultima_copia: copias.length > 0 ? copias[0].fecha : null,
        total: copias.length,
        datos: copias,
    };
}

// Ejecuta mysqldump SIN shell: los datos se pasan como argumentos separados y no como texto de comando.
// La clave de la base va en la variable de entorno MYSQL_PWD, para que nunca aparezca en el comando.
function ejecutarMysqldump(archivoSalida) {
    const programa = process.env.MYSQLDUMP_PATH || 'mysqldump';
    const argumentos = [
        `--host=${process.env.DB_HOST}`,
        `--port=${process.env.DB_PORT}`,
        `--user=${process.env.DB_USER}`,
        '--single-transaction', // foto consistente de las tablas aunque se esté vendiendo
        '--default-character-set=utf8mb4',
        `--result-file=${archivoSalida}`,
        process.env.DB_NAME,
    ];
    const entorno = { ...process.env };
    if (process.env.DB_PASSWORD) {
        entorno.MYSQL_PWD = process.env.DB_PASSWORD;
    } else {
        delete entorno.MYSQL_PWD;
    }
    const opciones = { env: entorno, timeout: TIEMPO_MAXIMO_MS, windowsHide: true };

    return new Promise((resolver, rechazar) => {
        execFile(programa, argumentos, opciones, (error, salida, mensajesError) => {
            if (!error) {
                return resolver();
            }
            if (error.code === 'ENOENT') {
                return rechazar(
                    new ErrorNegocio(
                        500,
                        'No se encontró mysqldump. Defina MYSQLDUMP_PATH en ' +
                            'backend/.env con la ruta de mysqldump.exe (en XAMPP: C:\\xampp\\mysql\\bin\\mysqldump.exe)',
                    ),
                );
            }
            if (error.killed) {
                return rechazar(new ErrorNegocio(500, 'La copia tardó más de 60 segundos y se canceló'));
            }
            console.error('Error de mysqldump:', (mensajesError || error.message).trim());
            return rechazar(new ErrorNegocio(500, 'No se pudo generar la copia. Revise el servidor'));
        });
    });
}

// Borra las copias más antiguas y deja solo las MAXIMO_COPIAS más recientes
async function limpiarAntiguas() {
    const copias = await listar();
    for (const copia of copias.slice(MAXIMO_COPIAS)) {
        try {
            await fs.rm(path.join(DIRECTORIO, copia.archivo), { force: true });
        } catch (error) {
            console.error('No se pudo borrar una copia antigua:', error.message);
        }
    }
}

// Genera una copia nueva. Primero se escribe en un archivo temporal (.tmp) y solo si todo salió bien se renombra:
// así una copia fallida nunca deja un archivo a medias en la lista.
async function generar() {
    if (copiaEnCurso) {
        throw new ErrorNegocio(409, 'Ya hay una copia en proceso. Espere a que termine');
    }
    copiaEnCurso = true;
    const nombre = nombreDeCopia(new Date());
    const destino = path.join(DIRECTORIO, nombre);
    const temporal = `${destino}.tmp`;
    try {
        await fs.mkdir(DIRECTORIO, { recursive: true });
        await ejecutarMysqldump(temporal);
        const info = await fs.stat(temporal);
        if (info.size === 0) {
            throw new ErrorNegocio(500, 'La copia quedó vacía y se descartó');
        }
        await fs.rename(temporal, destino);
        await limpiarAntiguas();
        return describirCopia(nombre, info.size);
    } catch (error) {
        await fs.rm(temporal, { force: true });
        throw error;
    } finally {
        copiaEnCurso = false;
    }
}

// Indica si existe la copia pedida. Con el nombre estricto no hay forma de salir de la carpeta (../, rutas, etc.)
async function existeCopia(nombre) {
    if (typeof nombre !== 'string' || !PATRON_ARCHIVO.test(nombre)) {
        return false;
    }
    try {
        const info = await fs.stat(path.join(DIRECTORIO, nombre));
        return info.isFile();
    } catch (error) {
        return false;
    }
}

module.exports = { DIRECTORIO, listar, estadoDe, resumen, consultar, generar, existeCopia };
