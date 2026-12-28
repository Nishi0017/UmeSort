import { grades } from './config.js';

export const recordKey = 'umesort.best.v1';

export interface Round {
  score: number;
  correct: number;
  wrong: number;
  bruised: number;
}

export function currentRecord(): number | null {
  try {
    const stored = localStorage.getItem(recordKey);
    if (stored !== null && /^-?\d+$/.test(stored) && Number.isSafeInteger(Number(stored))) return Number(stored);
  } catch {
    // Storage may be blocked on the user's browser.
  }
  return null;
}

export function saveRecord(score: number): number {
  const best = Math.max(currentRecord() ?? score, score);
  try {
    localStorage.setItem(recordKey, String(best));
  } catch {
    // The current round can still show its result when storage is blocked.
  }
  return best;
}

export function newRound(): Round {
  return { score: 0, correct: 0, wrong: 0, bruised: 0 };
}

export function gradeFor(diameter: number): number {
  return grades.findIndex(({ min, max }) => diameter >= min && diameter < max);
}

export function sortFruit(round: Round, diameter: number, box: number): boolean {
  const correct = gradeFor(diameter) === box;
  if (correct) round.correct++;
  else round.wrong++;
  round.score += correct ? 100 : -100;
  return correct;
}

export function stainFruit(round: Round): void {
  round.bruised++;
  round.score -= 25;
}
