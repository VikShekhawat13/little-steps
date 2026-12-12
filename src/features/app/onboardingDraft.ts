import { create } from 'zustand';

import type { VaccineChoice } from '@/features/baby/welcome';

/** Answers collected across onboarding steps; saved together at the final step. */
type Draft = {
  stage: 'pregnant' | 'parent';
  nickname: string;
  dateMode: 'due' | 'lmp';
  dueDate: string | null;
  lmpDate: string | null;
  babyName: string;
  birthDate: string | null;
  vaccines: VaccineChoice;
  update: (patch: Partial<Omit<Draft, 'update'>>) => void;
};

export const useOnboardingDraft = create<Draft>((set) => ({
  stage: 'pregnant',
  nickname: '',
  dateMode: 'due',
  dueDate: null,
  lmpDate: null,
  babyName: '',
  birthDate: null,
  vaccines: null,
  update: (patch) => set(patch),
}));
