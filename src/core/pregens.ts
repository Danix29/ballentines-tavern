import { Character, type TraitKey } from './schemas/state';
import { QUIRKS } from './templates';

/** Personajes listos para jugar, con su retrato. Reparto de rasgos: +3, +2, +1, 0 y -1. */
export interface Pregen {
  id: string;
  name: string;
  role: string;
  accent: string;
  backstory: string;
  traits: Record<TraitKey, number>;
  /** Rasgo distintivo propio (virtud). */
  signature: { name: string; description: string; trait: TraitKey };
  flaw: string;
  gear: string[];
}

const t = (temple: number, ingenio: number, labia: number, sigilo: number, empatia: number) => ({ temple, ingenio, labia, sigilo, empatia });

export const PREGENS: Pregen[] = [
  { id: 'corsaria-bruma', name: 'Iria Salgado', role: 'Corsaria de la bruma', accent: '#5B8FB0', traits: t(2, 1, 3, 0, -1), signature: { name: 'Lee la marea', description: 'Ventaja al negociar o mandar en la mar.', trait: 'labia' }, flaw: 'd-rencor', gear: ['Catalejo mellado', 'Sable de abordaje', 'Carta náutica incompleta'], backstory: 'Capitaneó un bergantín que desapareció entre la niebla con toda su tripulación salvo ella. Desde entonces busca el faro que vio aquella noche.' },
  { id: 'ronin-ceniza', name: 'Kaede Moro', role: 'Espadachín sin señor', accent: '#B5473A', traits: t(3, 0, -1, 2, 1), signature: { name: 'Corte sereno', description: 'Ventaja al mantener la calma ante el acero.', trait: 'temple' }, flaw: 'd-orgullo', gear: ['Katana mellada', 'Armadura remendada', 'Cuenco de limosnas'], backstory: 'Sirvió a una casa que ardió una noche de ceniza. No pudo salvar a su señor y no ha vuelto a jurar lealtad a nadie.' },
  { id: 'alquimista-dunas', name: 'Zahra Belkacem', role: 'Alquimista del desierto', accent: '#35C4B5', traits: t(0, 3, 1, -1, 2), signature: { name: 'Viales de luz', description: 'Ventaja al analizar sustancias y ruinas.', trait: 'ingenio' }, flaw: 'd-curios', gear: ['Cinturón de viales', 'Lente de basalto', 'Cuaderno de fórmulas'], backstory: 'Expulsada de la academia por abrir una tumba que no debía, estudia la arena que brilla de noche y que, según ella, recuerda.' },
  { id: 'ilusionista-espejos', name: 'Lucien Varga', role: 'Ilusionista de feria', accent: '#C99A4A', traits: t(-1, 1, 3, 2, 0), signature: { name: 'Truco del reflejo', description: 'Ventaja al engañar la vista de los demás.', trait: 'labia' }, flaw: 'd-dudas', gear: ['Media máscara', 'Baraja marcada', 'Espejo de bolsillo'], backstory: 'Su reflejo se quedó una función dentro del laberinto y aún no ha salido. Lucien actúa cada noche esperando recuperarlo.' },
  { id: 'cazarrecompensas-hierro', name: 'Elías Crowe', role: 'Cazarrecompensas de frontera', accent: '#B8733D', traits: t(2, 1, 0, 3, -1), signature: { name: 'Rastro frío', description: 'Ventaja al seguir huellas y acechar.', trait: 'sigilo' }, flaw: 'd-rencor', gear: ['Revólver de cañón largo', 'Gabardina encerada', 'Reliquia que zumba'], backstory: 'Cobra por traer a quien sea, menos al hombre que le vendió la reliquia. A ese lo quiere gratis.' },
  { id: 'ingeniera-abisal', name: 'Nora Lindqvist', role: 'Ingeniera abisal', accent: '#3FC7E8', traits: t(1, 3, -1, 0, 2), signature: { name: 'Oído de casco', description: 'Ventaja al diagnosticar averías.', trait: 'ingenio' }, flaw: 'd-temblor', gear: ['Linterna fría', 'Llave de compuertas', 'Escafandra abierta'], backstory: 'Fue la única que subió del turno de noche. Jura que algo golpeaba la compuerta usando su nombre.' },
  { id: 'inquisidor-reliquias', name: 'Fray Anselmo Ruiz', role: 'Inquisidor de reliquias', accent: '#D08A3E', traits: t(3, 2, 0, -1, 1), signature: { name: 'Fe de farol', description: 'Ventaja al resistir horrores.', trait: 'temple' }, flaw: 'd-orgullo', gear: ['Farol de plata', 'Cadena de reliquias', 'Breviario anotado'], backstory: 'Quemó durante años cosas que no entendía. Una le pidió clemencia con la voz de su hermano.' },
  { id: 'bardo-cronista', name: 'Mateo Ferrándiz', role: 'Bardo cronista', accent: '#C9873F', traits: t(0, 1, 2, -1, 3), signature: { name: 'Memoria de taberna', description: 'Ventaja al ganarse la confianza de la gente.', trait: 'empatia' }, flaw: 'd-curios', gear: ['Laúd remendado', 'Grimorio de coplas', 'Tintero sellado'], backstory: 'Escribe lo que oye en cada posada. Algunas canciones se han cumplido antes de que terminase de componerlas.' },
];

export function buildPregen(id: string, ownerId: string): Character {
  const p = PREGENS.find((x) => x.id === id);
  if (!p) throw new Error('Ese personaje no existe.');
  const flaw = QUIRKS.find((q) => q.id === p.flaw)!;
  return Character.parse({
    id: crypto.randomUUID(),
    ownerId,
    name: p.name,
    concept: `${p.role}. Equipo: ${p.gear.join(', ')}.`,
    backstory: p.backstory,
    traits: p.traits,
    quirks: [{ id: `v-${p.id}`, kind: 'virtud', ...p.signature }, flaw],
    portraitKey: `arq:${p.id}`,
  });
}
