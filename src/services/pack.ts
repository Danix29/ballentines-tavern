import { EMPTY_PACK, type Pack } from '@/core/inventory';
import { loadJson } from '@/services/storage/prefs';

export const packKey = (campaignId: string, characterId: string): string => `bt.pack.${campaignId}.${characterId}`;
export const loadPack = (campaignId: string, characterId: string): Pack => loadJson<Pack>(packKey(campaignId, characterId), EMPTY_PACK);
