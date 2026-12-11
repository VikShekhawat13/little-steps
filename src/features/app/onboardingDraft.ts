import { create } from 'zustand';

/** Answers collected across onboarding steps; saved together at the final step. */
type Draft = {
  nickname: string;
  dateMode: 'due' | 'lmp';
  dueDate: string | null;
  lmpDate: string | null;
  update: (patch: Partial<Omit<Draft, 'update'>>) => void;
};

export const useOnboardingDraft = create<Draft>((set) => ({
  nickname: '',
  dateMode: 'due',
  dueDate: null,
  lmpDate: null,
  update: (patch) => set(patch),
}));
