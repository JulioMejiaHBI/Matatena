export type PlayerType = 'human' | 'ai';

export interface Player {
  name: string;
  type: PlayerType;
  grid: number[][]; // 3 columns, each an array of numbers (max 3)
  score: number;
}

export interface GameState {
  players: [Player, Player];
  currentPlayerIndex: number;
  currentDieValue: number | null;
  isGameOver: boolean;
  winner: Player | null;
  gameMode: 'pvp' | 'pve' | null;
  isRolling: boolean;
}

export const DICE_VALUES = [1, 2, 3, 4, 5, 6];

export function calculateColumnScore(column: number[]): number {
  const counts: Record<number, number> = {};
  column.forEach(val => {
    counts[val] = (counts[val] || 0) + 1;
  });

  let score = 0;
  Object.entries(counts).forEach(([valStr, count]) => {
    const val = parseInt(valStr);
    if (count === 1) {
      score += val;
    } else if (count === 2) {
      score += (val + val) * 2;
    } else if (count === 3) {
      score += (val + val + val) * 3;
    }
  });
  return score;
}

export function calculateTotalScore(grid: number[][]): number {
  return grid.reduce((total, col) => total + calculateColumnScore(col), 0);
}
