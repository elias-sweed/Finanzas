import { useCallback, useState } from 'react';

export type GastoPrefill = {
  monto?: number;
  nota?: string;
  fuente: 'plin' | 'yape' | 'desconocido';
  textoOriginal: string;
};

/**
 * Boceto aislado (sin OCR pesado): recibe texto extraído/pegado de Yape/Plin
 * y sugiere monto/nota para prellenar el formulario de gasto.
 * El usuario SIEMPRE confirma antes de guardar.
 */
export function parsePlinYapeText(text: string): GastoPrefill | null {
  const clean = (text || '').trim();
  if (!clean) return null;

  const lower = clean.toLowerCase();
  const fuente: GastoPrefill['fuente'] = lower.includes('yape') ? 'yape' : lower.includes('plin') ? 'plin' : 'desconocido';

  // 1) Prioriza monto con moneda explícita (S/ o S/.)
  const moneyMatch = clean.match(/s\/\.?\s*(\d{1,6}(?:[.,]\d{1,2})?)/i);
  // 2) Fallback sin moneda: evita capturar fechas/horas (19/12/2026, 10:45, 12-12-2026)
  const fallbackMatch = !moneyMatch
    ? clean.match(/(^|[^\d\/\-.])(\d{1,6}(?:[.,]\d{1,2})?)(?![\/\-.]\d|:\d)/i)
    : null;
  const montoRaw = (moneyMatch?.[1] ?? fallbackMatch?.[2] ?? '').replace(',', '.');
  const monto = montoRaw ? Number(montoRaw) : undefined;

  // Nota sugerida: primera línea útil (sin fecha/hora/número de operación/monto puro/etiquetas genéricas)
  const generic = /^(?:yape|plin|yapear|pagaste|enviaste|te pagaron|pago realizado|pago exitoso|monto|total|destino|desde|para|a)$/i;
  const line = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => {
      if (l.length < 3) return false;
      if (generic.test(l)) return false;
      if (/s\/?\.?\s*\d/i.test(l)) return false; // contiene monto con moneda
      if (/^\d{1,6}(?:[.,]\d{1,2})?$/.test(l)) return false; // monto puro
      if (/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/.test(l)) return false; // fecha
      if (/\b\d{1,2}:\d{2}(?::\d{2})?\s*(?:a\.?\s*m\.?|p\.?\s*m\.?)?\b/i.test(l)) return false; // hora
      if (/\b(?:n(?:ro|[°º.]|um(?:ero)?)\.?\s*(?:de\s*)?(?:operaci[oó]n|op\.?)|operaci[oó]n|codigo|c[oó]digo|seguridad)\b/i.test(l)) return false; // operación/código
      if (/^[\d\s\-:.\/]+$/.test(l)) return false; // solo números/símbolos
      return true;
    });

  if ((monto === undefined || !Number.isFinite(monto) || monto <= 0) && !line) return null;
  return {
    monto: Number.isFinite(monto) && (monto as number) > 0 ? (monto as number) : undefined,
    nota: line?.slice(0, 60),
    fuente,
    textoOriginal: clean,
  };
}

export function usePlinYapePrefill() {
  const [prefill, setPrefill] = useState<GastoPrefill | null>(null);

  const prefillFromText = useCallback((text: string) => {
    const next = parsePlinYapeText(text);
    setPrefill(next);
    return next;
  }, []);

  const clearPrefill = useCallback(() => setPrefill(null), []);

  return { prefill, prefillFromText, clearPrefill };
}
