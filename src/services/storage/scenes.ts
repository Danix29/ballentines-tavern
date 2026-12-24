import { db } from './db';

/** Escenas del Director en una campaña: se cuentan en el índice, sin leer ni un mensaje. */
export const countScenes = (campaignId: string): Promise<number> => db.messages.where('[campaignId+role+visibility]').equals([campaignId, 'narrator', 'public']).count();
