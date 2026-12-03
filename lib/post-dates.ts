/**
 * Datas de publicação: limites de ano plausíveis e a data em que o calendário abre.
 * Sem dependências de Node: usado no servidor e no navegador.
 */

export const MIN_POST_YEAR = 2000;
export const MAX_POST_YEAR = 2100;

/** Data válida e com ano entre MIN_POST_YEAR e MAX_POST_YEAR (em UTC). */
export function isPlausiblePostDate(value: Date | string | number): boolean {
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time)) return false;
  const year = date.getUTCFullYear();
  return year >= MIN_POST_YEAR && year <= MAX_POST_YEAR;
}

/**
 * Onde o calendário abre: a primeira publicação de hoje em diante; se todas já
 * passaram, a mais recente. Datas inválidas ou fora dos limites são ignoradas.
 */
export function pickInitialPostDate(
  scheduledDates: Array<Date | string>,
  now: Date = new Date()
): Date | null {
  const dates = scheduledDates
    .map((value) => (value instanceof Date ? value : new Date(value)))
    .filter((date) => isPlausiblePostDate(date))
    .sort((a, b) => a.getTime() - b.getTime());

  if (dates.length === 0) return null;

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  return dates.find((date) => date.getTime() >= startOfToday.getTime()) ?? dates[dates.length - 1];
}

/**
 * Valor de `<input type="datetime-local">` (hora local do navegador) para ISO com fuso.
 * Retorna null se o valor estiver incompleto ou fora dos limites.
 */
export function localDateTimeToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(local)) return null;
  const date = new Date(local);
  return isPlausiblePostDate(date) ? date.toISOString() : null;
}
