import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import path from 'path';
import { SPAWN_REGIONS } from '../src/lib/constants';

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const MAPILLARY_TOKEN = process.env.NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN;
const PORT = process.env.PORT || 3002;
const MATCH_START_TIMEOUT_MS = 12000;
const MAPILLARY_REQUEST_TIMEOUT_MS = 5000;

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  maxHttpBufferSize: 8e6,
});

type LatLng = { lat: number; lng: number };
type PlayerStatus = 'Exploring' | 'Viewing Evidence' | 'Guessing';
type EvidenceCategory = 'Language' | 'Road' | 'Terrain' | 'Architecture' | 'Vegetation' | 'Misc';
type SuspectedRegion =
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
type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

type Player = {
  id: string;
  name: string;
  status: PlayerStatus;
  imageId: string | null;
  spawnLocation: LatLng | null;
  score: number;
  cursor: LatLng | null;
};

type MapillaryImage = { id: string; location: LatLng };

type Evidence = {
  id: string;
  playerId: string;
  playerName: string;
  type: 'note' | 'screenshot';
  content: string;
  image?: string;
  tags: string[];
  category: EvidenceCategory;
  pinned: boolean;
  reactions: Record<string, string[]>;
  timestamp: number;
};

type TeamMode = 'SOLO' | 'DUO' | 'TRIO' | 'SQUAD';
type GameMode = 'FAST' | 'NORMAL';

type SpawnRegion = {
  name: string;
  bbox: [number, number, number, number];
  tier?: Difficulty;
};

const TEAM_MODE_CONFIG: Record<TeamMode, { label: string; maxPlayers: number }> = {
  SOLO: { label: 'SOLO', maxPlayers: 1 },
  DUO: { label: 'DUO', maxPlayers: 2 },
  TRIO: { label: 'TRIO', maxPlayers: 3 },
  SQUAD: { label: 'SQUAD', maxPlayers: 4 },
};

const TIMER_DURATIONS: Record<TeamMode, number> = {
  SOLO: 120,
  DUO: 180,
  TRIO: 240,
  SQUAD: 300,
};

type Room = {
  code: string;
  hostId: string;
  mode: TeamMode;
  gameMode: GameMode;
  difficulty: Difficulty;
  timerDuration: number;
  timerEndTime: number | null;
  timerInterval: NodeJS.Timeout | null;
  maxPlayers: number;
  players: Map<string, Player>;
  evidence: Evidence[];
  regionVotes: Map<string, SuspectedRegion>;
  explorationPaths: Map<string, { points: LatLng[]; lastAt: number }>;
  phase: 'LOBBY' | 'LOADING' | 'EXPLORING' | 'GUESSING' | 'RESULT';
  actualLocation: LatLng | null;
  currentRound: number;
  totalRounds: number;
  sharedGuessLocation: LatLng | null;
  sharedGuessMovedBy: string | null;
  guesses: Map<string, { location: LatLng; score: number; distanceKm: number }>;
};

interface CreateRoomData {
  playerName: string;
  mode?: TeamMode;
  gameMode?: GameMode;
  difficulty?: Difficulty;
}

interface JoinRoomData {
  code: string;
  playerName: string;
}

interface StartMatchData {
  region?: SpawnRegion;
  force?: boolean;
}

interface SubmitEvidenceData {
  type: 'note' | 'screenshot';
  content: string;
  image?: string;
  tags: string[];
  category: EvidenceCategory;
}

interface SubmitGuessData {
  location: LatLng;
}

const rooms = new Map<string, Room>();
const REGION_KEYS: SuspectedRegion[] = [
  'Europe',
  'Balkans',
  'Middle East',
  'North Africa',
  'South America',
  'East Asia',
  'North America',
  'Southeast Asia',
  'Oceania',
  'Sub-Saharan Africa',
];

function roomOfSocket(socket: any): Room | null {
  const roomCode = (Array.from(socket.rooms) as string[]).find((r) => rooms.has(r));
  return roomCode ? rooms.get(roomCode)! : null;
}

function serializeRegionVotes(room: Room) {
  return Object.fromEntries(room.regionVotes.entries());
}

function serializePaths(room: Room) {
  const data: Record<string, LatLng[]> = {};
  room.explorationPaths.forEach((v, key) => {
    data[key] = v.points;
  });
  return data;
}

function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function evidenceSort(a: Evidence, b: Evidence) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return b.timestamp - a.timestamp;
}

function filteredRegionsForDifficulty(all: SpawnRegion[], difficulty: Difficulty): SpawnRegion[] {
  if (difficulty === 'EASY') {
    const easyByTier = all.filter((r) => r.tier === 'EASY');
    return easyByTier.length > 0 ? easyByTier : all.slice(0, 30);
  }
  if (difficulty === 'HARD') {
    const hardTier = all.filter((r) => r.tier === 'HARD');
    return hardTier.length > 0 ? hardTier : all.slice(Math.max(0, all.length - 30));
  }
  return all;
}

function hardenBbox(bbox: [number, number, number, number]): [number, number, number, number] {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const shrink = 0.85;
  const minSize = 0.08;
  const width = Math.max((maxLng - minLng) * shrink, minSize);
  const height = Math.max((maxLat - minLat) * shrink, minSize);
  const centerLng = (minLng + maxLng) / 2 + (Math.random() - 0.5) * (maxLng - minLng) * 0.2;
  const centerLat = (minLat + maxLat) / 2 + (Math.random() - 0.5) * (maxLat - minLat) * 0.2;
  return [centerLng - width / 2, centerLat - height / 2, centerLng + width / 2, centerLat + height / 2];
}

async function fetchBaseImage(bbox: [number, number, number, number]): Promise<MapillaryImage | null> {
  if (!MAPILLARY_TOKEN) return null;
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const fields = 'id,geometry,is_pano';
  const centerLng = (minLng + maxLng) / 2;
  const centerLat = (minLat + maxLat) / 2;
  const searchRadii = [0.005, 0.01, 0.015];

  for (const delta of searchRadii) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const maxOffset = Math.min((maxLng - minLng) / 2, (maxLat - minLat) / 2, 0.1);
      const offsetLng = (Math.random() - 0.5) * maxOffset;
      const offsetLat = (Math.random() - 0.5) * maxOffset;
      const searchLng = centerLng + offsetLng;
      const searchLat = centerLat + offsetLat;
      const searchBbox = [searchLng - delta, searchLat - delta, searchLng + delta, searchLat + delta].join(',');
      const url = `https://graph.mapillary.com/images?bbox=${searchBbox}&is_pano=true&fields=${fields}&limit=10&access_token=${MAPILLARY_TOKEN}`;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), MAPILLARY_REQUEST_TIMEOUT_MS);
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);
        const data = await response.json();
        if (data.data && data.data.length > 0) {
          const img = data.data[Math.floor(Math.random() * data.data.length)];
          return { id: img.id, location: { lng: img.geometry.coordinates[0], lat: img.geometry.coordinates[1] } };
        }
      } catch {}
    }
  }

  const smallBbox = [centerLng - 0.01, centerLat - 0.01, centerLng + 0.01, centerLat + 0.01].join(',');
  const url = `https://graph.mapillary.com/images?bbox=${smallBbox}&fields=${fields}&limit=20&access_token=${MAPILLARY_TOKEN}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MAPILLARY_REQUEST_TIMEOUT_MS);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    const data = await response.json();
    if (data.data && data.data.length > 0) {
      const img = data.data[Math.floor(Math.random() * data.data.length)];
      return { id: img.id, location: { lng: img.geometry.coordinates[0], lat: img.geometry.coordinates[1] } };
    }
  } catch {}
  return null;
}

async function fetchNearbyImages(bbox: [number, number, number, number], count: number): Promise<MapillaryImage[]> {
  const base = await fetchBaseImage(bbox);
  if (!base) return [];

  let pool: MapillaryImage[] = [];
  const fields = 'id,geometry,is_pano';
  const searchRadii = [0.005, 0.01, 0.02];

  for (const delta of searchRadii) {
    const nearBbox: [number, number, number, number] = [
      base.location.lng - delta,
      base.location.lat - delta,
      base.location.lng + delta,
      base.location.lat + delta,
    ];
    const url = `https://graph.mapillary.com/images?bbox=${nearBbox.join(',')}&is_pano=true&fields=${fields}&limit=${count * 10}&access_token=${MAPILLARY_TOKEN}`;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), MAPILLARY_REQUEST_TIMEOUT_MS);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      const data = await response.json();
      if (data.data && data.data.length > 0) {
        pool = data.data.map((img: any) => ({ id: img.id, location: { lng: img.geometry.coordinates[0], lat: img.geometry.coordinates[1] } }));
        if (pool.length >= count) break;
      }
    } catch {}
  }

  if (pool.length === 0) return Array(count).fill(base);
  const shuffled = pool.sort(() => Math.random() - 0.5);
  return Array.from({ length: count }, (_, i) => shuffled[i % shuffled.length]);
}

async function tryFetchPlayableImages(
  room: Room,
  candidates: SpawnRegion[],
  useHardBbox: boolean
): Promise<{ images: MapillaryImage[]; picked?: SpawnRegion }> {
  for (const picked of candidates) {
    if (!picked?.bbox || picked.bbox.length !== 4) continue;
    const bbox = useHardBbox ? hardenBbox(picked.bbox) : picked.bbox;
    console.log(
      `[start-match] room=${room.code} picked=${picked.name} difficulty=${room.difficulty} hardBbox=${useHardBbox} bbox=${bbox.join(',')}`
    );
    try {
      const images = await withTimeout(fetchNearbyImages(bbox, room.players.size), MATCH_START_TIMEOUT_MS, 'fetchNearbyImages');
      console.log(`[start-match] room=${room.code} fetched images=${images.length}`);
      if (images.length > 0) return { images, picked };
    } catch (e) {
      console.warn(
        `[start-match] room=${room.code} candidate failed ${picked.name}`,
        e instanceof Error ? e.message : e
      );
    }
  }
  return { images: [] };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timeout: NodeJS.Timeout | null = null;
  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
    });
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

io.on('connection', (socket) => {
  socket.on('create-room', ({ playerName, mode = 'DUO', gameMode = 'FAST', difficulty = 'MEDIUM' }: CreateRoomData) => {
    const code = generateRoomCode();
    const teamMode: TeamMode = mode;
    const maxPlayers = TEAM_MODE_CONFIG[teamMode].maxPlayers;
    const timerDuration = gameMode === 'FAST' ? TIMER_DURATIONS[teamMode] : 0;

    const room: Room = {
      code,
      hostId: socket.id,
      mode: teamMode,
      gameMode,
      difficulty,
      timerDuration,
      timerEndTime: null,
      timerInterval: null,
      maxPlayers,
      players: new Map(),
      evidence: [],
      regionVotes: new Map(),
      explorationPaths: new Map(),
      phase: 'LOBBY',
      actualLocation: null,
      currentRound: 0,
      totalRounds: 5,
      sharedGuessLocation: null,
      sharedGuessMovedBy: null,
      guesses: new Map(),
    };

    room.players.set(socket.id, {
      id: socket.id,
      name: playerName,
      status: 'Exploring',
      imageId: null,
      spawnLocation: null,
      score: 0,
      cursor: null,
    });

    rooms.set(code, room);
    socket.join(code);
    const me = room.players.get(socket.id);

    socket.emit('room-joined', {
      code,
      hostId: room.hostId,
      players: Array.from(room.players.values()),
      me,
      phase: room.phase,
      currentRound: room.currentRound,
      totalRounds: room.totalRounds,
      mode: room.mode,
      gameMode: room.gameMode,
      timerDuration: room.timerDuration,
      maxPlayers: room.maxPlayers,
      evidence: room.evidence,
      regionVotes: serializeRegionVotes(room),
      difficulty: room.difficulty,
      sharedGuessLocation: room.sharedGuessLocation,
      sharedGuessMovedBy: room.sharedGuessMovedBy,
    });
  });

  socket.on('join-room', ({ code, playerName }: JoinRoomData) => {
    const room = rooms.get(code.toUpperCase());
    if (!room) return socket.emit('error', 'Room not found');
    if (room.players.size >= room.maxPlayers) return socket.emit('error', 'Room Full');

    const player: Player = {
      id: socket.id,
      name: playerName,
      status: 'Exploring',
      imageId: null,
      spawnLocation: null,
      score: 0,
      cursor: null,
    };

    room.players.set(socket.id, player);
    socket.join(room.code);

    socket.emit('room-joined', {
      code: room.code,
      hostId: room.hostId,
      players: Array.from(room.players.values()),
      me: player,
      mode: room.mode,
      gameMode: room.gameMode,
      timerDuration: room.timerDuration,
      maxPlayers: room.maxPlayers,
      phase: room.phase,
      currentRound: room.currentRound,
      totalRounds: room.totalRounds,
      actualLocation: room.actualLocation,
      evidence: room.evidence,
      regionVotes: serializeRegionVotes(room),
      difficulty: room.difficulty,
      sharedGuessLocation: room.sharedGuessLocation,
      sharedGuessMovedBy: room.sharedGuessMovedBy,
    });

    io.to(room.code).emit('players-updated', Array.from(room.players.values()));
    io.to(room.code).emit('host-updated', room.hostId);
  });

  socket.on('start-match', async ({ region, force = false }: StartMatchData) => {
    const room = roomOfSocket(socket);
    console.log(
      `[start-match] request room=${room?.code ?? 'none'} host=${room?.hostId === socket.id} players=${room?.players.size ?? 0} maxPlayers=${room?.maxPlayers ?? 0} mode=${room?.mode ?? 'none'}`
    );
    if (!room || room.hostId !== socket.id) return;
    if (!force && room.players.size < room.maxPlayers) {
      const missing = room.maxPlayers - room.players.size;
      console.warn(`[start-match] blocked room=${room.code} missingPlayers=${missing}`);
      io.to(room.code).emit('error', `Cannot start yet: room mode is ${room.mode} (${room.maxPlayers} players). Need ${missing} more player${missing === 1 ? '' : 's'}.`);
      return;
    }

    room.phase = 'LOADING';
    room.currentRound += 1;
    io.to(room.code).emit('phase-changed', { phase: 'LOADING', round: room.currentRound });

    try {
      const pool = filteredRegionsForDifficulty(SPAWN_REGIONS as SpawnRegion[], room.difficulty);
      const attempts: SpawnRegion[] = [];
      if (region) attempts.push(region);
      let pickGuard = 0;
      while (attempts.length < 4 && pool.length > 0 && pickGuard < 40) {
        pickGuard += 1;
        const candidate = pool[Math.floor(Math.random() * pool.length)];
        if (!attempts.find((r) => r.name === candidate.name)) attempts.push(candidate);
      }
      let { images, picked } = await tryFetchPlayableImages(room, attempts, room.difficulty === 'HARD');
      // HARD fallback #1: same candidates without hard bbox shrinking
      if (images.length === 0 && room.difficulty === 'HARD') {
        console.warn(`[start-match] room=${room.code} hard fallback -> normal bbox same candidates`);
        ({ images, picked } = await tryFetchPlayableImages(room, attempts, false));
      }
      // HARD fallback #2: medium candidate pool
      if (images.length === 0 && room.difficulty === 'HARD') {
        const mediumPool = filteredRegionsForDifficulty(SPAWN_REGIONS as SpawnRegion[], 'MEDIUM');
        const mediumAttempts: SpawnRegion[] = [];
        let mediumPickGuard = 0;
        while (mediumAttempts.length < 4 && mediumPool.length > 0 && mediumPickGuard < 40) {
          mediumPickGuard += 1;
          const candidate = mediumPool[Math.floor(Math.random() * mediumPool.length)];
          if (!mediumAttempts.find((r) => r.name === candidate.name)) mediumAttempts.push(candidate);
        }
        console.warn(`[start-match] room=${room.code} hard fallback -> medium pool`);
        ({ images, picked } = await tryFetchPlayableImages(room, mediumAttempts, false));
      }

      if (images.length === 0) {
        room.currentRound -= 1;
        room.phase = 'LOBBY';
        io.to(room.code).emit('phase-changed', { phase: 'LOBBY', round: room.currentRound });
        io.to(room.code).emit('error', 'Could not fetch playable Mapillary images right now. Try again.');
        return;
      }

      const playersArr = Array.from(room.players.values());
      playersArr.forEach((p, idx) => {
        const img = images[idx % images.length];
        const player = room.players.get(p.id)!;
        player.imageId = img.id;
        player.spawnLocation = img.location;
        player.status = 'Exploring';
        console.log(`[start-match] assign room=${room.code} player=${player.name} image=${img.id}`);
      });

      room.actualLocation = images[0].location;
      room.phase = 'EXPLORING';
      room.evidence = [];
      room.regionVotes.clear();
      room.sharedGuessLocation = null;
      room.sharedGuessMovedBy = null;
      room.guesses.clear();
      room.explorationPaths.clear();
      room.players.forEach((p) => {
        if (p.spawnLocation) {
          room.explorationPaths.set(p.id, { points: [p.spawnLocation], lastAt: Date.now() });
        }
      });

      if (room.timerInterval) clearInterval(room.timerInterval);
      if (room.gameMode === 'FAST') {
        room.timerEndTime = Date.now() + room.timerDuration * 1000;
        room.timerInterval = setInterval(() => {
          const remaining = Math.max(0, Math.ceil((room.timerEndTime! - Date.now()) / 1000));
          io.to(room.code).emit('timer-tick', remaining);
          if (remaining <= 0) {
            if (room.timerInterval) clearInterval(room.timerInterval);
            room.timerInterval = null;
            if (room.phase === 'EXPLORING') {
              room.phase = 'GUESSING';
              io.to(room.code).emit('phase-changed', 'GUESSING');
              io.to(room.code).emit('timer-expired');
            }
          }
        }, 1000);
      }

      io.to(room.code).emit('region-votes-updated', serializeRegionVotes(room));
      io.to(room.code).emit('match-started', {
        actualLocation: room.actualLocation,
        players: Array.from(room.players.values()),
        currentRound: room.currentRound,
        totalRounds: room.totalRounds,
        timerDuration: room.timerDuration,
        difficulty: room.difficulty,
      });
      console.log(`[start-match] success room=${room.code} round=${room.currentRound}`);
    } catch (error) {
      console.error(`[start-match] failure room=${room.code}`, error);
      if (room.currentRound > 0) room.currentRound -= 1;
      room.phase = 'LOBBY';
      io.to(room.code).emit('phase-changed', { phase: 'LOBBY', round: room.currentRound });
      io.to(room.code).emit('error', error instanceof Error ? error.message : 'Unexpected error while starting match');
    }
  });

  socket.on('next-round', async () => {
    const room = roomOfSocket(socket);
    if (!room || room.hostId !== socket.id) return;

    if (room.timerInterval) {
      clearInterval(room.timerInterval);
      room.timerInterval = null;
    }

    if (room.currentRound >= room.totalRounds) {
      const finalResults = Array.from(room.players.values()).map((p) => ({
        playerId: p.id,
        playerName: p.name,
        location: { lat: 0, lng: 0 },
        distanceKm: 0,
        score: p.score,
      }));
      io.to(room.code).emit('game-over', { finalScores: finalResults, totalRounds: room.totalRounds });
      setTimeout(() => {
        room.phase = 'LOBBY';
        room.currentRound = 0;
        room.evidence = [];
        room.regionVotes.clear();
        room.explorationPaths.clear();
        room.sharedGuessLocation = null;
        room.sharedGuessMovedBy = null;
        room.guesses.clear();
        room.players.forEach((p) => {
          p.score = 0;
          p.status = 'Exploring';
        });
        io.to(room.code).emit('room-joined', {
          code: room.code,
          hostId: room.hostId,
          players: Array.from(room.players.values()),
          phase: room.phase,
          currentRound: room.currentRound,
          totalRounds: room.totalRounds,
          mode: room.mode,
          gameMode: room.gameMode,
          timerDuration: room.timerDuration,
          maxPlayers: room.maxPlayers,
          evidence: room.evidence,
          regionVotes: serializeRegionVotes(room),
          difficulty: room.difficulty,
          sharedGuessLocation: room.sharedGuessLocation,
          sharedGuessMovedBy: room.sharedGuessMovedBy,
        });
      }, 2500);
      return;
    }

    const pool = filteredRegionsForDifficulty(SPAWN_REGIONS as SpawnRegion[], room.difficulty);
    const picked = pool[Math.floor(Math.random() * pool.length)];
    socket.emit('start-match', { region: picked, force: true });
  });

  socket.on('update-status', (status: PlayerStatus) => {
    const room = roomOfSocket(socket);
    if (!room) return;
    const player = room.players.get(socket.id);
    if (!player) return;
    player.status = status;
    io.to(room.code).emit('players-updated', Array.from(room.players.values()));
  });

  socket.on('set-phase', (newPhase) => {
    const room = roomOfSocket(socket);
    if (!room || room.hostId !== socket.id) return;
    room.phase = newPhase;
    io.to(room.code).emit('phase-changed', newPhase);
  });

  socket.on('update-location', ({ imageId, location }: { imageId: string; location: LatLng }) => {
    const room = roomOfSocket(socket);
    if (!room) return;
    const player = room.players.get(socket.id);
    if (!player) return;
    player.imageId = imageId;
    player.cursor = location;

    const now = Date.now();
    const path = room.explorationPaths.get(socket.id) || { points: [], lastAt: 0 };
    if (now - path.lastAt >= 3000) {
      path.points.push(location);
      path.lastAt = now;
      room.explorationPaths.set(socket.id, path);
    }

    io.to(room.code).emit('players-updated', Array.from(room.players.values()));
  });

  socket.on('submit-evidence', (evidenceData: SubmitEvidenceData) => {
    const room = roomOfSocket(socket);
    if (!room) return;
    const player = room.players.get(socket.id);
    if (!player) return;

    const evidence: Evidence = {
      ...evidenceData,
      id: Math.random().toString(36).substring(2, 10),
      playerId: socket.id,
      playerName: player.name,
      pinned: false,
      reactions: {},
      timestamp: Date.now(),
    };
    room.evidence.push(evidence);
    room.evidence.sort(evidenceSort);
    io.to(room.code).emit('evidence-received', room.evidence);
  });

  socket.on('pin-evidence', ({ evidenceId }: { evidenceId: string }) => {
    const room = roomOfSocket(socket);
    if (!room) return;
    const item = room.evidence.find((e) => e.id === evidenceId);
    if (!item) return;
    item.pinned = !item.pinned;
    room.evidence.sort(evidenceSort);
    io.to(room.code).emit('evidence-pinned', room.evidence);
  });

  socket.on('react-evidence', ({ evidenceId, emoji }: { evidenceId: string; emoji: string }) => {
    const room = roomOfSocket(socket);
    if (!room) return;
    const item = room.evidence.find((e) => e.id === evidenceId);
    if (!item) return;
    const users = item.reactions[emoji] || [];
    if (users.includes(socket.id)) {
      item.reactions[emoji] = users.filter((id) => id !== socket.id);
    } else {
      item.reactions[emoji] = [...users, socket.id];
    }
    io.to(room.code).emit('evidence-reacted', room.evidence);
  });

  socket.on('vote-region', ({ region }: { region: SuspectedRegion }) => {
    const room = roomOfSocket(socket);
    if (!room) return;
    if (!REGION_KEYS.includes(region)) return;
    room.regionVotes.set(socket.id, region);
    io.to(room.code).emit('region-votes-updated', serializeRegionVotes(room));
  });

  socket.on('clue-ping', () => {
    const room = roomOfSocket(socket);
    if (!room) return;
    const player = room.players.get(socket.id);
    if (!player) return;
    io.to(room.code).emit('clue-ping-received', { playerName: player.name, timestamp: Date.now() });
  });

  socket.on('move-shared-guess', ({ location }: { location: LatLng }) => {
    const room = roomOfSocket(socket);
    if (!room || room.phase !== 'GUESSING') return;
    const player = room.players.get(socket.id);
    if (!player) return;
    room.sharedGuessLocation = location;
    room.sharedGuessMovedBy = player.name;
    io.to(room.code).emit('shared-guess-moved', { location, movedBy: player.name, movedById: player.id });
  });

  socket.on('submit-guess', ({ location }: SubmitGuessData) => {
    const room = roomOfSocket(socket);
    if (!room || !room.actualLocation || room.hostId !== socket.id) return;

    const finalLocation = room.sharedGuessLocation || location;
    const actual = room.actualLocation;
    const distanceKm = calculateDistance(actual.lat, actual.lng, finalLocation.lat, finalLocation.lng);
    const teamScore = Math.max(0, Math.floor(5000 * Math.exp(-distanceKm / 500)));

    room.guesses.clear();
    room.players.forEach((p) => {
      p.score += teamScore;
      room.guesses.set(p.id, { location: finalLocation, distanceKm, score: teamScore });
      p.status = 'Guessing';
    });

    if (room.timerInterval) {
      clearInterval(room.timerInterval);
      room.timerInterval = null;
    }

    room.phase = 'RESULT';
    const results = Array.from(room.guesses.entries()).map(([pid, g]) => ({
      playerId: pid,
      playerName: room.players.get(pid)?.name || 'Unknown',
      ...g,
    }));

    io.to(room.code).emit('paths-updated', serializePaths(room));
    io.to(room.code).emit('guess-results', {
      results,
      teamScore,
      actualLocation: room.actualLocation,
      paths: serializePaths(room),
      sharedGuessLocation: finalLocation,
    });
    io.to(room.code).emit('phase-changed', 'RESULT');
  });

  socket.on('disconnect', () => {
    for (const [code, room] of rooms.entries()) {
      if (!room.players.has(socket.id)) continue;
      room.players.delete(socket.id);
      room.regionVotes.delete(socket.id);
      room.explorationPaths.delete(socket.id);

      if (room.players.size === 0) {
        if (room.timerInterval) clearInterval(room.timerInterval);
        rooms.delete(code);
      } else {
        if (room.hostId === socket.id) {
          const nextHostId = Array.from(room.players.keys())[0];
          if (nextHostId) room.hostId = nextHostId;
        }
        io.to(code).emit('players-updated', Array.from(room.players.values()));
        io.to(code).emit('host-updated', room.hostId);
        io.to(code).emit('region-votes-updated', serializeRegionVotes(room));
      }
      break;
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`Socket.IO server running on port ${PORT}`);
});

