import * as os from 'node:os';

import mongoose from 'mongoose';

import { env } from './env';

/**
 * uri est un paramètre (plutôt que de lire env.mongodbUri en dur) pour que
 * les tests puissent se connecter à une instance MongoDB en mémoire
 * (mongodb-memory-server) sans dépendre du .env — voir tests/auth.test.ts.
 */
export async function connectDatabase(uri: string = env.mongodbUri): Promise<void> {
  mongoose.set('strictQuery', true);
  // Le pilote (≥ 7.7) charge `os` par import() dynamique, impossible sous Jest :
  // les métadonnées de connexion partaient vides et le serveur refusait la
  // connexion. Le lui fournir explicitement marche partout.
  await mongoose.connect(uri, { runtimeAdapters: { os } });
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
