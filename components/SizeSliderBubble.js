"use client";

import { useRef, useState } from "react";

export default function SizeSliderBubble({
  label,
  value,
  onChange,
  defaultValue,
  min = 1,
  max = 48,
  accentClass = "accent-[#3d8bfd]",
}) {
  const [showBubble, setShowBubble] = useState(false);
  const hideTimer = useRef(null);

  const clearHint = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowBubble(false), 1600);
  };

  return (
    <div className="relative flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#2f4c59]/75">{label}</span>
        <button
          type="button"
          title="デフォルトの太さに戻す"
          aria-label="リセット"
          onClick={() => onChange(defaultValue)}
          className="rounded-md border border-[#2f4c59]/15 bg-white/90 p-1 text-[#2f4c59]/70 hover:bg-red-50 hover:text-red-600"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M3 6h18M8 6V4h8v2m-9 4h10l-1 12H8L7 10z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <div className="relative pt-1">
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            onChange(Number(e.target.value));
            setShowBubble(true);
            clearHint();
          }}
          onPointerDown={() => setShowBubble(true)}
          className={`h-2 w-full ${accentClass}`}
        />
        {showBubble && (
          <div
            className="pointer-events-none absolute bottom-full z-50 mb-2 rounded-xl border border-[#2f4c59]/15 bg-white px-3 py-2 shadow-lg"
            style={{
              left: `${((value - min) / Math.max(1, max - min)) * 100}%`,
              transform: "translateX(-50%)",
            }}
          >
            <div className="flex flex-col items-center gap-1.5">
              <span className="text-[10px] font-semibold text-[#2f4c59]/70">
                {value}px
              </span>
              <div
                className="rounded-full border-2 border-[#2f4c59]/25 bg-[#2f4c59]"
                style={{
                  width: Math.max(6, Math.min(44, value * 1.4)),
                  height: Math.max(6, Math.min(44, value * 1.4)),
                  opacity: 0.85,
                }}
              />
            </div>
            <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-[#2f4c59]/15 bg-white" />
          </div>
        )}
      </div>
    </div>
  );
}
