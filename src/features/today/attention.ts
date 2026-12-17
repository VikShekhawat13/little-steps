import { nudgeKey } from '@/features/plan/compare';
import { dayOf, formatTime, toISODate } from '@/lib/dates';

/**
 * "Needs you" on Today: what is due, and what is new from the partner and the family, in one card.
 * Pure rules; the data is gathered in NeedsYou.tsx. "Done" hides an item on this phone only.
 */

export type AttentionAction =
  | { kind: 'open'; label: string; url: string }
  | { kind: 'given'; label: string; logId: string }
  | { kind: 'suggested'; label: string }
  | { kind: 'diaryOn'; label: string };

export type AttentionItem = {
  key: string;
  /** 0 today and urgent, 1 from people, 2 coming up, 3 gentle. */
  tier: 0 | 1 | 2 | 3;
  icon: 'calendar' | 'medkit' | 'heart' | 'mail' | 'sparkles' | 'people' | 'notifications' | 'moon' | 'star' | 'shield-checkmark';
  title: string;
  body: string;
  action: AttentionAction;
  /** A second, smaller choice. */
  also?: { label: string; url: string };
  /** For sorting inside a tier. */
  at: number;
};

export type AttentionInput = {
  now: Date;
  visits: { id: string; starts_at: string; open_questions: number }[];
  due: { id: string; date: string | null; status: string }[];
  medicines: { id: string; at: string; hours: number; again: boolean }[];
  /** Name ideas from the partner waiting for this parent's answer, newest first. */
  names: { id: string }[];
  /** New love from the family circle (not seen yet). */
  love: number;
  /** Letters the partner shared, newest first. */
  partnerLetters: { id: string; at: string }[];
  /** Relatives waiting to be let into the family circle. */
  requests: number;
  remindersEnabled: boolean;
  notifyChoice: 'suggested' | 'custom' | null;
  diaryPaused: boolean;
  /** The Family trial. `calm`: the first two weeks after the birth, when the app asks for nothing. */
  trial: { daysLeft: number | null; until: string | null; calm: boolean } | null;
  /** On Free with limits on, settled in, not in the calm weeks: mention Family now and then. */
  familyNudge?: boolean;
  /** Keys the parent marked done. */
  done: string[];
};

const DAY = 86_400_000;
/** How many days before the end of the trial "Needs you" starts counting down. */
export const TRIAL_NOTICE_DAYS = 7;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function attention(x: AttentionInput): AttentionItem[] {
  const now = x.now.getTime();
  const todayIso = toISODate(x.now);
  const tomorrowIso = toISODate(new Date(now + DAY));
  const out: AttentionItem[] = [];

  for (const v of x.visits) {
    const day = dayOf(v.starts_at);
    const start = Date.parse(v.starts_at);
    if (start < now - 2 * 3_600_000 || (day !== todayIso && day !== tomorrowIso)) continue;
    out.push({
      key: `visit:${v.id}`,
      tier: day === todayIso ? 0 : 2,
      icon: 'calendar',
      title: `Visit ${day === todayIso ? 'today' : 'tomorrow'} at ${formatTime(v.starts_at)}`,
      body: v.open_questions ? `${plural(v.open_questions, 'question')} noted to ask` : 'Note a question to ask, if you have one',
      action: { kind: 'open', label: v.open_questions ? 'See questions' : 'Add a question', url: `/care/visit?id=${v.id}` },
      at: start,
    });
  }

  for (const day of [todayIso, tomorrowIso]) {
    const n = x.due.filter((i) => i.status === 'planned' && i.date === day).length;
    if (!n) continue;
    out.push({
      key: `due:${day}`,
      tier: day === todayIso ? 0 : 2,
      icon: 'shield-checkmark',
      title: `Due ${day === todayIso ? 'today' : 'tomorrow'}`,
      body: `${plural(n, 'thing')} on your vaccines and tests list`,
      action: { kind: 'open', label: 'Open', url: '/calendar' },
      at: Date.parse(`${day}T00:00:00`),
    });
  }

  for (const m of x.medicines) {
    const time = Date.parse(m.at) + m.hours * 3_600_000;
    // The reminder came and nobody logged the next one yet. Not after half a day: then it's history.
    if (m.again || time > now || now - time > 12 * 3_600_000) continue;
    out.push({
      key: `medicine:${m.id}`,
      tier: 0,
      icon: 'medkit',
      title: 'Medicine time',
      body: 'The reminder you set has come',
      action: { kind: 'given', label: 'Given', logId: m.id },
      also: { label: 'Open', url: `/care/baby-log?id=${m.id}` },
      at: time,
    });
  }

  if (x.names.length) {
    out.push({
      key: `names:${x.names[0].id}`,
      tier: 1,
      icon: 'sparkles',
      title: 'New name ideas',
      body: `Your partner suggested ${plural(x.names.length, 'name')}. Answer when you’re ready`,
      action: { kind: 'open', label: 'Have a look', url: '/care/names' },
      at: now,
    });
  }

  if (x.love) {
    out.push({
      key: 'love',
      tier: 1,
      icon: 'heart',
      title: 'Love from your family',
      body: x.love === 1 ? 'Someone sent you love' : `${x.love} new messages of love`,
      action: { kind: 'open', label: 'Read', url: '/settings/blessings' },
      at: now,
    });
  }

  const letter = x.partnerLetters[0];
  if (letter && now - Date.parse(letter.at) < 7 * DAY) {
    out.push({
      key: `letter:${letter.id}`,
      tier: 1,
      icon: 'mail',
      title: 'A letter from your partner',
      body: 'Shared with you, for your little one',
      action: { kind: 'open', label: 'Read', url: '/care/letters' },
      at: Date.parse(letter.at),
    });
  }

  if (x.requests) {
    out.push({
      key: `requests:${x.requests}`,
      tier: 1,
      icon: 'people',
      title: x.requests === 1 ? 'Someone asked to join' : `${x.requests} people asked to join`,
      body: 'Check the 4-digit number together before letting them in',
      action: { kind: 'open', label: 'Open', url: '/settings/circle' },
      at: now,
    });
  }

  if (x.familyNudge) {
    out.push({
      key: nudgeKey(now),
      tier: 3,
      icon: 'sparkles',
      title: 'Free or Family?',
      body: 'Free stays free. See what Family adds: grandparents following along, every name and every trend',
      action: { kind: 'open', label: 'Compare plans', url: '/plans?reason=explore' },
      at: now,
    });
  }

  // Just started: say what it is, once.
  if (x.trial?.daysLeft != null && x.trial.daysLeft >= 28) {
    out.push({
      key: `trial-start:${x.trial.until}`,
      tier: 3,
      icon: 'star',
      title: `You have ${x.trial.daysLeft} days of Family`,
      body: 'The family circle, all names and every trend, free. No card, no commitment',
      action: { kind: 'open', label: 'What’s included', url: '/settings/plan' },
      at: now,
    });
  }

  // From a week before the end; each day's count is its own item, so "Done" hides it for that day only.
  if (x.trial?.daysLeft != null && x.trial.daysLeft <= TRIAL_NOTICE_DAYS && !x.trial.calm) {
    const d = x.trial.daysLeft;
    out.push({
      key: `trial:${x.trial.until}:${d}`,
      tier: 2,
      icon: 'star',
      title: d <= 1 ? 'Your Family trial ends today' : `Your Family trial ends in ${d} days`,
      body: 'Keep the family circle, all names and every trend. If you don’t, you carry on with Free and nothing you wrote goes away',
      action: { kind: 'open', label: 'Keep Family', url: '/settings/plan' },
      at: now,
    });
  }

  if (x.notifyChoice == null) {
    out.push({
      key: 'choose',
      tier: 2,
      icon: 'notifications',
      title: 'New: reminders you can answer',
      body: 'A night diary, questions before visits, and more. Add a line right from the notification',
      action: { kind: 'suggested', label: 'Turn on suggested' },
      also: { label: 'Choose myself', url: '/settings/notifications' },
      at: now,
    });
  }

  if (x.diaryPaused && x.remindersEnabled) {
    out.push({
      key: 'diary-paused',
      tier: 3,
      icon: 'moon',
      title: 'The night diary is taking a break',
      body: 'It paused after a few quiet evenings',
      action: { kind: 'diaryOn', label: 'Turn it back on' },
      at: now,
    });
  }

  const done = new Set(x.done);
  return out.filter((i) => !done.has(i.key)).sort((a, b) => a.tier - b.tier || a.at - b.at);
}

/** "Done" keeps the last few keys only: old ones can't come back anyway. */
export const markDone = (done: string[], key: string) => [...done.filter((k) => k !== key), key].slice(-50);
