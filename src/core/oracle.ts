/** Tablas aleatorias para improvisar sin conexión y sin gastar clave. */
const list = (s: string) => s.split('|');

export const TABLES = {
  'Nombre de personaje': list('Alba Ferrán|Bruno Oslar|Cira Valmonte|Dario el Cojo|Elin Marest|Fadrique Solís|Gema Ortiga|Hernán Cuervo|Ilda Roque|Jonás Brea|Leire Tizón|Mauro Vidriales|Nuria la Callada|Odón Pardo|Petra Salmuera|Quim Rasgado|Rocío Ascua|Silas Morante|Tadea Niebla|Ubaldo Ferro'),
  'Nombre de taberna': list('El Ciervo Tuerto|La Jarra Hundida|El Farol de Sal|La Última Ronda|El Gato y la Horca|La Barrica Muda|El Ancla Rota|La Vela Negra|El Jabalí Dormido|La Posada del Eco|El Cuervo Sediento|La Chimenea Vieja'),
  'Complicación': list('Alguien reconoce a uno del grupo y no se alegra|La luz se apaga justo ahora|El pago prometido resulta ser falso|Llega la guardia haciendo preguntas|Un aliado tiene que elegir bando|El camino de vuelta ya no está libre|Aparece un tercero que quiere lo mismo|Alguien ha mentido sobre el plazo|Un objeto importante ha desaparecido|El tiempo empeora de golpe|Un inocente queda en medio|La pista conduce a alguien querido'),
  'Botín': list('Una llave sin cerradura conocida|Tres monedas de un reino que ya no existe|Una carta sellada dirigida a otra persona|Un anillo demasiado pequeño para cualquiera|Un mapa con una zona raspada|Un frasco que huele a lluvia|Una brújula que señala a una persona|Un cuaderno de deudas lleno de nombres|Un colmillo tallado|Una vela que no se consume'),
  'Rumor': list('El molinero lleva tres noches sin moler y sin salir|Pagan el doble por quien sepa nadar de noche|La campana sonó y nadie la tocó|El recaudador viaja con un cofre vacío|Dicen que el pozo viejo devuelve las voces|Han visto al difunto comprando pan|El capitán busca tripulación que no pregunte|La viuda ha vendido todos sus espejos'),
  'Ambiente': list('Huele a leña húmeda y alguien afina un laúd|Silencio tenso: todos miran la puerta|Risas demasiado altas en la mesa del fondo|El viento golpea los postigos con ritmo|Un perro no deja de gruñir al sótano|La sala está llena de viajeros empapados|Solo quedan las brasas y el tabernero cuenta monedas|Una canción que nadie admite haber empezado'),
  '¿Sí o no?': list('Sí, y además algo os favorece|Sí|Sí, pero con un precio|No, pero hay otra vía|No|No, y además algo se tuerce'),
} as const;

export type TableName = keyof typeof TABLES;
export const TABLE_NAMES = Object.keys(TABLES) as TableName[];

export const tableRows = (raw: string): string[] => raw.split('\n').map((r) => r.trim().slice(0, 200)).filter(Boolean).slice(0, 200);
export const pickRow = (rows: readonly string[], random: () => number = Math.random): string => rows[Math.min(rows.length - 1, Math.floor(random() * rows.length))] ?? '';
export const rollTable = (name: TableName, random: () => number = Math.random): string => pickRow(TABLES[name], random);
