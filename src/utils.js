export function formatSoles(amount) {
    const safe = Number.isFinite(amount) ? amount : 0;
    return `S/ ${safe.toFixed(2)}`;
}
export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}
export function uid() {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
export function todayISO() {
    return new Date().toISOString();
}
export function formatDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime()))
        return iso;
    return d.toLocaleString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}
