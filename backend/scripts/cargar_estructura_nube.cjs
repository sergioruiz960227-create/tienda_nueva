'use strict';

/**
 * Instala la base de datos en un servidor MySQL remoto (por ejemplo TiDB Cloud).
 * Usa el mismo instalador que en local (instalar_base.cjs).
 * Las credenciales NO van en el código: se leen de variables de entorno
 * para no subirlas nunca a GitHub.
 *
 * Variables necesarias: TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD.
 * Opcional: DB_NAME (si no se define, tienda_nueva).
 *
 * Uso (desde la carpeta backend):
 *   node scripts/cargar_estructura_nube.cjs
 */

const { instalar } = require('./instalar_base.cjs');

const { TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD, DB_NAME } = process.env;

if (!TIDB_HOST || !TIDB_PORT || !TIDB_USER || !TIDB_PASSWORD) {
    console.error('Faltan variables de entorno. Define TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD.');
    process.exit(1);
}

instalar(
    {
        host: TIDB_HOST,
        port: Number(TIDB_PORT),
        user: TIDB_USER,
        password: TIDB_PASSWORD,
        ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    },
    DB_NAME || 'tienda_nueva',
).catch((error) => {
    console.error(`\nError al cargar los scripts: ${error.message || error.code}`);
    process.exit(1);
});
