export const FIRESIDE_QUESTIONS = [
  '¿Qué te quita el sueño por las noches?',
  '¿A quién echas de menos hoy, y por qué?',
  '¿Qué promesa hiciste y aún no has cumplido?',
  '¿Qué harías distinto si pudieras volver a un día de tu pasado?',
  '¿Cuál es la mentira que más te cuesta sostener?',
  '¿Qué es lo primero que perdonarías a alguien de esta mesa?',
  '¿De qué te avergüenzas y nadie sabe?',
  '¿Qué te hizo confiar en la última persona en la que confiaste?',
  '¿Qué lugar llamarías hogar, aunque ya no exista?',
  '¿Qué miedo reconoces en los demás porque es el tuyo?',
  '¿Qué darías por una segunda oportunidad?',
  '¿Qué recuerdo guardas que preferirías olvidar?',
  '¿A quién admiras en secreto del grupo?',
  '¿Qué decisión te define más de lo que quisieras?',
  '¿Qué deseas de verdad cuando nadie te mira?',
  '¿Qué es lo más amable que alguien ha hecho por ti?',
] as const;

/** n preguntas distintas, deterministas por semilla (misma mesa → mismas preguntas esa noche). */
export function pickQuestions(seed: string, n = 3): string[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const idx: number[] = [];
  while (idx.length < Math.min(n, FIRESIDE_QUESTIONS.length)) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const i = h % FIRESIDE_QUESTIONS.length;
    if (!idx.includes(i)) idx.push(i);
  }
  return idx.map((i) => FIRESIDE_QUESTIONS[i] as string);
}
