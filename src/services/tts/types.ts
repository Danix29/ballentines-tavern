/** Petición de lectura, común a todas las capas (la futura voz offline Piper implementará el mismo contrato). */
export interface TtsRequest {
  text: string;
  /** Tono o ambientación de la escena (orienta a las voces expresivas). */
  style?: string;
  /** Palabras del texto original que ya se han leído (la capa siguiente continúa el resaltado desde ahí). */
  wordOffset?: number;
}

export interface TtsContext {
  /** La lectura fue detenida o sustituida: el proveedor debe abandonar sin efectos. */
  isStale: () => boolean;
  /** Audio listo: la interfaz pasa de "Preparando" a "Detener". */
  onPlaying: () => void;
}

export interface TtsProvider {
  readonly id: string;
  /** ¿Puede intentarse ahora? (ajustes, plataforma). */
  isAvailable(): boolean;
  /** Se llama de forma síncrona dentro del gesto del usuario, antes de cualquier espera (Safari). */
  prime?(): void;
  /** Resuelve al terminar (o al quedar en cola en motores sin evento de fin). Lanza si hay que pasar a la capa siguiente. */
  speak(req: TtsRequest, ctx: TtsContext): Promise<void>;
  stop(): void;
}
