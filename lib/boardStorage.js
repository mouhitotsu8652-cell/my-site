const KEY = "design-scrapbook-boards-v1";

export function loadBoards() {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBoards(boards) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(boards));
  } catch {
    /* quota */
  }
}

export function createBoard(title = "無題のボード") {
  return {
    id: crypto.randomUUID(),
    title,
    elements: [],
    past: [],
    future: [],
    updatedAt: Date.now(),
  };
}
