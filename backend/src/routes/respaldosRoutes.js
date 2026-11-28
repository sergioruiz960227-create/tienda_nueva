// Rutas de respaldos: solo el Administrador puede usarlas (las copias contienen datos de clientes y usuarios)
const { Router } = require('express');
const controlador = require('../controllers/respaldosController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');

const router = Router();

// Todas las rutas de este archivo exigen sesión iniciada y rol Administrador
router.use(verificarToken, soloAdmin);

router.get('/', controlador.listar); // GET  /api/respaldos
router.post('/', controlador.generar); // POST /api/respaldos
router.get('/:archivo', controlador.descargar); // GET  /api/respaldos/:archivo

module.exports = router;
