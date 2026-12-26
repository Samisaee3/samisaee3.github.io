import { test } from "node:test";
import assert from "node:assert/strict";
import { cropBox, cropControls, cropFor } from "./crop.ts";

test("crop box: keeps the shape, stays inside the image, and the sliders read back what was saved", () => {
  for (const [image, ratio] of [[1.91, 1], [1, 9 / 16], [0.5625, 1.91], [1, 0.8]] as const)
    for (const zoom of [1, 1.7])
      for (const [cx, cy] of [[0, 0], [0.5, 0.5], [1, 0.25]] as const) {
        const b = cropBox(image, ratio, zoom, cx, cy);
        assert.ok(Math.abs((b.w * image) / b.h - ratio) < 0.01, `${image} ${ratio}: ${JSON.stringify(b)}`);
        assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= 1.0001 && b.y + b.h <= 1.0001);
        assert.ok(Math.abs(cropControls(b, image, ratio).zoom - zoom) < 0.01);
      }
});

test("crop lookup: only a crop made for that shape is used", () => {
  const box = { x: 0, y: 0, w: 1, h: 0.5 };
  assert.equal(cropFor({ "1.91:1": box }, 1.91), box);
  assert.equal(cropFor({ "1.91:1": box }, 1), null);
  assert.equal(cropFor(undefined, 1), null);
});
