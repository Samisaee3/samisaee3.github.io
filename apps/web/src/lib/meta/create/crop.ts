import type { MetaMediaRef } from "./engine";

/** Fractions (0 to 1) of the original image. */
export interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type CropRatio = keyof NonNullable<MetaMediaRef["crops"]>;
export const CROP_RATIOS: Array<{ id: CropRatio; value: number; label: string; used: string }> = [
  { id: "1:1", value: 1, label: "Square 1:1", used: "Feeds, carousels" },
  { id: "4:5", value: 0.8, label: "Vertical 4:5", used: "Mobile feeds" },
  { id: "9:16", value: 9 / 16, label: "Full screen 9:16", used: "Stories, Status, Reels" },
  { id: "1.91:1", value: 1.91, label: "Horizontal 1.91:1", used: "Right column, search results, apps and sites" },
];

const r4 = (n: number) => Math.round(n * 10_000) / 10_000;

/** The box of a given shape inside an image. zoom 1 = as large as fits; cx and cy (0 to 1) place it in the free space. */
export function cropBox(image: number, ratio: number, zoom: number, cx: number, cy: number): CropBox {
  const z = Math.max(1, zoom);
  const w = Math.min(1, ratio / image) / z;
  const h = Math.min(1, image / ratio) / z;
  return { x: r4((1 - w) * cx), y: r4((1 - h) * cy), w: r4(w), h: r4(h) };
}

/** Back from a saved box to the sliders. */
export function cropControls(box: CropBox, image: number, ratio: number): { zoom: number; cx: number; cy: number } {
  const zoom = Math.max(1, Math.min(1, ratio / image) / box.w);
  const place = (start: number, size: number) => (size >= 0.9999 ? 0.5 : Math.min(1, Math.max(0, start / (1 - size))));
  return { zoom, cx: place(box.x, box.w), cy: place(box.y, box.h) };
}

/** The saved crop made for this shape, if there is one. */
export function cropFor(crops: MetaMediaRef["crops"], aspect: number): CropBox | null {
  const r = CROP_RATIOS.find((x) => Math.abs(x.value - aspect) < 0.03);
  return (r && crops?.[r.id]) ?? null;
}

/** Style that shows only the box, filling its container. */
export const cropStyle = (c: CropBox) => ({ position: "absolute" as const, width: `${100 / c.w}%`, height: `${100 / c.h}%`, left: `${(-c.x / c.w) * 100}%`, top: `${(-c.y / c.h) * 100}%`, maxWidth: "none" });
