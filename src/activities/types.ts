import type { Activity } from '../content/schema';
export type { Mode } from '../content/schema';
import type { Mode } from '../content/schema';

export type Rating = 'happy' | 'ok' | 'unsure';

export type ActivityResult = {
  activityId: string;
  correct: number;
  total: number;
  mistakes: string[];
  mode: Mode;
  rating?: Rating;
  at: string;
};

export type ActivityProps<A = Activity> = {
  activity: A;
  mode: Mode;
  onComplete(r: Omit<ActivityResult, 'activityId' | 'mode' | 'at'>): void;
};
