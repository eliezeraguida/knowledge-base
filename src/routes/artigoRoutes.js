import { Router } from 'express';
import { obterArtigo } from '../controllers/buscaController.js';
import { criar } from '../controllers/artigoController.js';

const router = Router();

router.post('/', criar);

router.get('/:id', obterArtigo);

export default router;
