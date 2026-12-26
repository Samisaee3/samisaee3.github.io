export interface SceneAnswer {
  sel?: string | number | null | string[];
  off?: Array<string | number>;
  wrongNow?: boolean;
  hint?: boolean;
  hintId?: string;
  order?: number[];
  marks?: Record<string, string> | string[];
  seen?: number;
}
/** Faces by speaker: l the manager, s the shop owner, p1–p3 clients. */
export const AV: Record<string, string>;
export const SC: Record<string, (scene: object, answer: SceneAnswer, done: boolean, step: object) => string>;
export function hudHTML(hud: Record<string, number> | undefined): string;
