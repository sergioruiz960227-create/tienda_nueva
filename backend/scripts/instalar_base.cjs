'use strict';

/**
 * Instala la base de datos de Tienda Nueva en un equipo limpio:
 * crea la base con el nombre de DB_NAME, ejecuta los .sql de basededatos/ en orden
 * y, si todavía no hay un Administrador, lo crea con la contraseña que se escriba.
 * Los archivos .sql no se modifican: el nombre se cambia solo en memoria.
 *
 * Uso (desde la carpeta backend, con el archivo .env ya creado):
 *   node scripts/instalar_base.cjs
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const { RONDAS_CIFRADO, LONGITUD_MINIMA_CONTRASENA, LONGITUD_MAXIMA_CONTRASENA } = require('../src/utils/constantes');

const CARPETA_SQL = path.join(__dirname, '..', '..', 'basededatos');
const NOMBRE_EN_SCRIPTS = 'tienda_nueva'; // nombre que traen escrito los .sql

// El nombre se escribe dentro del SQL, por eso solo se aceptan letras, números y guion bajo
function nombreBaseValido(nombre) {
    return /^[A-Za-z0-9_]{1,64}$/.test(nombre || '');
}

function cambiarNombreBase(sql, nombre) {
    return sql.replace(new RegExp(`\\b${NOMBRE_EN_SCRIPTS}\\b`, 'g'), nombre);
}

// Devuelve el problema de la contraseña, o null si sirve
function problemaClave(clave, confirmacion) {
    if (clave.length < LONGITUD_MINIMA_CONTRASENA || clave.length > LONGITUD_MAXIMA_CONTRASENA) {
        return `Debe tener entre ${LONGITUD_MINIMA_CONTRASENA} y ${LONGITUD_MAXIMA_CONTRASENA} caracteres.`;
    }
    return clave === confirmacion ? null : 'Las dos contraseñas no coinciden.';
}

// Pide la contraseña dos veces sin mostrarla en la pantalla
async function pedirClave() {
    let oculto = false;
    const lector = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const escribir = lector._writeToOutput.bind(lector);
    lector._writeToOutput = (texto) => {
        if (!oculto) escribir(texto);
    };
    const lineas = lector[Symbol.asyncIterator]();

    async function preguntar(texto) {
        process.stdout.write(texto);
        oculto = true;
        const { value, done } = await lineas.next();
        oculto = false;
        process.stdout.write('\n');
        if (done) throw new Error('Instalación cancelada: no se escribió la contraseña.');
        return value;
    }

    try {
        for (;;) {
            const clave = await preguntar('Contraseña para el usuario admin: ');
            const confirmacion = await preguntar('Escríbela otra vez: ');
            const problema = problemaClave(clave, confirmacion);
            if (!problema) return clave;
            console.log(problema);
        }
    } finally {
        lector.close();
    }
}

async function crearAdministrador(conexion, nombre) {
    const [filas] = await conexion.query(
        `SELECT COUNT(*) AS total FROM \`${nombre}\`.usuarios WHERE rol = 'Administrador'`,
    );
    if (filas[0].total > 0) {
        console.log('\nYa existe un Administrador: no se cambia ninguna contraseña.');
        return;
    }
    console.log('\nFalta el Administrador. La contraseña no se muestra mientras la escribes.');
    const hash = await bcrypt.hash(await pedirClave(), RONDAS_CIFRADO);
    await conexion.query(
        `INSERT INTO \`${nombre}\`.usuarios
            (nombres, apellidos, cedula, correo, usuario, contrasena, rol, estado)
         VALUES ('Administrador', 'Tienda Nueva', '1000000001', 'admin@tiendanueva.com', 'admin', ?,
            'Administrador', 'Activo')`,
        [hash],
    );
    console.log('Usuario admin creado.');
}

async function instalar(conexionDatos, nombre) {
    if (!nombreBaseValido(nombre)) {
        throw new Error('DB_NAME solo puede tener letras, números y guion bajo (máximo 64).');
    }
    const scripts = fs
        .readdirSync(CARPETA_SQL)
        .filter((archivo) => archivo.endsWith('.sql'))
        .sort();

    const conexion = await mysql.createConnection({ ...conexionDatos, multipleStatements: true });
    try {
        console.log(`Instalando la base "${nombre}"...`);
        for (const archivo of scripts) {
            const sql = fs.readFileSync(path.join(CARPETA_SQL, archivo), 'utf8');
            try {
                await conexion.query(cambiarNombreBase(sql, nombre));
            } catch (error) {
                throw new Error(`Falló ${archivo}: ${error.message}`);
            }
            console.log(`  ${archivo} ejecutado sin errores.`);
        }

        const [tablas] = await conexion.query(`SHOW TABLES FROM \`${nombre}\``);
        console.log(`Tablas en ${nombre}: ${tablas.length}`);
        await crearAdministrador(conexion, nombre);
    } finally {
        await conexion.end();
    }
}

// Solo al ejecutar este archivo directamente (no cuando lo importan las pruebas u otro script)
if (require.main === module) {
    require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
    const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL } = process.env;
    instalar(
        {
            host: DB_HOST,
            port: Number(DB_PORT) || 3306,
            user: DB_USER,
            password: DB_PASSWORD,
            ssl: DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
        },
        DB_NAME,
    ).catch((error) => {
        console.error(`\nNo se pudo instalar: ${error.message || error.code}`);
        process.exit(1);
    });
}

module.exports = { instalar, nombreBaseValido, cambiarNombreBase, problemaClave };
