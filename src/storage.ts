import { AppState, ESTADO_INICIAL } from './types';

const STORAGE_KEY = 'gastos-pwa-state-v1';

function isValidState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  if (!v.config || typeof v.config !== 'object') return false;
  if (!Array.isArray(v.metas) || !Array.isArray(v.movimientos)) return false;
  return true;
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return ESTADO_INICIAL;
    const parsed = JSON.parse(raw) as unknown;
    if (!isValidState(parsed)) return ESTADO_INICIAL;
    return parsed;
  } catch {
    return ESTADO_INICIAL;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Si falla localStorage, la app sigue funcionando en memoria.
  }
}

export function resetState(): AppState {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignorar
  }
  return ESTADO_INICIAL;
}

export function exportState(state: AppState): string {
  return JSON.stringify(state, null, 2);
}