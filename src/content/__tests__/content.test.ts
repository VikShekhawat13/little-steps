import { addAge } from '@/lib/dates';
import { checklistPacks } from '../checklists';
import { buyingGuides } from '../essentials';
import { hintFor, schedulePacks } from '../schedules';
import { allIdeas, ideaFor } from '../weekIdeas';

const names = (id: string, when: string) => schedulePacks.find((p) => p.id === id)!.items.filter((i) => i.when === when).map((i) => i.ref);

describe('vaccine and test lists', () => {
  it('have unique refs, a source, a version and valid ages in order', () => {
    for (const p of schedulePacks) {
      expect(new Set(p.items.map((i) => i.ref)).size).toBe(p.items.length);
      expect(p.source).toBeTruthy();
      expect(p.version).toMatch(/^\d{4}\.\d{2}$/);
      for (const i of p.items) if (i.after) expect(() => addAge('2030-01-01', i.after!)).not.toThrow();
      if (p.subject === 'child') {
        const dates = p.items.map((i) => addAge('2030-01-01', i.after!));
        expect(dates).toEqual([...dates].sort());
      }
    }
  });

  it('match the national schedule (March 2026)', () => {
    expect(names('child-uip', 'At birth')).toEqual(['bcg', 'opv0', 'hepb0']);
    expect(names('child-uip', '6 weeks')).toEqual(['opv1', 'penta1', 'rvv1', 'fipv1', 'pcv1']);
    expect(names('child-uip', '10 weeks')).toEqual(['opv2', 'penta2', 'rvv2']);
    expect(names('child-uip', '14 weeks')).toEqual(['opv3', 'penta3', 'fipv2', 'rvv3', 'pcv2']);
    expect(names('child-uip', '16 to 24 months')).toEqual(['mr2', 'dptb1', 'opvb', 'je2']);
  });

  it('match the IAP 2025 schedule', () => {
    expect(names('child-iap', '6 weeks')).toEqual(['dtp1', 'ipv1', 'hib1', 'hepb2', 'rv1', 'pcv1']);
    expect(names('child-iap', '9 months')).toEqual(['mmr1']);
    expect(names('child-iap', '15 months')).toEqual(['mmr2', 'var1', 'pcvb']);
    expect(names('child-iap', '4 to 6 years')).toEqual(['dtpb2', 'ipvb2', 'mmr3']);
  });

  it('label each child list by its own origin', () => {
    const tags = (id: string) => [...new Set(schedulePacks.find((p) => p.id === id)!.items.map((i) => i.category))];
    expect(tags('child-uip')).toEqual(['national_uip']);
    expect(tags('child-iap')).toEqual(['recommended_iap']);
  });

  it('explain an item by its reference', () => {
    expect(hintFor('child-uip:bcg')).toBe('Tuberculosis');
    expect(hintFor(null)).toBeNull();
  });
});

it('checklists have no repeated items and fit the text limit', () => {
  for (const p of checklistPacks) {
    const texts = p.items.map((i) => (typeof i === 'string' ? i : i[0]));
    expect(new Set(texts).size).toBe(texts.length);
    for (const t of texts) expect(t.length).toBeLessThanOrEqual(160);
  }
});

describe('baby arrival buying tips', () => {
  const texts = checklistPacks.find((p) => p.kind === 'baby_essentials')!.items.map((i) => (typeof i === 'string' ? i : i[0]));

  it('cover every item, and nothing else', () => {
    expect(Object.keys(buyingGuides).sort()).toEqual([...texts].sort());
  });

  it('never point to one brand, and keep them in A to Z order', () => {
    for (const { brands } of Object.values(buyingGuides)) {
      if (!brands) continue;
      expect(brands.length).toBeGreaterThanOrEqual(3);
      expect(brands).toEqual([...brands].sort((a, b) => a.localeCompare(b)));
    }
  });

  it('name no brands for feeding items', () => {
    for (const g of Object.values(buyingGuides)) if (g.section === 'Feeding') expect(g.brands).toBeUndefined();
  });
});

describe('weekly ideas', () => {
  it('there is one for every week and every role, and it changes from week to week', () => {
    for (const role of ['mom', 'dad', 'parent', null] as const) {
      for (let w = 0; w <= 43; w++) expect(ideaFor(w, role).text.length).toBeGreaterThan(10);
      for (let w = 5; w < 40; w++) expect(ideaFor(w, role).text).not.toBe(ideaFor(w + 1, role).text);
    }
    expect(ideaFor(20, 'mom').text).toContain('Halfway');
  });
  it('are short, and never about health, boy or girl, or having missed something', () => {
    for (const { text } of allIdeas()) {
      expect(text.length).toBeLessThan(80);
      expect(text).not.toMatch(/\b(vitamin|exercise|diet|eat|drink|medicine|weight|pain|symptom|doctor|boy|girl|son|daughter|gender|must|forgot|missed|don’t)\b/i);
    }
  });
});
