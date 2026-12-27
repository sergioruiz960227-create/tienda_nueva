'use strict';

/**
 * Guarda una copia de la tabla "productos" de la nube en backend/respaldos (carpeta que Git ignora),
 * antes de cambiar su estructura. Usa TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD.
 *
 * Uso (desde la carpeta backend):
 *   node scripts/copiar_productos_nube.cjs
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
    const { TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD } = process.env;
    if (!TIDB_HOST || !TIDB_PORT || !TIDB_USER || !TIDB_PASSWORD) {
        console.error('Faltan variables de entorno. Define TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD.');
        process.exit(1);
    }

    const conexion = await mysql.createConnection({
        host: TIDB_HOST,
        port: Number(TIDB_PORT),
        user: TIDB_USER,
        password: TIDB_PASSWORD,
        ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
        dateStrings: true,
    });
    try {
        const [filas] = await conexion.query('SELECT * FROM tienda_nueva.productos');
        const carpeta = path.join(__dirname, '..', 'respaldos');
        fs.mkdirSync(carpeta, { recursive: true });
        const archivo = path.join(carpeta, `productos_nube_${Date.now()}.json`);
        fs.writeFileSync(archivo, JSON.stringify(filas, null, 2), 'utf8');
        console.log(`Copia de ${filas.length} productos guardada en ${archivo}`);
    } finally {
        await conexion.end();
    }
}

main().catch((error) => {
    console.error('No se pudo hacer la copia:', error.message);
    process.exit(1);
});
