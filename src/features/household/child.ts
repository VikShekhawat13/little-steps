import { addDays, today } from '@/lib/dates';

/** The app follows a child up to about six years, as long as the vaccine lists run. */
export const oldestBirthDate = () => addDays(today(), -366 * 6);
