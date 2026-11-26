// Avant chaque fichier de test : .env.test l'emporte sur tout, y compris sur
// une DATABASE_URL présente dans le terminal.
import { loadTestEnv } from './test-env.js';

Object.assign(process.env, loadTestEnv());
