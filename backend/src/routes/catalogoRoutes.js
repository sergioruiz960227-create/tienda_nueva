// Rutas de categorías y marcas: ambos roles consultan y crean; solo el Administrador renombra y elimina
const { Router } = require('express');
const { crearControlador } = require('../controllers/catalogoController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');

function crearRutas(tipo) {
    const controlador = crearControlador(tipo);
    const router = Router();
    router.use(verificarToken);
    router.get('/', controlador.listar);
    router.post('/', controlador.crear);
    router.put('/:id', soloAdmin, controlador.renombrar);
    router.delete('/:id', soloAdmin, controlador.eliminar);
    return router;
}

module.exports = { crearRutas };
