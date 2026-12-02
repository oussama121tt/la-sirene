// Repart d'un dossier .next vide : le cache des données d'une exécution
// précédente (autre base, autres images) ne doit pas servir.
import { rmSync } from 'node:fs';

rmSync('.next', { recursive: true, force: true });
