"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PAPER = "#faf7f2";

const CORNER_CURSOR = {
  nw: "nwse-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  se: "nwse-resize",
};

function drawStrokeBasic(ctx, points, opts) {
  if (points.length < 2) return;
  const {
    color,
    width,
    isErase,
    penStyle = "pen",
  } = opts;
  ctx.save();
  if (isErase) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "rgba(0,0,0,1)";
    ctx.lineWidth = width * 1.15;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const drawPath = (lineWidth, alpha, ox = 0, oy = 0) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(points[0].x + ox, points[0].y + oy);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x + ox, points[i].y + oy);
    }
    ctx.stroke();
  };

  switch (penStyle) {
    case "marker":
      ctx.globalCompositeOperation = "source-over";
      drawPath(width * 2, 0.38);
      drawPath(width * 1.2, 0.22);
      break;
    case "pencil":
      ctx.globalCompositeOperation = "source-over";
      for (let pass = 0; pass < 4; pass++) {
        const ox = Math.sin(pass * 1.7) * (width * 0.08);
        const oy = Math.cos(pass * 2.1) * (width * 0.08);
        drawPath(width * 0.42, 0.18 + pass * 0.12, ox, oy);
      }
      drawPath(width * 0.55, 0.55, 0, 0);
      break;
    case "crayon":
      ctx.globalCompositeOperation = "source-over";
      for (let k = -2; k <= 2; k++) {
        const ox = k * (width * 0.06);
        drawPath(width * 0.95, 0.28, ox, 0);
      }
      drawPath(width * 1, 0.75, 0, 0);
      break;
    default:
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.stroke();
  }
  ctx.restore();
}

function getSourceBase(el, img) {
  if (!img?.naturalWidth) return { sx: 0, sy: 0, sw: 1, sh: 1 };
  if (el.sourceCrop) return { ...el.sourceCrop };
  return { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight };
}

function drawImageElement(ctx, el, img) {
  if (!img?.naturalWidth) return;
  const base = getSourceBase(el, img);
  ctx.save();
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  ctx.translate(cx, cy);
  if (el.flipX) ctx.scale(-1, 1);
  if (el.flipY) ctx.scale(1, -1);
  ctx.translate(-cx, -cy);
  ctx.drawImage(
    img,
    base.sx,
    base.sy,
    base.sw,
    base.sh,
    el.x,
    el.y,
    el.w,
    el.h,
  );
  ctx.restore();
}

function isInk(el) {
  return el.type === "stroke" || el.type === "erase";
}

function redrawBase(ctx, cssW, cssH, elements, draftBase, imageMap) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  const thinLine = 1 / (window.devicePixelRatio || 1);
  ctx.strokeStyle = "rgba(47, 76, 89, 0.06)";
  ctx.lineWidth = thinLine;
  const step = 24 * (window.devicePixelRatio || 1);
  for (let x = 0; x < ctx.canvas.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ctx.canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < ctx.canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ctx.canvas.width, y);
    ctx.stroke();
  }

  const scaleX = ctx.canvas.width / cssW;
  const scaleY = ctx.canvas.height / cssH;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  for (const el of elements) {
    if (isInk(el)) continue;
    if (el.type === "image") {
      const img = imageMap.get(el.src);
      drawImageElement(ctx, el, img);
    } else if (el.type === "text") {
      ctx.save();
      ctx.font = `${el.fontSize}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillStyle = el.color;
      ctx.textBaseline = "top";
      ctx.fillText(el.text, el.x, el.y);
      ctx.restore();
    } else if (el.type === "shape") {
      ctx.save();
      ctx.strokeStyle = el.strokeColor || "#1e293b";
      ctx.lineWidth = el.lineWidth || 3;
      if (el.shape === "line") {
        ctx.beginPath();
        ctx.moveTo(el.x1, el.y1);
        ctx.lineTo(el.x2, el.y2);
        ctx.stroke();
      } else if (el.shape === "rect") {
        ctx.beginPath();
        ctx.rect(el.x, el.y, el.w, el.h);
        if (el.fillColor) {
          ctx.fillStyle = el.fillColor;
          ctx.fill();
        }
        ctx.stroke();
      } else if (el.shape === "ellipse") {
        ctx.beginPath();
        ctx.ellipse(el.cx, el.cy, el.rx, el.ry, 0, 0, Math.PI * 2);
        if (el.fillColor) {
          ctx.fillStyle = el.fillColor;
          ctx.fill();
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  if (draftBase?.type === "shape") {
    ctx.save();
    ctx.strokeStyle = draftBase.strokeColor || "#1e293b";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = draftBase.lineWidth || 3;
    if (draftBase.shape === "line") {
      ctx.beginPath();
      ctx.moveTo(draftBase.x1, draftBase.y1);
      ctx.lineTo(draftBase.x2, draftBase.y2);
      ctx.stroke();
    } else if (draftBase.shape === "rect") {
      ctx.strokeRect(draftBase.x, draftBase.y, draftBase.w, draftBase.h);
    } else if (draftBase.shape === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(
        draftBase.cx,
        draftBase.cy,
        draftBase.rx,
        draftBase.ry,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

function redrawInk(ctx, cssW, cssH, elements, draftInk) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  const scaleX = ctx.canvas.width / cssW;
  const scaleY = ctx.canvas.height / cssH;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  for (const el of elements) {
    if (!isInk(el)) continue;
    if (el.type === "stroke") {
      drawStrokeBasic(ctx, el.points, {
        color: el.color,
        width: el.width,
        penStyle: el.penStyle || "pen",
        isErase: false,
      });
    } else if (el.type === "erase") {
      drawStrokeBasic(ctx, el.points, {
        width: el.width,
        isErase: true,
      });
    }
  }

  if (draftInk) {
    if (draftInk.type === "stroke") {
      drawStrokeBasic(ctx, draftInk.points, {
        color: draftInk.color,
        width: draftInk.width,
        penStyle: draftInk.penStyle || "pen",
        isErase: false,
      });
    } else if (draftInk.type === "erase") {
      drawStrokeBasic(ctx, draftInk.points, {
        width: draftInk.width,
        isErase: true,
      });
    }
  }
}

function clientPoint(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function hitImageIndex(elements, p) {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.type !== "image") continue;
    if (
      p.x >= el.x &&
      p.y >= el.y &&
      p.x <= el.x + el.w &&
      p.y <= el.y + el.h
    ) {
      return i;
    }
  }
  return -1;
}

function resizeWithCorner(orig, corner, px, py) {
  const { x, y, w, h } = orig;
  const fixed = {
    se: [x, y],
    ne: [x, y + h],
    sw: [x + w, y],
    nw: [x + w, y + h],
  }[corner];
  const fx = fixed[0];
  const fy = fixed[1];
  return {
    x: Math.min(px, fx),
    y: Math.min(py, fy),
    w: Math.max(20, Math.abs(px - fx)),
    h: Math.max(20, Math.abs(py - fy)),
  };
}

function IconBtn({ title, onClick, children, active }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex h-8 w-8 items-center justify-center rounded-md border text-[#2f4c59] shadow-sm transition hover:bg-white/90 ${
        active
          ? "border-[#3d8bfd] bg-[#e8f2ff]"
          : "border-[#2f4c59]/20 bg-white/80"
      }`}
    >
      {children}
    </button>
  );
}

export default function PageCanvas({
  elements,
  onCommit,
  tool,
  color,
  strokeWidth,
  eraserWidth,
  penStyle,
  className = "",
  selectedImageId,
  onSelectedImageId,
  onManipulateStart,
  onManipulateEnd,
}) {
  const wrapRef = useRef(null);
  const baseCanvasRef = useRef(null);
  const inkCanvasRef = useRef(null);
  const draftRef = useRef(null);
  const imageMapRef = useRef(new Map());
  const dragRef = useRef(null);
  const cropDragRef = useRef(null);

  const [imageEpoch, setImageEpoch] = useState(0);
  const [cssSize, setCssSize] = useState({ w: 1, h: 1 });
  const [draft, setDraft] = useState(null);
  const [cropMode, setCropMode] = useState(false);
  const [cropRel, setCropRel] = useState({ rx: 0, ry: 0, rw: 1, rh: 1 });

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    const map = imageMapRef.current;
    for (const el of elements) {
      if (el.type !== "image" || !el.src) continue;
      if (!map.has(el.src)) {
        const img = new Image();
        img.onload = () => setImageEpoch((n) => n + 1);
        img.src = el.src;
        map.set(el.src, img);
      }
    }
  }, [elements]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0].contentRect;
      setCssSize({ w: cr.width, h: cr.height });
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const paintBoth = useCallback(() => {
    const baseCanvas = baseCanvasRef.current;
    const inkCanvas = inkCanvasRef.current;
    if (!baseCanvas || !inkCanvas || cssSize.w < 2 || cssSize.h < 2) return;
    const dpr = window.devicePixelRatio || 1;
    const bw = Math.floor(cssSize.w * dpr);
    const bh = Math.floor(cssSize.h * dpr);
    baseCanvas.width = bw;
    baseCanvas.height = bh;
    inkCanvas.width = bw;
    inkCanvas.height = bh;

    const d = draftRef.current;
    let draftBase = null;
    let draftInk = null;
    if (d?.type === "shape") draftBase = d;
    else if (d?.type === "stroke" || d?.type === "erase") draftInk = d;

    const bctx = baseCanvas.getContext("2d");
    redrawBase(bctx, cssSize.w, cssSize.h, elements, draftBase, imageMapRef.current);

    const ictx = inkCanvas.getContext("2d");
    redrawInk(ictx, cssSize.w, cssSize.h, elements, draftInk);
  }, [elements, cssSize, draft, imageEpoch]);

  useEffect(() => {
    paintBoth();
  }, [paintBoth]);

  const patchImage = useCallback(
    (id, patch, silent = false) => {
      onCommit(
        (els) =>
          els.map((e) =>
            e.id === id && e.type === "image" ? { ...e, ...patch } : e,
          ),
        { silent },
      );
    },
    [onCommit],
  );

  const applyCropFromRel = useCallback(
    (id) => {
      const el = elements.find((e) => e.id === id && e.type === "image");
      const img = el ? imageMapRef.current.get(el.src) : null;
      if (!el || !img?.naturalWidth) return;
      const src = getSourceBase(el, img);
      const nx0 = src.sx + cropRel.rx * src.sw;
      const ny0 = src.sy + cropRel.ry * src.sh;
      const nw0 = cropRel.rw * src.sw;
      const nh0 = cropRel.rh * src.sh;
      patchImage(
        id,
        {
          sourceCrop: {
            sx: Math.max(0, Math.min(img.naturalWidth - 1, nx0)),
            sy: Math.max(0, Math.min(img.naturalHeight - 1, ny0)),
            sw: Math.max(1, Math.min(img.naturalWidth, nw0)),
            sh: Math.max(1, Math.min(img.naturalHeight, nh0)),
          },
        },
        false,
      );
      setCropMode(false);
    },
    [elements, cropRel, patchImage],
  );

  const commitDraft = useCallback(
    (finalDraft) => {
      if (!finalDraft) return;
      if (finalDraft.type === "stroke" && finalDraft.points.length > 1) {
        onCommit((els) => [
          ...els,
          {
            id: crypto.randomUUID(),
            type: "stroke",
            color: finalDraft.color,
            width: finalDraft.width,
            penStyle: finalDraft.penStyle || "pen",
            points: finalDraft.points,
          },
        ]);
      } else if (finalDraft.type === "erase" && finalDraft.points.length > 1) {
        onCommit((els) => [
          ...els,
          {
            id: crypto.randomUUID(),
            type: "erase",
            width: finalDraft.width,
            points: finalDraft.points,
          },
        ]);
      } else if (finalDraft.type === "shape") {
        const { shape, x1, y1, x2, y2, x, y, w, h, cx, cy, rx, ry } =
          finalDraft;
        if (shape === "line" && (x1 !== x2 || y1 !== y2)) {
          onCommit((els) => [
            ...els,
            {
              id: crypto.randomUUID(),
              type: "shape",
              shape: "line",
              x1,
              y1,
              x2,
              y2,
              strokeColor: color,
              lineWidth: strokeWidth,
            },
          ]);
        } else if (shape === "rect" && Math.abs(w) > 2 && Math.abs(h) > 2) {
          onCommit((els) => [
            ...els,
            {
              id: crypto.randomUUID(),
              type: "shape",
              shape: "rect",
              x: w < 0 ? x + w : x,
              y: h < 0 ? y + h : y,
              w: Math.abs(w),
              h: Math.abs(h),
              strokeColor: color,
              lineWidth: strokeWidth,
              fillColor: null,
            },
          ]);
        } else if (shape === "ellipse" && rx > 2 && ry > 2) {
          onCommit((els) => [
            ...els,
            {
              id: crypto.randomUUID(),
              type: "shape",
              shape: "ellipse",
              cx,
              cy,
              rx,
              ry,
              strokeColor: color,
              lineWidth: strokeWidth,
              fillColor: null,
            },
          ]);
        }
      }
      draftRef.current = null;
      setDraft(null);
    },
    [onCommit, color, strokeWidth],
  );

  const selectedEl =
    selectedImageId &&
    elements.find((e) => e.id === selectedImageId && e.type === "image");

  const beginSelectDrag = (e, el, mode, corner) => {
    const canvas = inkCanvasRef.current;
    if (canvas) canvas.setPointerCapture(e.pointerId);
    onManipulateStart?.();
    if (mode === "move") {
      const p = clientPoint(canvas, e);
      dragRef.current = {
        kind: "move",
        id: el.id,
        offset: { x: p.x - el.x, y: p.y - el.y },
      };
    } else {
      dragRef.current = {
        kind: "resize",
        id: el.id,
        corner,
        orig: { x: el.x, y: el.y, w: el.w, h: el.h },
      };
    }
  };

  const onPointerDown = (e) => {
    if (tool === "text") return;
    if (cropMode && selectedEl) return;
    const canvas = inkCanvasRef.current;
    if (!canvas) return;

    if (tool === "select") {
      const p = clientPoint(canvas, e);
      const hs = 11;

      if (selectedEl) {
        const corners = [
          { id: "nw", x: selectedEl.x, y: selectedEl.y },
          { id: "ne", x: selectedEl.x + selectedEl.w, y: selectedEl.y },
          { id: "sw", x: selectedEl.x, y: selectedEl.y + selectedEl.h },
          {
            id: "se",
            x: selectedEl.x + selectedEl.w,
            y: selectedEl.y + selectedEl.h,
          },
        ];
        for (const c of corners) {
          if (Math.abs(p.x - c.x) <= hs && Math.abs(p.y - c.y) <= hs) {
            beginSelectDrag(e, selectedEl, "resize", c.id);
            return;
          }
        }
        if (
          p.x >= selectedEl.x &&
          p.y >= selectedEl.y &&
          p.x <= selectedEl.x + selectedEl.w &&
          p.y <= selectedEl.y + selectedEl.h
        ) {
          beginSelectDrag(e, selectedEl, "move");
          return;
        }
      }

      const idx = hitImageIndex(elements, p);
      if (idx < 0) {
        onSelectedImageId?.(null);
        return;
      }
      const el = elements[idx];
      onSelectedImageId?.(el.id);
      beginSelectDrag(e, el, "move");
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    const p = clientPoint(canvas, e);

    if (tool === "pen") {
      const d = {
        type: "stroke",
        color,
        width: strokeWidth,
        penStyle: penStyle || "pen",
        points: [p],
      };
      draftRef.current = d;
      setDraft(d);
    } else if (tool === "eraser") {
      const d = {
        type: "erase",
        width: eraserWidth,
        points: [p],
      };
      draftRef.current = d;
      setDraft(d);
    } else if (tool === "line") {
      const d = {
        type: "shape",
        shape: "line",
        x1: p.x,
        y1: p.y,
        x2: p.x,
        y2: p.y,
        strokeColor: color,
        lineWidth: strokeWidth,
      };
      draftRef.current = d;
      setDraft(d);
    } else if (tool === "rect") {
      const d = {
        type: "shape",
        shape: "rect",
        x: p.x,
        y: p.y,
        w: 0,
        h: 0,
        strokeColor: color,
        lineWidth: strokeWidth,
      };
      draftRef.current = d;
      setDraft(d);
    } else if (tool === "ellipse") {
      const d = {
        type: "shape",
        shape: "ellipse",
        startX: p.x,
        startY: p.y,
        cx: p.x,
        cy: p.y,
        rx: 0,
        ry: 0,
        strokeColor: color,
        lineWidth: strokeWidth,
      };
      draftRef.current = d;
      setDraft(d);
    }
  };

  const onPointerMove = (e) => {
    const dg = dragRef.current;
    const canvas = inkCanvasRef.current;
    if (dg && tool === "select" && !cropMode && canvas) {
      const p = clientPoint(canvas, e);
      if (dg.kind === "move") {
        patchImage(
          dg.id,
          { x: p.x - dg.offset.x, y: p.y - dg.offset.y },
          true,
        );
      } else if (dg.kind === "resize") {
        const next = resizeWithCorner(dg.orig, dg.corner, p.x, p.y);
        patchImage(dg.id, next, true);
      }
      return;
    }

    const cur = draftRef.current;
    if (!canvas || !cur) return;
    const p = clientPoint(canvas, e);

    if (cur.type === "stroke" || cur.type === "erase") {
      const next = { ...cur, points: [...cur.points, p] };
      draftRef.current = next;
      setDraft(next);
    } else if (cur.type === "shape") {
      if (cur.shape === "line") {
        const next = { ...cur, x2: p.x, y2: p.y };
        draftRef.current = next;
        setDraft(next);
      } else if (cur.shape === "rect") {
        const next = { ...cur, w: p.x - cur.x, h: p.y - cur.y };
        draftRef.current = next;
        setDraft(next);
      } else if (cur.shape === "ellipse") {
        const dx = p.x - cur.startX;
        const dy = p.y - cur.startY;
        const next = {
          ...cur,
          cx: cur.startX + dx / 2,
          cy: cur.startY + dy / 2,
          rx: Math.abs(dx) / 2,
          ry: Math.abs(dy) / 2,
        };
        draftRef.current = next;
        setDraft(next);
      }
    }
  };

  const onPointerUp = (e) => {
    const canvas = inkCanvasRef.current;
    if (canvas?.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    if (dragRef.current && tool === "select") {
      dragRef.current = null;
      onManipulateEnd?.();
      return;
    }
    commitDraft(draftRef.current);
  };

  const onClickText = (e) => {
    if (tool !== "text") return;
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    const p = clientPoint(canvas, e);
    const text = window.prompt("テキストを入力", "メモ");
    if (text == null || text === "") return;
    onCommit((els) => [
      ...els,
      {
        id: crypto.randomUUID(),
        type: "text",
        x: p.x,
        y: p.y,
        text,
        fontSize: Math.max(14, strokeWidth * 3),
        color,
      },
    ]);
  };

  const showChrome = tool === "select" && selectedEl;
  const faintChrome = tool !== "select" && selectedEl;

  const cursorClass =
    tool === "text"
      ? "cursor-text"
      : tool === "select"
        ? "cursor-default"
        : tool === "eraser"
          ? "cursor-cell"
          : "cursor-crosshair";

  const startCropEdit = () => {
    if (!selectedEl) return;
    setCropRel({ rx: 0, ry: 0, rw: 1, rh: 1 });
    setCropMode(true);
  };

  const onCropPointerDown = (e, corner) => {
    e.stopPropagation();
    cropDragRef.current = {
      corner,
      sx: e.clientX,
      sy: e.clientY,
      rel: { ...cropRel },
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onCropPointerMove = (e) => {
    const c = cropDragRef.current;
    if (!c || !selectedEl) return;
    const dx = (e.clientX - c.sx) / selectedEl.w;
    const dy = (e.clientY - c.sy) / selectedEl.h;
    let { rx, ry, rw, rh } = c.rel;
    if (c.corner === "se") {
      rw = Math.max(0.08, Math.min(1 - rx, c.rel.rw + dx));
      rh = Math.max(0.08, Math.min(1 - ry, c.rel.rh + dy));
    } else if (c.corner === "nw") {
      const nrx = Math.max(
        0,
        Math.min(c.rel.rx + c.rel.rw - 0.08, c.rel.rx + dx),
      );
      const nry = Math.max(
        0,
        Math.min(c.rel.ry + c.rel.rh - 0.08, c.rel.ry + dy),
      );
      rw = c.rel.rw + (c.rel.rx - nrx);
      rh = c.rel.rh + (c.rel.ry - nry);
      rx = nrx;
      ry = nry;
    }
    setCropRel({ rx, ry, rw, rh });
  };

  const onCropPointerUp = (e) => {
    cropDragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`relative min-h-[320px] w-full flex-1 overflow-hidden rounded-sm shadow-inner ${className}`}
    >
      <canvas
        ref={baseCanvasRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      />
      <canvas
        ref={inkCanvasRef}
        className={`absolute inset-0 z-[1] h-full w-full touch-none ${cursorClass}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClickText}
      />

      {selectedEl && (showChrome || faintChrome) && (
        <div
          className={`pointer-events-none absolute z-10 rounded-sm border-2 border-dashed border-[#3d8bfd] ${
            faintChrome ? "opacity-35" : ""
          }`}
          style={{
            left: selectedEl.x,
            top: selectedEl.y,
            width: selectedEl.w,
            height: selectedEl.h,
          }}
        />
      )}

      {showChrome && selectedEl && !cropMode && (
        <>
          {["nw", "ne", "sw", "se"].map((h) => {
            const hx =
              h.includes("e") ? selectedEl.x + selectedEl.w : selectedEl.x;
            const hy =
              h.includes("s") ? selectedEl.y + selectedEl.h : selectedEl.y;
            return (
              <div
                key={h}
                role="presentation"
                className="absolute z-20 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-[#3d8bfd] bg-white shadow"
                style={{
                  left: hx,
                  top: hy,
                  pointerEvents: "auto",
                  cursor: CORNER_CURSOR[h],
                }}
                onPointerDown={(ev) => {
                  ev.stopPropagation();
                  beginSelectDrag(ev, selectedEl, "resize", h);
                }}
              />
            );
          })}

          <div
            className="absolute z-30 flex flex-wrap gap-1 rounded-lg border border-[#2f4c59]/12 bg-white/95 p-1.5 shadow-md backdrop-blur-sm"
            style={{
              left: Math.min(selectedEl.x, Math.max(8, cssSize.w - 200)),
              top: Math.max(8, selectedEl.y - 46),
              pointerEvents: "auto",
            }}
          >
            <IconBtn
              title="左右反転"
              onClick={() =>
                patchImage(selectedEl.id, { flipX: !selectedEl.flipX })
              }
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 3h5v5M4 21h5v-5M8 3H3v5m13 13h5v-5" />
                <path d="M12 7v10M8 11H4m12 0h4" />
              </svg>
            </IconBtn>
            <IconBtn
              title="上下反転"
              onClick={() =>
                patchImage(selectedEl.id, { flipY: !selectedEl.flipY })
              }
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 8v5h5M21 16v-5h-5M3 16v5h5M21 8V3h-5" />
                <path d="M7 12h10M11 8v-4m0 12v4" />
              </svg>
            </IconBtn>
            <IconBtn title="トリミング" active={cropMode} onClick={startCropEdit}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 3H3v3M18 21h3v-3M21 6V3h-3M3 18v3h3" />
                <rect x="8" y="8" width="8" height="8" rx="1" />
              </svg>
            </IconBtn>
          </div>
        </>
      )}

      {showChrome && selectedEl && cropMode && (
        <div
          className="absolute z-[30] border-2 border-[#3d8bfd] bg-black/15 shadow-inner"
          style={{
            left: selectedEl.x + cropRel.rx * selectedEl.w,
            top: selectedEl.y + cropRel.ry * selectedEl.h,
            width: cropRel.rw * selectedEl.w,
            height: cropRel.rh * selectedEl.h,
            pointerEvents: "auto",
          }}
        >
          {["nw", "se"].map((corner) => (
            <div
              key={corner}
              role="presentation"
              className="absolute h-3.5 w-3.5 rounded-full border-2 border-white bg-[#3d8bfd] shadow"
              style={{
                left: corner === "nw" ? -7 : "auto",
                right: corner === "se" ? -7 : "auto",
                top: corner === "nw" ? -7 : "auto",
                bottom: corner === "se" ? -7 : "auto",
                cursor: corner === "nw" ? "nwse-resize" : "nwse-resize",
              }}
              onPointerDown={(ev) => onCropPointerDown(ev, corner)}
              onPointerMove={onCropPointerMove}
              onPointerUp={onCropPointerUp}
            />
          ))}
          <div className="absolute -bottom-11 left-0 flex gap-1.5">
            <button
              type="button"
              title="トリミングを適用"
              className="rounded-md bg-[#3d8bfd] px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
              onClick={() => applyCropFromRel(selectedEl.id)}
            >
              適用
            </button>
            <button
              type="button"
              title="キャンセル"
              className="rounded-md border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-[#2f4c59]"
              onClick={() => setCropMode(false)}
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
