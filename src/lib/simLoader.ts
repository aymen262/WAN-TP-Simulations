import { SimData, TpProgress } from '../types/wan';

const simCache = new Map<string, SimData>();

export async function loadSimData(tpId: string): Promise<SimData> {
  const cached = simCache.get(tpId);
  if (cached) return cached;

  const response = await fetch(`/sims/${encodeURIComponent(tpId)}.js`);
  if (!response.ok) {
    throw new Error(`Impossible de charger la simulation (${response.status})`);
  }
  const text = await response.text();
  const startIdx = text.indexOf('{');
  const endIdx = text.lastIndexOf('}');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error('Format de données de simulation invalide.');
  }
  const jsonStr = text.slice(startIdx, endIdx + 1);
  const parsed = JSON.parse(jsonStr) as SimData;
  simCache.set(tpId, parsed);
  return parsed;
}

const PROGRESS_KEY = 'wan-tp-progress-v1';

export function getAllProgress(): Record<string, TpProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, TpProgress>) : {};
  } catch {
    return {};
  }
}

export function saveTpProgress(tpId: string, firstCount: number, totalCmd: number): Record<string, TpProgress> {
  const current = getAllProgress();
  const prev = current[tpId];
  const bestFirst = prev ? Math.max(prev.bestFirst, firstCount) : firstCount;
  const updated: Record<string, TpProgress> = {
    ...current,
    [tpId]: {
      bestFirst,
      totalCmd,
      completedAt: Date.now(),
    },
  };
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return updated;
}
