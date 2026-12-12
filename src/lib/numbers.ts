/** Keeps only digits, up to `max` of them, for number fields. */
export const digits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max);

/** An empty number field means "not set", which is different from 0. */
export const numberOrNull = (text: string): number | null => {
  const t = text.trim();
  return t === '' || Number.isNaN(Number(t)) ? null : Number(t);
};

/** Keeps a number with a decimal point; a comma counts as one. "3,456" with 2 places becomes "3.45". */
export function decimal(text: string, whole: number, places: number): string {
  const [a, ...rest] = text.replace(/,/g, '.').replace(/[^\d.]/g, '').split('.');
  const head = a.slice(0, whole);
  return rest.length ? `${head || '0'}.${rest.join('').slice(0, places)}` : head;
}
