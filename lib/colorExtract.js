/**
 * 画像の代表的な色を抽出（クライアント側ヒストグラム）
 */
export function extractDominantColor(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = Math.min(48, img.naturalWidth);
        const h = Math.min(48, img.naturalHeight);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        const buckets = new Map();
        for (let i = 0; i < data.length; i += 16) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 40) continue;
          const qr = Math.round(r / 32) * 32;
          const qg = Math.round(g / 32) * 32;
          const qb = Math.round(b / 32) * 32;
          const key = `${qr},${qg},${qb}`;
          buckets.set(key, (buckets.get(key) || 0) + 1);
        }
        let best = null;
        let max = 0;
        for (const [k, cnt] of buckets) {
          if (cnt > max) {
            max = cnt;
            best = k;
          }
        }
        if (!best) {
          resolve("#888888");
          return;
        }
        const [rr, gg, bb] = best.split(",").map(Number);
        const hex =
          "#" +
          [rr, gg, bb]
            .map((x) => {
              const h = x.toString(16);
              return h.length === 1 ? "0" + h : h;
            })
            .join("");
        resolve(hex);
      } catch {
        resolve("#888888");
      }
    };
    img.onerror = () => resolve("#888888");
    img.src = src;
  });
}

export function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return { r: 128, g: 128, b: 128 };
  return {
    r: parseInt(m[1], 16),
    g: parseInt(m[2], 16),
    b: parseInt(m[3], 16),
  };
}

/** 簡易色差（検索フィルタ用） */
export function colorDistance(aHex, bHex) {
  const a = hexToRgb(aHex);
  const b = hexToRgb(bHex);
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}
