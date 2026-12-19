import { ESTADO_INICIAL } from './types';
const STORAGE_KEY = 'gastos-pwa-state-v1';
function isValidState(value) {
    if (!value || typeof value !== 'object')
        return false;
    const v = value;
    if (!v.config || typeof v.config !== 'object')
        return false;
    if (!Array.isArray(v.metas) || !Array.isArray(v.movimientos))
        return false;
    return true;
}
export function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw)
            return ESTADO_INICIAL;
        const parsed = JSON.parse(raw);
        if (!isValidState(parsed))
            return ESTADO_INICIAL;
        return parsed;
    }
    catch {
        return ESTADO_INICIAL;
    }
}
export function saveState(state) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    catch {
        // Si falla localStorage, la app sigue funcionando en memoria.
    }
}
export function resetState() {
    try {
        localStorage.removeItem(STORAGE_KEY);
    }
    catch {
        // ignorar
    }
    return ESTADO_INICIAL;
}
export function exportState(state) {
    return JSON.stringify(state, null, 2);
}
