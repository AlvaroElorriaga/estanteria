export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Normaliza un título para comparar: minúsculas, sin tildes ni signos. */
export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Redondea a cuartos de estrella entre 0,25 y 5. */
export function quarter(n: number): number {
  return Math.min(5, Math.max(0.25, Math.round(n * 4) / 4));
}

export const fmtRating = (n?: number) => (n == null ? '' : n.toLocaleString('es-ES', { maximumFractionDigits: 2 }));
