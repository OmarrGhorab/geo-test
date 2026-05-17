import { create } from 'zustand';
import {
  PartyPlayer,
  Evidence,
  PartyPhase,
  PlayerGuess,
  LatLng,
  TeamMode,
  GameMode,
  SuspectedRegion,
  Difficulty,
  EvidenceCategory,
} from '../types';
import { getSocket } from '../lib/socket';

interface PartyState {
  roomCode: string | null;
  me: PartyPlayer | null;
  players: PartyPlayer[];
  mode: TeamMode | null;
  maxPlayers: number;
  hostId: string | null;
  phase: PartyPhase;
  gameMode: GameMode | null;
  difficulty: Difficulty;
  timerDuration: number;
  timerRemaining: number;
  evidence: Evidence[];
  regionVotes: Record<string, SuspectedRegion>;
  lastPing: { playerName: string; timestamp: number } | null;
  currentRound: number;
  totalRounds: number;
  targetLocation: LatLng | null;
  finalGuesses: PlayerGuess[];
  explorationPaths: Record<string, LatLng[]>;
  sharedGuessLocation: LatLng | null;
  sharedGuessMovedBy: string | null;
  teamScore: number;

  createRoom: (playerName: string, mode?: TeamMode, gameMode?: GameMode, difficulty?: Difficulty) => void;
  joinRoom: (roomCode: string, playerName: string) => void;
  leaveRoom: () => void;
  startMatch: () => void;
  updateStatus: (status: PartyPlayer['status']) => void;
  updateLocation: (imageId: string, location: LatLng) => void;
  addEvidence: (content: string, category: EvidenceCategory, type?: 'note' | 'screenshot', image?: string) => void;
  pinEvidence: (evidenceId: string) => void;
  reactToEvidence: (evidenceId: string, emoji: string) => void;
  voteRegion: (region: SuspectedRegion) => void;
  sendCluePing: () => void;
  moveSharedGuess: (location: LatLng) => void;
  submitFinalGuess: (location: LatLng) => void;
  nextRound: () => void;
  setPhase: (phase: PartyPhase) => void;
  setDifficulty: (difficulty: Difficulty) => void;
}

export const usePartyStore = create<PartyState>((set, get) => {
  const socket = getSocket();

  socket.on('room-joined', ({ code, players, me, phase, currentRound, totalRounds, actualLocation, mode, gameMode, timerDuration, maxPlayers, evidence, regionVotes, difficulty, sharedGuessLocation, sharedGuessMovedBy, hostId }) => {
    set({
      roomCode: code,
      players,
      me,
      phase,
      currentRound: currentRound || 0,
      totalRounds: totalRounds || 5,
      targetLocation: actualLocation || null,
      mode: mode || 'DUO',
      gameMode: gameMode || 'FAST',
      difficulty: difficulty || 'MEDIUM',
      timerDuration: timerDuration || 0,
      timerRemaining: timerDuration || 0,
      maxPlayers: maxPlayers || 2,
      hostId: hostId || null,
      evidence: evidence || [],
      regionVotes: regionVotes || {},
      sharedGuessLocation: sharedGuessLocation || null,
      sharedGuessMovedBy: sharedGuessMovedBy || null,
    });
  });

  socket.on('players-updated', (players: PartyPlayer[]) => {
    set({ players });
    const me = players.find((p) => p.id === socket.id);
    if (me) set({ me });
  });
  socket.on('host-updated', (hostId: string) => set({ hostId }));

  socket.on('match-started', ({ actualLocation, players, currentRound, totalRounds, timerDuration, difficulty }) => {
    set({
      phase: 'EXPLORING',
      targetLocation: actualLocation,
      players,
      currentRound,
      totalRounds,
      difficulty: difficulty || 'MEDIUM',
      timerDuration: timerDuration || 0,
      timerRemaining: timerDuration || 0,
      finalGuesses: [],
      evidence: [],
      regionVotes: {},
      explorationPaths: {},
      sharedGuessLocation: null,
      sharedGuessMovedBy: null,
      teamScore: 0,
    });

    const me = players.find((p: PartyPlayer) => p.id === socket.id);
    if (me) set({ me });
  });

  socket.on('timer-tick', (remaining: number) => {
    set({ timerRemaining: remaining });
  });

  socket.on('timer-expired', () => {
    set({ phase: 'GUESSING', timerRemaining: 0 });
  });

  socket.on('evidence-received', (evidence: Evidence[]) => set({ evidence }));
  socket.on('evidence-pinned', (evidence: Evidence[]) => set({ evidence }));
  socket.on('evidence-reacted', (evidence: Evidence[]) => set({ evidence }));

  socket.on('region-votes-updated', (regionVotes: Record<string, SuspectedRegion>) => {
    set({ regionVotes });
  });

  socket.on('clue-ping-received', (lastPing: { playerName: string; timestamp: number }) => {
    set({ lastPing });
  });

  socket.on('shared-guess-moved', ({ location, movedBy }) => {
    set({ sharedGuessLocation: location, sharedGuessMovedBy: movedBy });
  });

  socket.on('paths-updated', (explorationPaths: Record<string, LatLng[]>) => {
    set({ explorationPaths });
  });

  socket.on('phase-changed', (data: any) => {
    if (typeof data === 'string') {
      set({ phase: data as PartyPhase });
    } else {
      set({ phase: data.phase, currentRound: data.round });
    }
  });

  socket.on('guess-submitted', ({ playerId }: { playerId: string }) => {
    set((state) => ({
      players: state.players.map((p) => (p.id === playerId ? { ...p, status: 'Guessing' as const } : p)),
    }));
  });

  socket.on('guess-results', (payload: any) => {
    if (Array.isArray(payload)) {
      set({ finalGuesses: payload, phase: 'RESULT' });
      return;
    }
    set({
      finalGuesses: payload.results || [],
      targetLocation: payload.actualLocation || get().targetLocation,
      explorationPaths: payload.paths || {},
      sharedGuessLocation: payload.sharedGuessLocation || null,
      teamScore: payload.teamScore || 0,
      phase: 'RESULT',
    });
  });

  socket.on('game-over', ({ finalScores }: { finalScores: PlayerGuess[] }) => {
    set({ finalGuesses: finalScores, phase: 'RESULT' });
  });

  socket.on('error', (message: string) => {
    alert(`Party Error: ${message}`);
  });

  return {
    roomCode: null,
    me: null,
    players: [],
    mode: null,
    gameMode: null,
    difficulty: 'MEDIUM',
    timerDuration: 0,
    timerRemaining: 0,
    maxPlayers: 2,
    hostId: null,
    phase: 'LOBBY',
    evidence: [],
    regionVotes: {},
    lastPing: null,
    currentRound: 1,
    totalRounds: 5,
    targetLocation: null,
    finalGuesses: [],
    explorationPaths: {},
    sharedGuessLocation: null,
    sharedGuessMovedBy: null,
    teamScore: 0,

    createRoom: (playerName, mode = 'DUO', gameMode = 'FAST', difficulty = 'MEDIUM') => {
      socket.connect();
      socket.emit('create-room', { playerName, mode, gameMode, difficulty });
    },

    joinRoom: (code, playerName) => {
      socket.connect();
      socket.emit('join-room', { code, playerName });
    },

    leaveRoom: () => {
      socket.emit('leave-room');
      socket.disconnect();
      set({ roomCode: null, me: null, players: [], phase: 'LOBBY', mode: null, maxPlayers: 2 });
    },

    startMatch: () => {
      socket.emit('start-match', {});
    },

    updateStatus: (status) => socket.emit('update-status', status),

    updateLocation: (imageId, location) => {
      set((state) => {
        const prev = state.explorationPaths[state.me?.id || ''] || [];
        const next = state.me?.id ? { ...state.explorationPaths, [state.me.id]: [...prev, location] } : state.explorationPaths;
        return { explorationPaths: next };
      });
      socket.emit('update-location', { imageId, location });
    },

    addEvidence: (content, category, type = 'note', image) => {
      socket.emit('submit-evidence', { type, content, category, tags: [category], image });
    },

    pinEvidence: (evidenceId) => socket.emit('pin-evidence', { evidenceId }),

    reactToEvidence: (evidenceId, emoji) => socket.emit('react-evidence', { evidenceId, emoji }),

    voteRegion: (region) => socket.emit('vote-region', { region }),

    sendCluePing: () => socket.emit('clue-ping'),

    moveSharedGuess: (location) => socket.emit('move-shared-guess', { location }),

    submitFinalGuess: (location) => {
      const { me, sharedGuessLocation, hostId } = get();
      const isHost = hostId === me?.id;
      if (!isHost) return;
      socket.emit('submit-guess', { location: sharedGuessLocation || location });
    },

    nextRound: () => socket.emit('next-round'),

    setPhase: (newPhase) => socket.emit('set-phase', newPhase),

    setDifficulty: (difficulty) => set({ difficulty }),
  };
});

