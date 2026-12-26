"use client";
// Crop an image for each shape Meta's placements use (Ads Manager's crop step). The original stays untouched: only the
// box is saved, in creative.media[].crops. Added in this fork, 2026-12-25.

import { useState } from "react";
import { CROP_RATIOS, cropBox, cropControls, cropStyle, type CropRatio } from "@/lib/meta/create/crop";
import type { MetaMediaRef } from "@/lib/meta/create/engine";
import { MButton, MDialog, MTabs } from "../ui/primitives";

export function CropDialog({ src, width, height, crops, onSave, onClose }: { src: string; width: number; height: number; crops: MetaMediaRef["crops"]; onSave: (c: MetaMediaRef["crops"]) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<NonNullable<MetaMediaRef["crops"]>>(crops ?? {});
  const [tab, setTab] = useState<CropRatio>("1:1");
  const image = width / height;
  const r = CROP_RATIOS.find((x) => x.id === tab)!;
  const c = draft[tab] ? cropControls(draft[tab], image, r.value) : { zoom: 1, cx: 0.5, cy: 0.5 };
  const box = draft[tab] ?? cropBox(image, r.value, 1, 0.5, 0.5);
  const set = (p: Partial<typeof c>) => {
    const n = { ...c, ...p };
    setDraft({ ...draft, [tab]: cropBox(image, r.value, n.zoom, n.cx, n.cy) });
  };
  const slider = (label: string, value: number, min: number, max: number, on: (v: number) => void, disabled = false) => (
    <label className="grid grid-cols-[6.5rem_1fr] items-center gap-3 text-[13px]">
      {label}
      <input type="range" min={min} max={max} step={0.01} value={value} disabled={disabled} onChange={(e) => on(Number(e.target.value))} className="w-full accent-(--m-blue) disabled:opacity-40" />
    </label>
  );
  return (
    <MDialog
      open
      onClose={onClose}
      title="Crop image"
      width="max-w-xl"
      footer={
        <>
          <MButton onClick={onClose}>Cancel</MButton>
          <MButton variant="primary" onClick={() => (onSave(Object.keys(draft).length ? draft : undefined), onClose())}>
            Save crops
          </MButton>
        </>
      }
    >
      <div className="space-y-4">
        <MTabs value={tab} onChange={setTab} tabs={CROP_RATIOS.map((x) => ({ id: x.id, label: x.id }))} />
        <p className="text-[12px] text-(--m-ink-3)">
          {r.label}. Used in: {r.used}.
        </p>
        <div className="flex h-72 items-center justify-center rounded-md bg-(--m-card-2)">
          <div className="relative overflow-hidden" style={{ aspectRatio: String(r.value), ...(r.value >= 1.3 ? { width: "90%" } : { height: "95%" }) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="Cropped preview" style={cropStyle(box)} />
          </div>
        </div>
        {slider("Zoom", c.zoom, 1, 3, (zoom) => set({ zoom }))}
        {slider("Left to right", c.cx, 0, 1, (cx) => set({ cx }), box.w > 0.999)}
        {slider("Top to bottom", c.cy, 0, 1, (cy) => set({ cy }), box.h > 0.999)}
        <MButton
          size="sm"
          variant="link"
          disabled={!draft[tab]}
          onClick={() => {
            const next = { ...draft };
            delete next[tab];
            setDraft(next);
          }}
        >
          Use the automatic crop for {tab}
        </MButton>
      </div>
    </MDialog>
  );
}
