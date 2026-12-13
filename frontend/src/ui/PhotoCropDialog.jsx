import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Minus, Plus } from "lucide-react";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

const OUT = 512; // the saved photo is OUT x OUT pixels
const MAX_ZOOM = 4;
const STEP = 12; // px moved by one arrow key press

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Lets the user pick which part of a photo shows in the round frame, then hands back
 * a square JPEG File. While `uploading` is true the dialog says so and cannot be closed.
 */
export const PhotoCropDialog = ({ file, uploading, onCancel, onSave }) => {
  const [src, setSrc] = useState(null);
  const stage = useRef(null);
  const img = useRef(null);
  const drag = useRef(null);
  // x, y: where the photo's top-left corner sits in the frame; zoom: 1 = the photo just covers the frame.
  const [view, setView] = useState(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSrc(url);
    setView(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const size = () => stage.current?.clientWidth ?? 0;
  const baseScale = () => size() / Math.min(img.current.naturalWidth, img.current.naturalHeight);

  /** Keeps the photo covering the whole frame. */
  const fit = (x, y, zoom) => {
    const s = size();
    const scale = baseScale() * zoom;
    const w = img.current.naturalWidth * scale;
    const h = img.current.naturalHeight * scale;
    return { x: clamp(x, s - w, 0), y: clamp(y, s - h, 0), zoom };
  };

  const onLoad = () => {
    const s = size();
    const scale = baseScale();
    setView({ x: (s - img.current.naturalWidth * scale) / 2, y: (s - img.current.naturalHeight * scale) / 2, zoom: 1 });
  };

  /** Zooms around the middle of the frame, so the centred part stays centred. */
  const zoomAround = (v, next) => {
    const zoom = clamp(next, 1, MAX_ZOOM);
    const c = size() / 2;
    const k = zoom / v.zoom;
    return fit(c - (c - v.x) * k, c - (c - v.y) * k, zoom);
  };
  const zoomTo = (next) => setView((v) => (v ? zoomAround(v, next) : v));

  // The wheel listener must not be passive, or the page scrolls while zooming.
  useEffect(() => {
    const el = stage.current;
    if (!el || !view) return;
    const onWheel = (e) => {
      if (uploading) return;
      e.preventDefault();
      setView((v) => zoomAround(v, v.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [Boolean(view), uploading]); // eslint-disable-line react-hooks/exhaustive-deps

  const onPointerDown = (e) => {
    if (!view || uploading) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, px: e.clientX, py: e.clientY, x: view.x, y: view.y };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    setView((v) => fit(d.x + e.clientX - d.px, d.y + e.clientY - d.py, v.zoom));
  };
  const onPointerUp = (e) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  const onKeyDown = (e) => {
    if (!view || uploading) return;
    const move = { ArrowLeft: [STEP, 0], ArrowRight: [-STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] }[e.key];
    if (move) {
      e.preventDefault();
      setView((v) => fit(v.x + move[0], v.y + move[1], v.zoom));
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomTo(view.zoom + 0.1);
    } else if (e.key === "-") {
      e.preventDefault();
      zoomTo(view.zoom - 0.1);
    }
  };

  const save = () => {
    if (uploading) return;
    const scale = baseScale() * view.zoom;
    const side = size() / scale;
    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext("2d");
    // A JPEG has no transparency: fill behind a see-through PNG with the page's surface colour.
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--sz-color-surface").trim() || "white";
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img.current, -view.x / scale, -view.y / scale, side, side, 0, 0, OUT, OUT);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const name = `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`;
        onSave(new File([blob], name, { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.9
    );
  };

  const scale = view && img.current ? baseScale() * view.zoom : 1;

  return (
    <Dialog open={Boolean(file)} onClose={uploading ? () => {} : onCancel} title="Fit your photo">
      <div className="flex flex-col items-center gap-5">
        <p className="text-label text-muted self-start">Drag the photo to choose what shows in the circle. Zoom in to show less of it.</p>

        <div
          ref={stage}
          role="group"
          tabIndex={0}
          aria-label="Photo position. Use the arrow keys to move the photo, and plus or minus to zoom."
          className={`crop-stage relative w-full max-w-80 aspect-square overflow-hidden rounded-inner bg-slot touch-none select-none ${view && !uploading ? "cursor-grab active:cursor-grabbing" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        >
          {src && (
            <img
              ref={img}
              src={src}
              alt=""
              draggable={false}
              onLoad={onLoad}
              className="absolute top-0 left-0 max-w-none origin-top-left"
              style={view ? { transform: `translate(${view.x}px, ${view.y}px) scale(${scale})` } : { visibility: "hidden" }}
            />
          )}
          <span className="crop-stage__mask" aria-hidden="true" />
          {uploading && (
            <span role="status" className="absolute inset-0 grid place-items-center bg-inverse/70 text-on-inverse">
              <span className="flex flex-col items-center gap-2 font-bold">
                <Icon as={LoaderCircle} size={32} className="motion-safe:animate-spin" />
                Uploading your photo…
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 w-full max-w-80">
          <button type="button" className="icon-btn icon-btn--plain size-9" aria-label="Zoom out" disabled={!view || uploading || view.zoom <= 1} onClick={() => zoomTo(view.zoom - 0.25)}>
            <Icon as={Minus} size={16} />
          </button>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={view?.zoom ?? 1}
            disabled={!view || uploading}
            onChange={(e) => zoomTo(Number(e.target.value))}
            aria-label="Zoom"
            className="range flex-1"
          />
          <button type="button" className="icon-btn icon-btn--plain size-9" aria-label="Zoom in" disabled={!view || uploading || view.zoom >= MAX_ZOOM} onClick={() => zoomTo(view.zoom + 0.25)}>
            <Icon as={Plus} size={16} />
          </button>
        </div>

        <div className="flex flex-wrap justify-end gap-3 w-full">
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={uploading}>Cancel</button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={!view} aria-busy={uploading}>
            {uploading ? "Uploading…" : "Save photo"}
          </button>
        </div>
      </div>
    </Dialog>
  );
};
