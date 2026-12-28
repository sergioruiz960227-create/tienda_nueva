// Rutas del historial de actividad: solo el Administrador, y solo de consulta
const { Router } = require('express');
const { listar } = require('../controllers/actividadController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');

const router = Router();

router.use(verificarToken, soloAdmin);

router.get('/', listar); // GET /api/actividad

module.exports = router;
