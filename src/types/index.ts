export type LatLng = {
  lat: number;
  lng: number;
};

export type EvidenceCategory = 'Language' | 'Road' | 'Terrain' | 'Architecture' | 'Vegetation' | 'Misc';

export type SuspectedRegion =
  | 'Europe'
  | 'Balkans'
  | 'Middle East'
  | 'North Africa'
  | 'South America'
  | 'East Asia'
  | 'North America'
  | 'Southeast Asia'
  | 'Oceania'
  | 'Sub-Saharan Africa';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type GamePhase = 'IDLE' | 'LOADING' | 'EXPLORING' | 'GUESSING' | 'RESULT';

export interface GameState {
  phase: GamePhase;
  round: number;
  totalRounds: number;
  currentImageId: string | null;
  actualLocation: LatLng | null;
  guessLocation: LatLng | null;
  distanceKm: number | null;
  scores: number[];
  
  // Actions
  startGame: () => void;
  setImageLoaded: (imageId: string, location: LatLng) => void;
  updatePlayerPosition: (location: LatLng) => void;
  openGuessMap: () => void;
  cancelGuess: () => void;
  confirmGuess: (location: LatLng) => void;
  nextRound: () => void;
  endGame: () => void;
}

// Multiplayer types
export type PlayerStatus = 'Exploring' | 'Viewing Evidence' | 'Guessing' | 'Voted';

export type PartyPlayer = {
  id: string;
  name: string;
  status: PlayerStatus;
  imageId: string | null;
  spawnLocation: LatLng | null;
  score: number;
  suspectedRegion: string | null;
  cursorLocation?: LatLng;
};

export type Evidence = {
  id: string;
  playerId: string;
  playerName: string;
  type: 'note' | 'screenshot';
  content: string;
  image?: string;
  category: EvidenceCategory;
  pinned: boolean;
  reactions: Record<string, string[]>; // emoji -> array of player names
  timestamp: number;
};

export type PartyPhase = 'LOBBY' | 'LOADING' | 'EXPLORING' | 'GUESSING' | 'RESULT';

export type PlayerGuess = {
  playerId: string;
  playerName: string;
  location: LatLng;
  distanceKm: number;
  score: number;
};

export type SpawnRegion = {
  name: string;
  bbox: [number, number, number, number]; // [min_lng, min_lat, max_lng, max_lat]
  tier?: Difficulty;
};

export type TeamMode = 'SOLO' | 'DUO' | 'TRIO' | 'SQUAD';

export type TeamModeConfig = {
  label: string;
  maxPlayers: number;
  icon: string;
};

export const TEAM_MODE_CONFIG: Record<TeamMode, TeamModeConfig> = {
  SOLO: { label: 'SOLO', maxPlayers: 1, icon: '👤' },
  DUO: { label: 'DUO', maxPlayers: 2, icon: '👥' },
  TRIO: { label: 'TRIO', maxPlayers: 3, icon: '👥' },
  SQUAD: { label: 'SQUAD', maxPlayers: 4, icon: '👥' },
};

export type GameMode = 'FAST' | 'NORMAL';

export type GameModeConfig = {
  label: string;
  icon: string;
  description: string;
};

export const GAME_MODE_CONFIG: Record<GameMode, GameModeConfig> = {
  FAST: { 
    label: 'FAST', 
    icon: '⚡', 
    description: 'Timed gameplay for quick rounds' 
  },
  NORMAL: { 
    label: 'NORMAL', 
    icon: '🔍', 
    description: 'No timer, relaxed investigation' 
  }
};

export type DifficultyConfig = {
  label: string;
  description: string;
};

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  EASY: {
    label: 'Easy',
    description: 'Famous cities with dense clues'
  },
  MEDIUM: {
    label: 'Medium',
    description: 'Mixed areas and clue quality'
  },
  HARD: {
    label: 'Hard',
    description: 'Rural offsets and fewer clear clues'
  }
};

export const TIMER_DURATIONS: Record<TeamMode, number> = {
  SOLO: 120,    // 2 min
  DUO: 180,     // 3 min
  TRIO: 240,    // 4 min
  SQUAD: 300,   // 5 min
};
