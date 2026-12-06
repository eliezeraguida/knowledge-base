// Rotas do acesso de administrador (decisão D-003). Registradas depois do express.json() global.

import { Router } from 'express';
import { login, logout, sessao } from '../controllers/adminController.js';

const router = Router();

router.post('/login', login);
router.post('/logout', logout);
router.get('/sessao', sessao);

export default router;
