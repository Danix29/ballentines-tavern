import type { Character } from '@/core/schemas/state';
import { useSession } from '@/store/session';
import { CharacterCreator } from './CharacterCreator';

/** Creación del personaje con el que se entra en una mesa ya abierta. */
export const JoinCharacter = (p: { onCancel: () => void; onDone: (c: Character) => void }) => <CharacterCreator ownerId={useSession.getState().backend?.myId ?? ''} {...p} />;
