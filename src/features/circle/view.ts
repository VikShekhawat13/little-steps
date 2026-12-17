/** Turns what a family shared into what a relative's screen shows. Pure, so it can be tested. */
import { kindOf } from '@/features/appointments/kinds';
import { pregnancyProgress } from '@/features/household/pregnancy';
import { formatAge, formatDate, parseISODate, relativeDay, today } from '@/lib/dates';

type Item = { id: string; kind: string; data: Record<string, unknown> };

export type FamilyView = {
  family: string | null;
  headline: string;
  lines: string[];
  nextVisit: string | null;
  bag: { done: number; total: number } | null;
  nextVaccine: string | null;
  firsts: { id: string; title: string; when: string }[];
  growth: { id: string; when: string; text: string }[];
  letters: { id: string; when: string; body: string }[];
};

const str = (v: unknown) => (typeof v === 'string' ? v : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const monthYear = (iso: string) => parseISODate(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

export function familyView(items: Item[], on: string = today()): FamilyView {
  const one = (kind: string) => items.find((i) => i.kind === kind)?.data;
  const summary = one('summary') ?? {};
  const family = str(summary.family);
  const lines: string[] = [];
  let headline = family ?? 'Your family';

  if (summary.stage === 'baby' && str(summary.born_on)) {
    const born = str(summary.born_on)!;
    const baby = str(summary.baby) ?? 'Baby';
    const age = formatAge(born, on);
    headline = age === 'Born today' ? `${baby} was born today` : `${baby} is ${age} old`;
    lines.push(`Born ${formatDate(born, { year: true })}`);
  } else if (str(summary.due_date)) {
    const due = str(summary.due_date)!;
    const p = pregnancyProgress(due, on);
    headline = `Week ${p.weeks}${p.days ? ` and ${p.days} day${p.days === 1 ? '' : 's'}` : ''}`;
    lines.push(p.daysToGo > 1 ? `${p.daysToGo} days to go` : p.daysToGo === 1 ? 'Due tomorrow' : 'Due any day now');
    lines.push(`Due in ${monthYear(due)} · Trimester ${p.trimester}`);
  }

  const visit = one('next_visit');
  const vaccine = one('next_vaccine');
  const bag = one('bag');
  const byDateDesc = (a: string, b: string) => b.localeCompare(a);

  return {
    family,
    headline,
    lines,
    nextVisit: visit && str(visit.day) ? `${relativeDay(str(visit.day)!, on)} · ${kindOf(str(visit.kind) ?? 'other').label}` : null,
    bag: bag && num(bag.total) ? { done: num(bag.done) ?? 0, total: num(bag.total)! } : null,
    nextVaccine: vaccine && str(vaccine.name) && str(vaccine.due_date) ? `${str(vaccine.name)}, ${relativeDay(str(vaccine.due_date)!, on)}` : null,
    firsts: items
      .filter((i) => i.kind === 'first' && str(i.data.title) && str(i.data.happened_on))
      .sort((a, b) => byDateDesc(str(a.data.happened_on)!, str(b.data.happened_on)!))
      .map((i) => ({ id: i.id, title: str(i.data.title)!, when: formatDate(str(i.data.happened_on)!, { year: true }) })),
    growth: items
      .filter((i) => i.kind === 'growth' && str(i.data.measured_on))
      .sort((a, b) => byDateDesc(str(a.data.measured_on)!, str(b.data.measured_on)!))
      .map((i) => {
        const w = num(i.data.weight_g);
        const l = num(i.data.length_mm);
        const parts = [w != null ? `${(w / 1000).toFixed(2)} kg` : null, l != null ? `${(l / 10).toFixed(1)} cm` : null].filter(Boolean);
        return { id: i.id, when: formatDate(str(i.data.measured_on)!, { year: true }), text: parts.join(' · ') || 'Measured' };
      }),
    letters: items
      .filter((i) => i.kind === 'letter' && str(i.data.body))
      .sort((a, b) => byDateDesc(str(a.data.at) ?? '', str(b.data.at) ?? ''))
      .map((i) => ({ id: i.id, when: str(i.data.at) ? formatDate(str(i.data.at)!.slice(0, 10), { year: true }) : '', body: str(i.data.body)! })),
  };
}
