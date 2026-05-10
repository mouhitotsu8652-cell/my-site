"use client";

import { useMemo } from "react";
import { colorDistance } from "@/lib/colorExtract";

export default function HomeGallery({
  images,
  filterHex,
  onFilterHex,
}) {
  const filtered = useMemo(() => {
    if (filterHex == null || filterHex === "") return images;
    return images.filter(
      (img) =>
        img.dominantHex &&
        colorDistance(filterHex, img.dominantHex) < 95,
    );
  }, [images, filterHex]);

  return (
    <section className="rounded-2xl border border-white/70 bg-white/75 p-4 shadow-sm backdrop-blur-sm">
      <h2 className="mb-3 text-sm font-bold text-[#2f4c59]">
        色で画像を探す（AIが画像ごとの代表色を推定）
      </h2>
      <p className="mb-3 text-xs leading-relaxed text-[#2f4c59]/65">
        検索欄のカラーピッカーで色を選ぶと、その色に近い代表色のスクショだけが表示されます。
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs font-medium text-[#2f4c59]/80">
          フィルター色
          <input
            type="color"
            value={
              filterHex && filterHex.startsWith("#")
                ? filterHex
                : "#2f4c59"
            }
            onChange={(e) => onFilterHex(e.target.value)}
            className="h-10 w-14 cursor-pointer rounded-lg border border-[#2f4c59]/20 bg-white"
          />
        </label>
        <button
          type="button"
          onClick={() => onFilterHex(null)}
          className="rounded-lg border border-[#2f4c59]/15 bg-white px-3 py-2 text-xs font-medium text-[#2f4c59] hover:bg-[#f0f7ff]"
        >
          フィルター解除
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-xl bg-[#f5fafd] py-8 text-center text-sm text-[#2f4c59]/55">
          {images.length === 0
            ? "まだ画像がありません。ボードで画像を貼り付けましょう。"
            : "この色に近い画像が見つかりませんでした。"}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((img) => (
            <li
              key={`${img.boardId}-${img.elementId}`}
              className="overflow-hidden rounded-xl border border-[#dcecf8] bg-[#fafdff] shadow-sm"
            >
              <img
                src={img.src}
                alt=""
                className="aspect-square w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-[10px] text-[#2f4c59]/70">
                <span className="truncate font-medium">{img.boardTitle}</span>
                <span
                  className="h-4 w-4 shrink-0 rounded border border-black/10"
                  style={{ backgroundColor: img.dominantHex || "#ccc" }}
                  title={img.dominantHex}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
