'use strict';

/**
 * Ejecuta UN archivo .sql en la base de datos en la nube (TiDB Cloud) desde tu computador.
 * Sirve cuando el editor SQL de TiDB Cloud no está disponible en la instancia.
 * Usa las mismas variables de entorno que cargar_estructura_nube.cjs, para que las credenciales
 * nunca queden guardadas en un archivo: TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD.
 *
 * Uso (desde la carpeta backend):
 *   node scripts/ejecutar_sql_nube.cjs scripts/corregir_hora_nube.sql
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
    const { TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD } = process.env;
    const archivo = process.argv[2];

    if (!archivo) {
        console.error('Falta el archivo. Uso: node scripts/ejecutar_sql_nube.cjs ruta/del/archivo.sql');
        process.exit(1);
    }
    if (!TIDB_HOST || !TIDB_PORT || !TIDB_USER || !TIDB_PASSWORD) {
        console.error('Faltan variables de entorno. Define TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD.');
        process.exit(1);
    }

    const ruta = path.resolve(archivo);
    if (!fs.existsSync(ruta)) {
        console.error(`No se encontró el archivo: ${ruta}`);
        process.exit(1);
    }
    const sql = fs.readFileSync(ruta, 'utf8');

    // No indicamos "database": el archivo SQL la selecciona con USE
    const conexion = await mysql.createConnection({
        host: TIDB_HOST,
        port: Number(TIDB_PORT),
        user: TIDB_USER,
        password: TIDB_PASSWORD,
        ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
        multipleStatements: true,
        dateStrings: true, // las fechas se muestran como texto, sin convertirlas a otra zona horaria
    });

    try {
        console.log('Conectado a la base de datos en la nube.');
        console.log(`Ejecutando ${path.basename(ruta)} ...`);
        const [resultados] = await conexion.query(sql);
        console.log('Archivo ejecutado sin errores.');

        // Si la última instrucción fue un SELECT, se muestra su resultado (por ejemplo, la verificación)
        const ultimo = Array.isArray(resultados) ? resultados[resultados.length - 1] : null;
        if (Array.isArray(ultimo)) {
            console.log('\nResultado de la verificación:');
            console.table(ultimo);
        }
    } finally {
        await conexion.end();
    }
}

main().catch((error) => {
    console.error('\nError al ejecutar el archivo SQL:');
    console.error(error.message);
    process.exit(1);
});
