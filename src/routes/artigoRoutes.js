import { Router } from 'express';
import { obterArtigo } from '../controllers/buscaController.js';
import { criar } from '../controllers/artigoController.js';
import { exigirAdmin } from '../middlewares/exigirAdmin.js';

const router = Router();

// Cadastro restrito ao administrador; a leitura de um artigo continua pública
router.post('/', exigirAdmin, criar);

router.get('/:id', obterArtigo);

export default router;
