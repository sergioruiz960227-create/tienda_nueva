// Valores fijos que comparten varias partes del servidor.

// Cliente genérico para las ventas de mostrador (gente que no está registrada).
// Se crea en basededatos/02_datos_iniciales.sql y el servidor no deja modificarlo ni eliminarlo.
const CLIENTE_GENERAL = 'Cliente General';

// Contraseñas: rondas de cifrado de bcrypt (más rondas = más seguro, pero más lento) y largo permitido.
// bcrypt solo usa los primeros 72 caracteres, por eso se fija ese máximo.
const RONDAS_CIFRADO = 10;
const LONGITUD_MINIMA_CONTRASENA = 6;
const LONGITUD_MAXIMA_CONTRASENA = 72;

// Valores fijos que muestra la sección "Sistema" de Configuración (solo lectura)
const VALORES_SISTEMA = { iva: 19, moneda: 'COP', idioma: 'Español', tema: 'Claro' };

module.exports = {
    CLIENTE_GENERAL,
    RONDAS_CIFRADO,
    LONGITUD_MINIMA_CONTRASENA,
    LONGITUD_MAXIMA_CONTRASENA,
    VALORES_SISTEMA,
};
