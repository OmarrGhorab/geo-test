import { create } from 'zustand';
import { PartyPlayer, Evidence, PartyPhase, PlayerGuess, LatLng, SpawnRegion, TeamMode, GameMode } from '../types';
import { getSocket } from '../lib/socket';
import { SPAWN_REGIONS } from '../lib/constants';


interface PartyState {
  roomCode: string | null;
  me: PartyPlayer | null;
  players: PartyPlayer[];
  mode: TeamMode | null;
  maxPlayers: number;
  phase: PartyPhase;
  gameMode: GameMode | null;
  timerDuration: number;
  timerRemaining: number;
  evidence: Evidence[];
  currentRound: number;
  totalRounds: number;
  targetLocation: LatLng | null;
  finalGuesses: PlayerGuess[];
  selectedRegion: SpawnRegion | null;

  
  // Actions
  createRoom: (playerName: string, mode?: TeamMode, gameMode?: GameMode) => void;
  joinRoom: (roomCode: string, playerName: string) => void;
  leaveRoom: () => void;
  startMatch: () => void;
  updateStatus: (status: PartyPlayer['status']) => void;
  updateLocation: (imageId: string, location: LatLng) => void;
  addEvidence: (content: string, tags: string[], type?: 'note' | 'screenshot', image?: string) => void;
  submitFinalGuess: (location: LatLng) => void;
  nextRound: () => void;
  setPhase: (phase: PartyPhase) => void;
  setSelectedRegion: (region: SpawnRegion | null) => void;

}

export const usePartyStore = create<PartyState>((set, get) => {
  const socket = getSocket();

  // Socket Listeners
  socket.on('room-joined', ({ code, players, me, phase, currentRound, totalRounds, actualLocation, mode, gameMode, timerDuration, maxPlayers, evidence }) => {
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
      timerDuration: timerDuration || 0,
      timerRemaining: timerDuration || 0,
      maxPlayers: maxPlayers || 2,
      evidence: evidence || []
    });
    console.log('[Store] Room joined, evidence synced:', (evidence || []).length);
  });

  socket.on('players-updated', (players: PartyPlayer[]) => {
    set({ players });
    const me = players.find(p => p.id === socket.id);
    if (me) set({ me });
  });

  socket.on('match-started', ({ actualLocation, players, currentRound, totalRounds, timerDuration }) => {
    set({ 
      phase: 'EXPLORING', 
      targetLocation: actualLocation, 
      players,
      currentRound,
      totalRounds,
      timerDuration: timerDuration || 0,
      timerRemaining: timerDuration || 0,
      finalGuesses: [], 
      evidence: [] 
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

  socket.on('evidence-received', (evidence: Evidence[]) => {
    console.log('[Store] Evidence received:', evidence.length);
    evidence.forEach(item => {
      if (item.image) console.log(`[Store] Clue ${item.id} has image, size:`, item.image.length);
    });
    set({ evidence });
  });

  socket.on('phase-changed', (data: any) => {
    if (typeof data === 'string') {
      set({ phase: data as PartyPhase });
    } else {
      set({ phase: data.phase, currentRound: data.round });
    }
  });

  socket.on('guess-submitted', ({ playerId }: { playerId: string }) => {
    set(state => ({
      players: state.players.map(p => 
        p.id === playerId ? { ...p, status: 'Guessing' as const } : p
      )
    }));
  });

  socket.on('guess-results', (results: PlayerGuess[]) => {
    set({ finalGuesses: results, phase: 'RESULT' });
  });

  socket.on('game-over', ({ finalScores }: { finalScores: PlayerGuess[] }) => {
    console.log('[Store] Game over event received, showing final results');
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
    timerDuration: 0,
    timerRemaining: 0,
    maxPlayers: 2,
    phase: 'LOBBY',
    evidence: [],
    currentRound: 1,
    totalRounds: 5,
    targetLocation: null,
    finalGuesses: [],
    selectedRegion: null,


    createRoom: (playerName, mode = 'DUO', gameMode = 'FAST') => {
      socket.connect();
      socket.emit('create-room', { playerName, mode, gameMode });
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
      const { selectedRegion } = get();
      const region = selectedRegion || SPAWN_REGIONS[Math.floor(Math.random() * SPAWN_REGIONS.length)];
      
      // Check if force is being used (will be set via event listener in PartyLobby)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const force = (get() as any).forceStart || false;
      
      console.log('Starting match with region:', region.name);
      socket.emit('start-match', { region, force });
    },

    setSelectedRegion: (region) => {
      set({ selectedRegion: region });
    },


    updateStatus: (status) => {
      socket.emit('update-status', status);
    },

    updateLocation: (imageId, location) => {
      socket.emit('update-location', { imageId, location });
    },

    addEvidence: (content, tags, type = 'note', image) => {
      console.log('[Store] Submitting evidence:', { type, contentLength: content.length, hasImage: !!image });
      socket.emit('submit-evidence', { type, content, tags, image });
    },

    submitFinalGuess: (location) => {
      socket.emit('submit-guess', { location });
    },

    nextRound: () => {
      socket.emit('next-round');
    },
    
    setPhase: (newPhase) => {
      socket.emit('set-phase', newPhase);
    },
  };
});
