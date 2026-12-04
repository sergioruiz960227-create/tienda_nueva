'use strict';

/**
 * Carga los scripts SQL de la carpeta basededatos (01, 02, 03...) en un servidor
 * MySQL remoto (por ejemplo TiDB Cloud), en orden y uno por uno.
 * Las credenciales NO van en el código: se leen de variables de entorno
 * para no subirlas nunca a GitHub.
 *
 * Variables necesarias: TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD.
 *
 * Uso (desde la carpeta backend):
 *   node scripts/cargar_estructura_nube.cjs
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// Carpeta con los scripts, en la raíz del repositorio
const CARPETA_SQL = path.join(__dirname, '..', '..', 'basededatos');
const NOMBRE_BASE = 'tienda_nueva';

// Lista los .sql ordenados por nombre (01_..., 02_..., 03_...)
function listarScripts() {
    return fs
        .readdirSync(CARPETA_SQL)
        .filter((archivo) => archivo.endsWith('.sql'))
        .sort();
}

async function main() {
    const { TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD } = process.env;

    if (!TIDB_HOST || !TIDB_PORT || !TIDB_USER || !TIDB_PASSWORD) {
        console.error('Faltan variables de entorno. Define TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD.');
        process.exit(1);
    }

    if (!fs.existsSync(CARPETA_SQL)) {
        console.error(`No se encontró la carpeta de scripts: ${CARPETA_SQL}`);
        process.exit(1);
    }

    const scripts = listarScripts();
    console.log(`Scripts encontrados (${scripts.length}): ${scripts.join(', ')}`);

    // No indicamos "database": el script 01 la crea con CREATE DATABASE
    // y cada script la selecciona con USE.
    const conexion = await mysql.createConnection({
        host: TIDB_HOST,
        port: Number(TIDB_PORT),
        user: TIDB_USER,
        password: TIDB_PASSWORD,
        ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
        multipleStatements: true
    });

    try {
        console.log('Conectado a la base de datos en la nube.\n');

        for (const archivo of scripts) {
            const sql = fs.readFileSync(path.join(CARPETA_SQL, archivo), 'utf8');
            console.log(`Ejecutando ${archivo} ...`);
            try {
                await conexion.query(sql);
            } catch (error) {
                throw new Error(`Falló ${archivo}: ${error.message}`);
            }
            console.log(`  ${archivo} ejecutado sin errores.`);
        }

        const [tablas] = await conexion.query(`SHOW TABLES FROM ${NOMBRE_BASE}`);
        console.log(`\nTablas en ${NOMBRE_BASE} (${tablas.length}):`);
        for (const fila of tablas) {
            console.log(` - ${Object.values(fila)[0]}`);
        }

        const [usuarios] = await conexion.query(`SELECT usuario, rol FROM ${NOMBRE_BASE}.usuarios`);
        console.log(`\nUsuarios creados (${usuarios.length}):`);
        for (const fila of usuarios) {
            console.log(` - ${fila.usuario} (${fila.rol})`);
        }
    } finally {
        await conexion.end();
    }
}

main().catch((error) => {
    console.error('\nError al cargar los scripts:');
    console.error(error.message);
    process.exit(1);
});
