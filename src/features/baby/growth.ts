import { useQuery } from '@/db/useQuery';
import { insertRow, softDeleteRow, updateRow } from '@/db/write';
import { currentHouseholdId } from '@/features/household/repo';

/** Measurements as typed, in whole grams and millimetres so nothing is lost to rounding. No percentiles. */
export type Growth = {
  id: string;
  child_id: string;
  measured_on: string;
  weight_g: number | null;
  length_mm: number | null;
  head_mm: number | null;
  note: string | null;
};
export type GrowthInput = Omit<Growth, 'id'>;
export type Measure = 'weight_g' | 'length_mm' | 'head_mm';

export const MEASURES: { key: Measure; label: string; unit: string; per: number; places: number; example: string }[] = [
  { key: 'weight_g', label: 'Weight', unit: 'kg', per: 1000, places: 3, example: '3.25' },
  { key: 'length_mm', label: 'Length', unit: 'cm', per: 10, places: 1, example: '50.5' },
  { key: 'head_mm', label: 'Head size', unit: 'cm', per: 10, places: 1, example: '35' },
];
export const measureOf = (key: Measure) => MEASURES.find((m) => m.key === key)!;

export const toStored = (typed: number | null, key: Measure) => (typed == null ? null : Math.round(typed * measureOf(key).per));
/** "3.25" for 3250 g. Without trailing zeros. */
export const toTyped = (stored: number | null, key: Measure) => (stored == null ? '' : String(stored / measureOf(key).per));
export const formatMeasure = (stored: number, key: Measure) => `${toTyped(stored, key)} ${measureOf(key).unit}`;
export const describeGrowth = (g: Pick<Growth, Measure>) =>
  MEASURES.filter((m) => g[m.key] != null)
    .map((m) => `${m.label} ${formatMeasure(g[m.key]!, m.key)}`)
    .join(' · ');

/** Only catches a wrong unit or a slipped decimal point, from a tiny newborn to a school child. It says nothing about the baby. */
const PLAUSIBLE: Record<Measure, [number, number]> = { weight_g: [300, 40_000], length_mm: [200, 1500], head_mm: [150, 650] };
export const looksTyped = (stored: number | null, key: Measure) => stored == null || (stored >= PLAUSIBLE[key][0] && stored <= PLAUSIBLE[key][1]);

const COLS = 'id, child_id, measured_on, weight_g, length_mm, head_mm, note';
const tidy = (x: GrowthInput) => ({ ...x, note: x.note?.trim() || null });

export const createGrowth = async (x: GrowthInput) => insertRow('growth', await currentHouseholdId(), tidy(x));
export const updateGrowth = (id: string, x: GrowthInput) => updateRow('growth', id, tidy(x));
export const deleteGrowth = (id: string) => softDeleteRow('growth', id);

/** Newest first. */
export function useGrowth(childId: string | undefined) {
  return useQuery(
    ['growth'],
    async ({ db }) =>
      childId ? db.getAllAsync<Growth>(`SELECT ${COLS} FROM growth WHERE child_id = ? AND deleted_at IS NULL ORDER BY measured_on DESC, created_at DESC`, [childId]) : [],
    [childId]
  );
}
