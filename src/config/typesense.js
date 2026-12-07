
import './env.js'; // .env da raiz do projeto (ver env.js)
import Typesense from 'typesense';

// Nome da coleção usada pela busca e pela indexação.
export const COLECAO = process.env.TYPESENSE_COLLECTION || 'artigos';

const typesense = new Typesense.Client({
    nodes: [
        {
            host: process.env.TYPESENSE_HOST || 'localhost',
            port: Number(process.env.TYPESENSE_PORT || 8108),
            protocol: 'http'
        }
    ],
    apiKey: process.env.TYPESENSE_API_KEY,
    connectionTimeoutSeconds: 5
});

export default typesense;

