// Rutas de Configuración: cualquier usuario con sesión ve sus datos; solo el Administrador edita la tienda
const { Router } = require('express');
const controlador = require('../controllers/configuracionController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');

const router = Router();

router.use(verificarToken);

router.get('/', controlador.obtener); // GET  /api/configuracion
router.put('/tienda', soloAdmin, controlador.actualizarTienda); // PUT  /api/configuracion/tienda
router.post('/contrasena', controlador.cambiarContrasena); // POST /api/configuracion/contrasena

module.exports = router;
