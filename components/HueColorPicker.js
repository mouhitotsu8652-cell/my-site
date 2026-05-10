"use client";

import { useCallback, useEffect, useRef, useState } from "react";

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return { r: 47, g: 76, b: 89 };
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
}

function rgbToHex(r, g, b) {
  return (
    "#" +
    [r, g, b]
      .map((x) => {
        const h = Math.round(Math.max(0, Math.min(255, x))).toString(16);
        return h.length === 1 ? "0" + h : h;
      })
      .join("")
  );
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

function hslToRgb(h, s, l) {
  h /= 360;
  s /= 100;
  l /= 100;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const r = hue2rgb(p, q, h + 1 / 3);
  const g = hue2rgb(p, q, h);
  const b = hue2rgb(p, q, h - 1 / 3);
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}

function hslToHex(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

export default function HueColorPicker({ color, onChange }) {
  const canvasRef = useRef(null);
  const draggingRef = useRef(false);
  const { h: h0, s: s0, l: l0 } = (() => {
    const { r, g, b } = hexToRgb(color);
    return rgbToHsl(r, g, b);
  })();
  const [hue, setHue] = useState(h0);
  const [sat, setSat] = useState(Math.max(8, s0));
  const [light, setLight] = useState(Math.min(92, Math.max(8, l0)));

  useEffect(() => {
    const { r, g, b } = hexToRgb(color);
    const { h, s, l } = rgbToHsl(r, g, b);
    setHue(h);
    setSat(Math.max(0, s));
    setLight(Math.min(98, Math.max(2, l)));
  }, [color]);

  const paintRing = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r0 = Math.min(w, h) * 0.18;
    const r1 = Math.min(w, h) * 0.42;
    ctx.clearRect(0, 0, w, h);
    const steps = 72;
    for (let i = 0; i < steps; i++) {
      const a0 = ((i / steps) * 360 * Math.PI) / 180;
      const a1 = (((i + 1) / steps) * 360 * Math.PI) / 180;
      const hh = (i / steps) * 360;
      ctx.fillStyle = hslToHex(hh, 88, 52);
      ctx.beginPath();
      ctx.arc(cx, cy, r1, a0, a1);
      ctx.arc(cx, cy, r0, a1, a0, true);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = hslToHex(hue, sat, light);
    ctx.beginPath();
    ctx.arc(cx, cy, r0 - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();
    const rad = ((hue - 90) * Math.PI) / 180;
    const mr = (r0 + r1) / 2;
    const mx = cx + Math.cos(rad) * mr;
    const my = cy + Math.sin(rad) * mr;
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.strokeStyle = "rgba(47,76,89,0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [hue, sat, light]);

  useEffect(() => {
    paintRing();
  }, [paintRing]);

  const pickFromPointer = useCallback(
    (clientX, clientY) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * canvas.width;
      const y = ((clientY - rect.top) / rect.height) * canvas.height;
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const px = x - cx;
      const py = y - cy;
      const dist = Math.hypot(px, py);
      const r0 = Math.min(canvas.width, canvas.height) * 0.18;
      const r1 = Math.min(canvas.width, canvas.height) * 0.42;
      if (dist >= r0 - 4 && dist <= r1 + 6) {
        let ang = (Math.atan2(py, px) * 180) / Math.PI + 90;
        if (ang < 0) ang += 360;
        if (ang >= 360) ang -= 360;
        setHue(ang);
        const hex = hslToHex(ang, sat, light);
        onChange(hex);
      }
    },
    [onChange, sat, light],
  );

  const onPointerDown = (e) => {
    draggingRef.current = true;
    pickFromPointer(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!draggingRef.current) return;
    pickFromPointer(e.clientX, e.clientY);
  };

  const onPointerUp = (e) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  const pushSl = (s, l) => {
    setSat(s);
    setLight(l);
    onChange(hslToHex(hue, s, l));
  };

  const [hexInput, setHexInput] = useState(color);

  useEffect(() => {
    setHexInput(color);
  }, [color]);

  const applyHex = (raw) => {
    const t = raw.trim();
    const withHash = t.startsWith("#") ? t : `#${t}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(withHash)) {
      onChange(withHash.toLowerCase());
      return true;
    }
    return false;
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <canvas
        ref={canvasRef}
        width={132}
        height={132}
        className="mx-auto cursor-pointer touch-none rounded-full shadow-inner ring-1 ring-[#2f4c59]/15"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
      <label className="flex flex-col gap-0.5 text-[11px] font-medium text-[#2f4c59]/80">
        彩度
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(sat)}
          onChange={(e) => pushSl(Number(e.target.value), light)}
          className="h-2 w-full accent-[#3d8bfd]"
        />
      </label>
      <label className="flex flex-col gap-0.5 text-[11px] font-medium text-[#2f4c59]/80">
        明度
        <input
          type="range"
          min={4}
          max={96}
          value={Math.round(light)}
          onChange={(e) => pushSl(sat, Number(e.target.value))}
          className="h-2 w-full accent-[#3d8bfd]"
        />
      </label>
      <label className="flex flex-col gap-1 text-[11px] font-medium text-[#2f4c59]/80">
        カラーコード
        <div className="flex gap-1.5">
          <input
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            onBlur={() => {
              if (!applyHex(hexInput)) setHexInput(color);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (!applyHex(hexInput)) setHexInput(color);
                e.target.blur();
              }
            }}
            placeholder="#2f4c59"
            spellCheck={false}
            className="w-full rounded-lg border border-[#2f4c59]/20 bg-white/95 px-2 py-1.5 font-mono text-xs text-[#2f4c59] outline-none ring-[#3d8bfd]/40 focus:ring-2"
          />
          <div
            className="h-9 w-10 shrink-0 rounded-lg border border-[#2f4c59]/15 shadow-inner"
            style={{ backgroundColor: color }}
            title="現在の色"
          />
        </div>
      </label>
    </div>
  );
}
