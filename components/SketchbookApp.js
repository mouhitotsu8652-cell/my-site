"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageCanvas from "@/components/PageCanvas";
import HueColorPicker from "@/components/HueColorPicker";
import SizeSliderBubble from "@/components/SizeSliderBubble";
import HomeGallery from "@/components/HomeGallery";
import {
  createBoard,
  loadBoards,
  saveBoards,
} from "@/lib/boardStorage";
import { extractDominantColor } from "@/lib/colorExtract";

const TOOLS = [
  { id: "select", label: "選択", title: "画像の移動・拡縮" },
  { id: "pen", label: "ペン", title: "フリーハンド" },
  { id: "eraser", label: "消しゴム", title: "インクのみ消去" },
  { id: "line", label: "直線", title: "直線" },
  { id: "rect", label: "矩形", title: "矩形" },
  { id: "ellipse", label: "楕円", title: "楕円" },
  { id: "text", label: "テキスト", title: "テキスト" },
];

const PEN_STYLES = [
  { id: "pen", label: "普通のペン", title: "均一な線" },
  { id: "marker", label: "マーカー", title: "半透明・太め" },
  { id: "pencil", label: "鉛筆", title: "かすれ・細め" },
  { id: "crayon", label: "クレヨン", title: "にじみ・質感" },
];

function ToolIcon({ id }) {
  const stroke = "currentColor";
  const sw = 1.75;
  switch (id) {
    case "select":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M4 4l7 16 2-6 6-2L4 4z"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </svg>
      );
    case "pen":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M12 19l7-7 2-2-9-9-2 2-7 7v4h4z"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </svg>
      );
    case "eraser":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M8 21h8M5 11l8-8 6 6-8 8H5v-6z"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </svg>
      );
    case "line":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M5 19L19 5" stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
        </svg>
      );
    case "rect":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="5" y="7" width="14" height="10" rx="1" stroke={stroke} strokeWidth={sw} />
        </svg>
      );
    case "ellipse":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <ellipse cx="12" cy="12" rx="7" ry="5" stroke={stroke} strokeWidth={sw} />
        </svg>
      );
    case "text":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M9 4h6M12 4v16M8 20h8"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return null;
  }
}

function collectGalleryImages(boards) {
  const out = [];
  for (const b of boards) {
    for (const el of b.elements || []) {
      if (el.type === "image" && el.src) {
        out.push({
          boardId: b.id,
          boardTitle: b.title,
          elementId: el.id,
          src: el.src,
          dominantHex: el.dominantHex,
        });
      }
    }
  }
  return out;
}

export default function SketchbookApp() {
  const [boards, setBoards] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState("home");
  const [editingId, setEditingId] = useState(null);
  const [flipClass, setFlipClass] = useState("");
  const [galleryFilterHex, setGalleryFilterHex] = useState(null);

  const [tool, setTool] = useState("pen");
  const [penStyle, setPenStyle] = useState("pen");
  const [color, setColor] = useState("#2f4c59");
  const [penWidth, setPenWidth] = useState(4);
  const [eraserWidth, setEraserWidth] = useState(14);
  const [selectedImageId, setSelectedImageId] = useState(null);
  const fileRef = useRef(null);
  const boardsSnapshotRef = useRef([]);
  const manipulateSnap = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    let list = loadBoards().map((b) => ({
      ...b,
      elements: Array.isArray(b.elements) ? b.elements : [],
      past: Array.isArray(b.past) ? b.past : [],
      future: Array.isArray(b.future) ? b.future : [],
      title: b.title || "無題のボード",
      updatedAt: b.updatedAt || Date.now(),
    }));
    if (!list.length) {
      list = [createBoard("はじめのボード")];
      saveBoards(list);
    }
    setBoards(list);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveBoards(boards), 400);
    return () => clearTimeout(saveTimer.current);
  }, [boards, hydrated]);

  useEffect(() => {
    boardsSnapshotRef.current = boards;
  }, [boards]);

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === editingId) || null,
    [boards, editingId],
  );

  const galleryImages = useMemo(() => collectGalleryImages(boards), [boards]);

  useEffect(() => {
    const pending = [];
    for (const b of boards) {
      for (const el of b.elements || []) {
        if (el.type === "image" && el.src && !el.dominantHex) {
          pending.push({ boardId: b.id, elId: el.id, src: el.src });
        }
      }
    }
    if (pending.length === 0) return;
    let cancelled = false;
    pending.forEach(({ boardId, elId, src }) => {
      extractDominantColor(src).then((hex) => {
        if (cancelled) return;
        setBoards((bs) =>
          bs.map((b) => {
            if (b.id !== boardId) return b;
            return {
              ...b,
              elements: b.elements.map((e) =>
                e.id === elId && e.type === "image"
                  ? { ...e, dominantHex: hex }
                  : e,
              ),
            };
          }),
        );
      });
    });
    return () => {
      cancelled = true;
    };
  }, [boards]);

  const onCommit = useCallback(
    (updater, opts = {}) => {
      const silent = !!opts.silent;
      if (!editingId) return;
      setBoards((bs) =>
        bs.map((b) => {
          if (b.id !== editingId) return b;
          const oldEls = b.elements;
          const newEls = updater(oldEls);
          if (silent) {
            return { ...b, elements: newEls, updatedAt: Date.now() };
          }
          try {
            if (JSON.stringify(oldEls) === JSON.stringify(newEls)) return b;
          } catch {
            return { ...b, elements: newEls, updatedAt: Date.now() };
          }
          return {
            ...b,
            past: [...b.past, JSON.parse(JSON.stringify(oldEls))].slice(-100),
            future: [],
            elements: newEls,
            updatedAt: Date.now(),
          };
        }),
      );
    },
    [editingId],
  );

  const onManipulateStart = useCallback(() => {
    const b = boardsSnapshotRef.current.find((x) => x.id === editingId);
    if (b) manipulateSnap.current = JSON.stringify(b.elements);
  }, [editingId]);

  const onManipulateEnd = useCallback(() => {
    const snap = manipulateSnap.current;
    manipulateSnap.current = null;
    if (!snap || !editingId) return;
    setBoards((bs) =>
      bs.map((b) => {
        if (b.id !== editingId) return b;
        if (JSON.stringify(b.elements) === snap) return b;
        return {
          ...b,
          past: [...b.past, JSON.parse(snap)].slice(-100),
          future: [],
          updatedAt: Date.now(),
        };
      }),
    );
  }, [editingId]);

  const undo = useCallback(() => {
    if (!editingId) return;
    setBoards((bs) =>
      bs.map((b) => {
        if (b.id !== editingId || b.past.length === 0) return b;
        const prev = b.past[b.past.length - 1];
        return {
          ...b,
          elements: prev,
          past: b.past.slice(0, -1),
          future: [JSON.parse(JSON.stringify(b.elements)), ...b.future],
          updatedAt: Date.now(),
        };
      }),
    );
  }, [editingId]);

  const redo = useCallback(() => {
    if (!editingId) return;
    setBoards((bs) =>
      bs.map((b) => {
        if (b.id !== editingId || b.future.length === 0) return b;
        const [next, ...rest] = b.future;
        return {
          ...b,
          elements: next,
          future: rest,
          past: [...b.past, JSON.parse(JSON.stringify(b.elements))].slice(
            -100,
          ),
          updatedAt: Date.now(),
        };
      }),
    );
  }, [editingId]);

  useEffect(() => {
    const onKey = (e) => {
      if (view !== "editor") return;
      const tag = (e.target && e.target.tagName) || "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        (e.target && e.target.isContentEditable)
      ) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, view]);

  const addImageDataUrl = useCallback(
    (src) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 320;
        const maxH = 240;
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        const scale = Math.min(1, maxW / w, maxH / h);
        w *= scale;
        h *= scale;
        const id = crypto.randomUUID();
        onCommit((els) => [
          ...els,
          {
            id,
            type: "image",
            x: 48,
            y: 48,
            w,
            h,
            src,
            flipX: false,
            flipY: false,
            sourceCrop: null,
          },
        ]);
        extractDominantColor(src).then((hex) => {
          setBoards((bs) =>
            bs.map((b) => {
              if (b.id !== editingId) return b;
              return {
                ...b,
                elements: b.elements.map((e) =>
                  e.id === id && e.type === "image"
                    ? { ...e, dominantHex: hex }
                    : e,
                ),
              };
            }),
          );
        });
        setSelectedImageId(id);
        setTool("select");
      };
      img.src = src;
    },
    [onCommit, editingId],
  );

  useEffect(() => {
    if (view !== "editor") return;
    const onPaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const it of items) {
        if (it.type.startsWith("image/")) {
          e.preventDefault();
          const file = it.getAsFile();
          if (!file) continue;
          const r = new FileReader();
          r.onload = () => addImageDataUrl(String(r.result));
          r.readAsDataURL(file);
          break;
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addImageDataUrl, view]);

  const pickEyedropper = async () => {
    try {
      if (!window.EyeDropper) {
        window.alert("このブラウザではスポイト（EyeDropper API）が使えません。");
        return;
      }
      const eye = new window.EyeDropper();
      const { sRGBHex } = await eye.open();
      setColor(sRGBHex);
    } catch {
      /* cancelled */
    }
  };

  const onPickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f?.type.startsWith("image/")) return;
    const r = new FileReader();
    r.onload = () => addImageDataUrl(String(r.result));
    r.readAsDataURL(f);
  };

  const openBoard = (id) => {
    setFlipClass("flip-leave-home");
    setTimeout(() => {
      setEditingId(id);
      setView("editor");
      setSelectedImageId(null);
      setFlipClass("flip-enter-editor");
      requestAnimationFrame(() => {
        setTimeout(() => setFlipClass(""), 700);
      });
    }, 280);
  };

  const goHome = () => {
    setFlipClass("flip-leave-editor");
    setTimeout(() => {
      setView("home");
      setEditingId(null);
      setSelectedImageId(null);
      setFlipClass("flip-enter-home");
      requestAnimationFrame(() => {
        setTimeout(() => setFlipClass(""), 700);
      });
    }, 320);
  };

  const addNewBoard = () => {
    const nb = createBoard(`ボード ${boards.length + 1}`);
    setBoards((b) => [...b, nb]);
    openBoard(nb.id);
  };

  const [carouselIdx, setCarouselIdx] = useState(0);
  const [wbPeelAnim, setWbPeelAnim] = useState(false);

  useEffect(() => {
    if (carouselIdx >= boards.length && boards.length > 0) {
      setCarouselIdx(boards.length - 1);
    }
  }, [boards.length, carouselIdx]);

  useEffect(() => {
    if (view !== "editor" || !editingId) return;
    setWbPeelAnim(true);
    const t = setTimeout(() => setWbPeelAnim(false), 900);
    return () => clearTimeout(t);
  }, [view, editingId]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#e8f4fc] to-[#dff5f0] text-[#2f4c59]">
        読み込み中…
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-gradient-to-br from-[#e8f4fc] via-[#f2f6ff] to-[#dff5f0] text-[#1a3344]">
      {view === "home" && (
        <div
          className={`mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 ${flipClass}`}
          style={{ perspective: "2000px" }}
        >
          <header className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-[#2f4c59]">
              デザイン・スクラップブック
            </h1>
            <p className="mt-2 text-sm text-[#2f4c59]/70">
              ボードをめくって選び、ホワイトボードで描画・貼り付けができます
            </p>
          </header>

          <div
            className="relative mx-auto min-h-[340px] w-full max-w-xl perspective-[2000px]"
            style={{ perspective: "2000px" }}
          >
            <div className="relative flex min-h-[300px] items-center justify-center">
              {boards.map((b, i) => {
                const rel = i - carouselIdx;
                if (Math.abs(rel) > 3) return null;
                const z = 100 - Math.abs(rel);
                const rot = rel * -18;
                const tx = rel * 56;
                const sc = 1 - Math.abs(rel) * 0.06;
                return (
                  <button
                    key={b.id}
                    type="button"
                    title={b.title}
                    onClick={() => {
                      if (rel === 0) openBoard(b.id);
                      else setCarouselIdx(i);
                    }}
                    className="absolute w-[min(88vw,400px)] origin-center rounded-2xl border border-white/80 bg-gradient-to-br from-white via-[#f5faff] to-[#e8f4fc] p-6 shadow-xl transition-transform duration-300 hover:scale-[1.02]"
                    style={{
                      transform: `translateX(${tx}px) translateZ(${-Math.abs(rel) * 28}px) rotateY(${rot}deg) scale(${sc})`,
                      zIndex: z,
                      opacity: Math.abs(rel) > 2 ? 0.35 : 1 - Math.abs(rel) * 0.12,
                    }}
                  >
                    <div className="pointer-events-none mb-3 h-28 rounded-xl bg-gradient-to-br from-[#cfe8ff] via-[#e8f4fc] to-[#d4f0e8]" />
                    <h3 className="text-lg font-bold text-[#2f4c59]">{b.title}</h3>
                    <p className="mt-1 text-xs text-[#2f4c59]/55">
                      {new Date(b.updatedAt || Date.now()).toLocaleString("ja-JP")}
                    </p>
                    <p className="mt-3 text-xs font-medium text-[#3d8bfd]">
                      {rel === 0 ? "開く（クリック）" : "このボードを手前に"}
                    </p>
                  </button>
                );
              })}
            </div>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setCarouselIdx((i) => Math.max(0, i - 1))
                }
                disabled={carouselIdx <= 0}
                className="rounded-xl border border-white/80 bg-white/90 px-4 py-2 text-sm font-semibold shadow disabled:opacity-40"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() =>
                  setCarouselIdx((i) =>
                    Math.min(boards.length - 1, i + 1),
                  )
                }
                disabled={carouselIdx >= boards.length - 1}
                className="rounded-xl border border-white/80 bg-white/90 px-4 py-2 text-sm font-semibold shadow disabled:opacity-40"
              >
                →
              </button>
              <button
                type="button"
                onClick={addNewBoard}
                className="rounded-xl bg-[#3d8bfd] px-4 py-2 text-sm font-bold text-white shadow-md"
              >
                ＋ 新しいボード
              </button>
            </div>
          </div>

          <HomeGallery
            images={galleryImages}
            filterHex={galleryFilterHex}
            onFilterHex={setGalleryFilterHex}
          />
        </div>
      )}

      {view === "editor" && activeBoard && (
        <div
          className={`relative flex min-h-screen flex-1 flex-col ${flipClass}`}
          style={{ perspective: "2000px" }}
        >
          <button
            type="button"
            onClick={goHome}
            title="ホームに戻る"
            className="absolute left-3 top-3 z-[60] flex items-center gap-2 rounded-xl border border-white/80 bg-white/95 px-3 py-2 text-sm font-bold text-[#2f4c59] shadow-lg backdrop-blur-sm hover:bg-white"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M4 10.5L12 4l8 6.5V20a1 1 0 01-1 1h-5v-6H10v6H5a1 1 0 01-1-1v-9.5z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
            </svg>
            ホーム
          </button>

          <div className="editor-canvas-shell mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col pt-14">
            <div className="flex flex-wrap items-center justify-end gap-2 px-3 pb-2 text-[11px] text-[#2f4c59]/70">
              <kbd className="rounded border border-[#2f4c59]/20 bg-white/80 px-1.5 py-0.5">
                Ctrl+Z
              </kbd>
              <span>戻す</span>
              <kbd className="rounded border border-[#2f4c59]/20 bg-white/80 px-1.5 py-0.5">
                Ctrl+Shift+Z
              </kbd>
              <span>やり直し</span>
            </div>

            <div className="mx-auto flex min-h-0 w-full flex-1 flex-col gap-3 px-3 pb-8 md:flex-row md:gap-4 md:px-4">
              <aside className="flex shrink-0 flex-row flex-wrap gap-2 md:w-56 md:flex-col md:gap-3">
                <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/70 bg-white/75 p-2 shadow-sm backdrop-blur-sm md:flex-col">
                  <p className="hidden w-full text-[10px] font-semibold uppercase tracking-wider text-[#2f4c59]/45 md:block">
                    ツール
                  </p>
                  {TOOLS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      title={t.title}
                      aria-label={t.label}
                      onClick={() => setTool(t.id)}
                      className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition md:w-full ${
                        tool === t.id
                          ? "bg-[#3d8bfd] text-white shadow-md"
                          : "bg-white/60 text-[#2f4c59] hover:bg-white"
                      }`}
                    >
                      <span className="shrink-0 opacity-90">
                        <ToolIcon id={t.id} />
                      </span>
                      <span className="hidden md:inline">{t.label}</span>
                    </button>
                  ))}
                </div>

                {tool === "pen" && (
                  <div className="flex flex-col gap-1.5 rounded-xl border border-[#cff0e8] bg-[#f4faf8] p-2 md:w-full">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2f4c59]/45">
                      ペンの種類
                    </p>
                    <div className="grid grid-cols-2 gap-1">
                      {PEN_STYLES.map((ps) => (
                        <button
                          key={ps.id}
                          type="button"
                          title={ps.title}
                          onClick={() => setPenStyle(ps.id)}
                          className={`rounded-lg px-2 py-1.5 text-xs font-medium ${
                            penStyle === ps.id
                              ? "bg-[#2f4c59] text-white"
                              : "bg-white/80 text-[#2f4c59] hover:bg-white"
                          }`}
                        >
                          {ps.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 rounded-xl border border-white/70 bg-white/75 p-3 shadow-sm backdrop-blur-sm">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2f4c59]/45">
                    色
                  </p>
                  <HueColorPicker color={color} onChange={setColor} />
                  <button
                    type="button"
                    title="スポイト"
                    onClick={pickEyedropper}
                    className="flex items-center justify-center gap-2 rounded-lg border border-[#2f4c59]/15 bg-white/90 py-2 text-sm font-medium text-[#2f4c59] shadow-sm hover:bg-white"
                  >
                    スポイト
                  </button>
                </div>

                <div className="flex flex-col gap-3 rounded-xl border border-white/70 bg-white/75 p-3 shadow-sm">
                  <SizeSliderBubble
                    label="ペンの太さ"
                    value={penWidth}
                    onChange={setPenWidth}
                    defaultValue={4}
                    min={1}
                    max={48}
                  />
                  <SizeSliderBubble
                    label="消しゴムの太さ"
                    value={eraserWidth}
                    onChange={setEraserWidth}
                    defaultValue={14}
                    min={2}
                    max={64}
                    accentClass="accent-teal-500"
                  />
                </div>

                <button
                  type="button"
                  title="画像を追加"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/70 bg-white/80 px-3 py-2.5 text-sm font-semibold text-[#2f4c59] shadow-sm hover:bg-white"
                >
                  画像を追加
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onPickFile}
                />
              </aside>

              <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <div
                  className={`book-stage relative flex min-h-[52vh] flex-1 flex-col rounded-2xl border border-white/80 bg-gradient-to-br from-white/90 via-[#eef6ff] to-[#e8fbf5] p-3 shadow-inner md:min-h-[62vh] md:p-5 ${wbPeelAnim ? "animate-wb-peel" : ""}`}
                  style={{ perspective: "1600px", transformStyle: "preserve-3d" }}
                >
                  <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#cfe6f5] bg-[#fafdff] shadow-[8px_14px_36px_rgba(47,76,89,0.14)]">
                    <div className="absolute left-0 top-0 z-[5] h-full w-2 bg-gradient-to-r from-[#2f4c59]/10 to-transparent" />
                    <div className="relative z-0 flex min-h-0 flex-1 flex-col p-2 md:p-4">
                      <PageCanvas
                        elements={activeBoard.elements}
                        onCommit={onCommit}
                        tool={tool}
                        color={color}
                        strokeWidth={penWidth}
                        eraserWidth={eraserWidth}
                        penStyle={penStyle}
                        selectedImageId={selectedImageId}
                        onSelectedImageId={setSelectedImageId}
                        onManipulateStart={onManipulateStart}
                        onManipulateEnd={onManipulateEnd}
                        className="min-h-[44vh] border border-[#dcecf8] bg-[#faf7f2] shadow-inner md:min-h-[54vh]"
                      />
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
