// Shared types for Qubro Haunted Board.
// Lives in src/shared/ so the Devvit client and server import the same shapes.

import type { DuelMove, DuelSource } from './duel';
export type { DuelSource } from './duel';

export type ThemeId = 'stair-shadows' | 'attic-haunt' | 'cellar-claws';

/** A ladder (up) or ghost hand (down): landing on `from` moves you to `to`. */
export type Jump = {
  from: number;
  to: number;
};

export type DailyBoard = {
  /** UTC date, YYYY-MM-DD. The only input to the generator. */
  date: string;
  /** Day #N shown in the UI (Day #1 = FIRST_DAY). */
  dayNumber: number;
  /** Seed derived from the date. */
  seed: number;
  theme: ThemeId;
  ladders: Jump[];
  ghosts: Jump[];
  /** Tiles that offer a treasure duel (the player may also skip). */
  treasures: number[];
  /** Cobwebs: your next roll is cut in half (rounded up). */
  webs: number[];
  /** Bone traps: fall back a few tiles. */
  traps: Jump[];
  /** Ghost ambushes: a duel you cannot skip. */
  ambushes: number[];
  /** Today's dice sequence: roll #1, #2, #3... identical for every player. */
  dice: number[];
  /** Seeds for the ghost duels, so every player faces the same pattern. */
  duelSeeds: number[];
  /** Rolls needed with today's dice if the player never uses a charm or a duel. */
  par: number;
  /** Fewest rolls possible with perfect dice (graph shortest path). */
  minRolls: number;
};


// ---------- Game state machine ----------

export type DuelReward = 'charm' | 'steps';

/** One player decision. A full run is an array of these; the server replays it. */
export type Action =
  | { k: 'roll' }
  | { k: 'ghost'; useCharm: boolean }
  | { k: 'treasure'; accept: boolean }
  | { k: 'duel'; moves: DuelMove[]; reward: DuelReward };

export type Phase = 'roll' | 'ghost' | 'treasure' | 'duel' | 'done';

export type GameState = {
  pos: number;
  /** Rolls used so far (also the index of the next die). */
  rolls: number;
  charms: number;
  phase: Phase;
  /** Set while a ghost, treasure or duel decision is open. */
  pending: { tile: number; to: number; source?: DuelSource } | null;
  /** Treasure tiles already resolved this run (each offers one duel). */
  treasuresUsed: number[];
  /** Ambush tiles already fought this run. */
  ambushesUsed: number[];
  /** True after stepping in a cobweb: the next roll is halved. */
  webbed: boolean;
  duelsPlayed: number;
  duelsWon: number;
  /** Chest and ambush fights so far: decides which of Duels 1-3 comes next. */
  guardDuels: number;
  skipped: number;
  grabs: number;
  charmsUsed: number;
};

export type GameEvent =
  | { type: 'roll'; die: number; from: number; to: number; halvedFrom?: number }
  | { type: 'web'; tile: number }
  | { type: 'trap'; from: number; to: number }
  | { type: 'ambush'; tile: number }
  | { type: 'hazard'; source: 'ghost' | 'web' | 'trap'; tile: number }
  | { type: 'escape'; source: 'ghost' | 'web' | 'trap'; tile: number }
  | { type: 'ladder'; from: number; to: number }
  | { type: 'ghostGrab'; from: number; to: number }
  | { type: 'ghostBlocked'; tile: number }
  | { type: 'ghostChoice'; tile: number; to: number }
  | { type: 'treasure'; tile: number }
  | { type: 'skip'; tile: number }
  | { type: 'duelStart'; tile: number }
  | { type: 'duelWin'; reward: DuelReward | null }
  | { type: 'duelLose'; from: number; to: number }
  | { type: 'bonusSteps'; from: number; to: number }
  | { type: 'finish'; rolls: number };

export type RunStats = {
  rolls: number;
  duelsPlayed: number;
  duelsWon: number;
  skipped: number;
  grabs: number;
  charmsUsed: number;
};
