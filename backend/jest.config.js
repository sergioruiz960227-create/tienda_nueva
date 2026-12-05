// Configuración de Jest (herramienta de pruebas automáticas del backend)
module.exports = {
    // Las pruebas corren en Node.js (no en un navegador)
    testEnvironment: 'node',
    // Jest solo busca archivos de prueba dentro de la carpeta tests/
    roots: ['<rootDir>/tests'],
    // El informe de cobertura mide solo los archivos que tienen pruebas
    collectCoverageFrom: [
        'src/utils/validaciones.js',
        'src/middlewares/auth.js',
        'src/services/ventasServicio.js',
        'src/services/creditosServicio.js',
    ],
    coverageDirectory: 'coverage',
};
