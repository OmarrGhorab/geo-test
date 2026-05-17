import { createServer } from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const MAPILLARY_TOKEN = process.env.NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN;
const PORT = process.env.PORT || 3002;

console.log('--- GeoGuess Server Starting ---');
console.log('Time:', new Date().toISOString());
console.log('Mapillary Token:', MAPILLARY_TOKEN ? `Present (${MAPILLARY_TOKEN.substring(0, 10)}...)` : 'MISSING');
if (!MAPILLARY_TOKEN) {
  console.warn('WARNING: NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN is not set. Game will not be able to fetch locations.');
}

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Types (simplified for server)
type LatLng = { lat: number; lng: number };
type PlayerStatus = 'Exploring' | 'Viewing Evidence' | 'Guessing';

type Player = {
  id: string;
  name: string;
  status: PlayerStatus;
  imageId: string | null;
  spawnLocation: LatLng | null;
  score: number;
};

type MapillaryImage = { id: string; location: LatLng };

interface MapillaryApiResponseImage {
  id: string;
  geometry: {
    type: string;
    coordinates: [number, number];
  };
}

type Evidence = {
  id: string;
  playerId: string;
  playerName: string;
  type: 'note' | 'screenshot';
  content: string;
  image?: string;
  tags: string[];
  timestamp: number;
};

type TeamMode = 'SOLO' | 'DUO' | 'TRIO' | 'SQUAD';
type GameMode = 'FAST' | 'NORMAL';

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
  timerDuration: number;
  timerEndTime: number | null;
  timerInterval: NodeJS.Timeout | null;
  maxPlayers: number;
  players: Map<string, Player>;
  evidence: Evidence[];
  phase: 'LOBBY' | 'LOADING' | 'EXPLORING' | 'GUESSING' | 'RESULT';
  actualLocation: LatLng | null;
  currentRound: number;
  totalRounds: number;
  guesses: Map<string, { location: LatLng; score: number; distanceKm: number }>;
};

interface CreateRoomData {
  playerName: string;
  mode?: TeamMode;
  gameMode?: GameMode;
}

interface JoinRoomData {
  code: string;
  playerName: string;
}

interface StartMatchData {
  region: {
    bbox: [number, number, number, number];
  };
}

interface SubmitEvidenceData {
  type: 'note' | 'screenshot';
  content: string;
  image?: string;
  tags: string[];
}

interface SubmitGuessData {
  location: LatLng;
}

const rooms = new Map<string, Room>();

// Load curated locations
const CURATED_LOCATIONS = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'curated-locations.json'), 'utf8'));

// Helper: Fetch images in a bbox by splitting it if it's too large
// Helper: Fetch a single base panorama image in a bbox using random sampling
async function fetchBaseImage(bbox: [number, number, number, number]): Promise<MapillaryImage | null> {
  if (!MAPILLARY_TOKEN) return null;

  const [minLng, minLat, maxLng, maxLat] = bbox;
  const fields = 'id,geometry,is_pano';
  
  // Calculate center
  const centerLng = (minLng + maxLng) / 2;
  const centerLat = (minLat + maxLat) / 2;
  
  // Try multiple small search areas with panorama filter
  const searchRadii = [0.005, 0.01, 0.015]; // ~0.5km, 1km, 1.5km
  
  for (const delta of searchRadii) {
    for (let attempt = 0; attempt < 5; attempt++) {
      // Random offset from center (within city bounds)
      const maxOffset = Math.min((maxLng - minLng) / 2, (maxLat - minLat) / 2, 0.1);
      const offsetLng = (Math.random() - 0.5) * maxOffset;
      const offsetLat = (Math.random() - 0.5) * maxOffset;
      const searchLng = centerLng + offsetLng;
      const searchLat = centerLat + offsetLat;
      
      const searchBbox = [
        searchLng - delta,
        searchLat - delta,
        searchLng + delta,
        searchLat + delta
      ].join(',');

      // IMPORTANT: is_pano=true filters for 360° panorama images only
      const url = `https://graph.mapillary.com/images?bbox=${searchBbox}&is_pano=true&fields=${fields}&limit=10&access_token=${MAPILLARY_TOKEN}`;

      try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.data && data.data.length > 0) {
          // Pick random panorama from results
          const img = data.data[Math.floor(Math.random() * data.data.length)];
          console.log(`✓ Found panorama at ${delta * 111}km radius (attempt ${attempt + 1})`);
          return {
            id: img.id,
            location: {
              lng: img.geometry.coordinates[0],
              lat: img.geometry.coordinates[1]
            }
          };
        }
      } catch (e) {
        // Silent fail, try next
      }
    }
  }

  // Fallback: search center without pano filter (accept any image)
  console.log('No panoramas found, searching for any images...');
  const smallBbox = [
    centerLng - 0.01,
    centerLat - 0.01,
    centerLng + 0.01,
    centerLat + 0.01
  ].join(',');
  
  const url = `https://graph.mapillary.com/images?bbox=${smallBbox}&fields=${fields}&limit=20&access_token=${MAPILLARY_TOKEN}`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    if (data.data && data.data.length > 0) {
      const img = data.data[Math.floor(Math.random() * data.data.length)];
      console.log(`✓ Using image (${data.data.length} images found)`);
      return {
        id: img.id,
        location: {
          lng: img.geometry.coordinates[0],
          lat: img.geometry.coordinates[1]
        }
      };
    } else {
      console.error('❌ No images found - this city may have zero Mapillary coverage');
    }
  } catch (e) {
    console.error('API error:', e);
  }

  return null;
}

// Helper: Fetch multiple nearby images around a point
async function fetchNearbyImages(bbox: [number, number, number, number], count: number, regionName?: string): Promise<MapillaryImage[]> {
  console.log(`--- Spawning Strategy for ${count} players in ${regionName || 'Custom Region'} ---`);
  
  let base: MapillaryImage | null = null;

  // Always search dynamically for random variety and panorama images
  base = await fetchBaseImage(bbox);

  if (!base) {
    console.error('❌ Could not find a base image in region - Mapillary may have no coverage here');
    return [];
  }
  console.log(`✓ Base image selected: ${base.id} at ${base.location.lat.toFixed(4)}, ${base.location.lng.toFixed(4)}`);

  // 2. Fetch nearby images (within small radius to respect API limits)
  let pool: MapillaryImage[] = [];
  const fields = 'id,geometry,is_pano';
  
  // Try expanding search radius: 500m, 1km, 2km (staying under API limit)
  const searchRadii = [0.005, 0.01, 0.02];
  
  for (const delta of searchRadii) {
    const nearBbox: [number, number, number, number] = [
      base.location.lng - delta,
      base.location.lat - delta,
      base.location.lng + delta,
      base.location.lat + delta
    ];

    const url = `https://graph.mapillary.com/images?bbox=${nearBbox.join(',')}&is_pano=true&fields=${fields}&limit=${count * 10}&access_token=${MAPILLARY_TOKEN}`;

    try {
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.data && data.data.length > 0) {
        pool = data.data.map((img: any) => ({
          id: img.id,
          location: {
            lng: img.geometry.coordinates[0],
            lat: img.geometry.coordinates[1]
          }
        }));
        
        console.log(`Found ${pool.length} images within ${delta * 111}km radius`);
        
        // If we have enough images, stop searching
        if (pool.length >= count) {
          break;
        }
      }
    } catch (e) {
      console.warn(`Error fetching nearby images at radius ${delta}:`, e);
    }
  }

  // If still no images found, use the base image for everyone
  if (pool.length === 0) {
    console.warn('No nearby images found, using base image for all players');
    return Array(count).fill(base);
  }

  // 3. Shuffle and pick unique nodes
  const shuffled = pool.sort(() => Math.random() - 0.5);
  
  // 4. Assign unique nodes (or repeat if pool is small)
  const result: MapillaryImage[] = [];
  for (let i = 0; i < count; i++) {
    result.push(shuffled[i % shuffled.length]);
  }

  console.log(`Successfully assigned ${result.length} locations to ${count} players.`);
  return result;
}

// Helper: Fetch multiple unique images in a bbox (robust version)
// Old fetchNearbyImages removed

// Helper for distance calculation (Moved to top level)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}



function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('create-room', ({ playerName, mode = 'DUO', gameMode = 'FAST' }: CreateRoomData) => {
    const code = generateRoomCode();
    const teamMode: TeamMode = mode as TeamMode;
    const maxPlayers = TEAM_MODE_CONFIG[teamMode].maxPlayers;
    const timerDuration = gameMode === 'FAST' ? TIMER_DURATIONS[teamMode] : 0;
    
    const room: Room = {
      code,
      hostId: socket.id,
      mode: teamMode,
      gameMode,
      timerDuration,
      timerEndTime: null,
      timerInterval: null,
      maxPlayers,
      players: new Map(),
      evidence: [],
      phase: 'LOBBY',
      actualLocation: null,
      currentRound: 0,
      totalRounds: 5,
      guesses: new Map()
    };
    
    room.players.set(socket.id, {
      id: socket.id,
      name: playerName,
      status: 'Exploring',
      imageId: null,
      spawnLocation: null,
      score: 0
    });

    const me = room.players.get(socket.id);
    rooms.set(code, room);
    socket.join(code);
    
    socket.emit('room-joined', { 
      code, 
      players: Array.from(room.players.values()),
      me,
      mode: room.mode,
      gameMode: room.gameMode,
      timerDuration: room.timerDuration,
      maxPlayers: room.maxPlayers,
      phase: room.phase,
      currentRound: room.currentRound,
      totalRounds: room.totalRounds
    });
  });

  socket.on('join-room', ({ code, playerName }: JoinRoomData) => {
    const room = rooms.get(code.toUpperCase());
    if (!room) {
      socket.emit('error', 'Room not found');
      return;
    }

    if (room.players.size >= room.maxPlayers) {
      socket.emit('error', 'Room Full');
      return;
    }

    const player: Player = {
      id: socket.id,
      name: playerName,
      status: 'Exploring',
      imageId: null,
      spawnLocation: null,
      score: 0
    };

    room.players.set(socket.id, player);
    socket.join(room.code);

    socket.emit('room-joined', { 
      code: room.code, 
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
      evidence: room.evidence
    });

    io.to(room.code).emit('players-updated', Array.from(room.players.values()));
  });

  socket.on('start-match', async ({ region, force = false }: StartMatchData & { force?: boolean }) => {
    const playerRoom = Array.from(socket.rooms).find(r => rooms.has(r));
    if (!playerRoom) return;
    const room = rooms.get(playerRoom)!;
    if (room.hostId !== socket.id) return;

    // Check if room is full (allow force override for dev testing)
    if (!force && room.players.size < room.maxPlayers) {
      io.to(room.code).emit('error', `Need ${room.maxPlayers - room.players.size} more players to start`);
      return;
    }

    try {
      room.phase = 'LOADING';
      room.currentRound++;
      io.to(room.code).emit('phase-changed', { phase: 'LOADING', round: room.currentRound });
      // Also emit updated round number immediately
      io.to(room.code).emit('players-updated', Array.from(room.players.values()));

      console.log(`Starting match for room ${room.code} (Round ${room.currentRound}). Token: ${MAPILLARY_TOKEN ? 'Present' : 'MISSING'}`);

      const images = await fetchNearbyImages(region.bbox, room.players.size, (region as any).name);
      console.log(`Found ${images.length} locations for ${room.players.size} players`);

      if (images.length === 0) {
        room.currentRound--; // Rollback round count if we failed
        room.phase = 'LOBBY';
        io.to(room.code).emit('phase-changed', { phase: 'LOBBY', round: room.currentRound });
        io.to(room.code).emit('error', `No Mapillary coverage found in ${(region as any).name || 'this region'}. This area may not have street view imagery. Try a different city!`);
        return;
      }
      
      // Assign images to players
      const playersArr = Array.from(room.players.values());
      playersArr.forEach((p, idx) => {
        const img = images[idx % images.length]; // Robust assignment
        const player = room.players.get(p.id)!;
        player.imageId = img.id;
        player.spawnLocation = img.location;
        console.log(`  Player "${player.name}" -> imageId: ${img.id} (${img.location.lat.toFixed(4)}, ${img.location.lng.toFixed(4)})`);
      });

      // Use the first image's location as the actual target for this round
      room.actualLocation = images[0].location;
      room.phase = 'EXPLORING';
      room.evidence = [];
      room.guesses.clear();

      // Handle Timer for FAST mode
      if (room.timerInterval) clearInterval(room.timerInterval);
      
      if (room.gameMode === 'FAST') {
        room.timerEndTime = Date.now() + (room.timerDuration * 1000);
        
        room.timerInterval = setInterval(() => {
          const remaining = Math.max(0, Math.ceil((room.timerEndTime! - Date.now()) / 1000));
          io.to(room.code).emit('timer-tick', remaining);
          
          if (remaining <= 0) {
            if (room.timerInterval) clearInterval(room.timerInterval);
            room.timerInterval = null;
            
            // Auto-end round
            if (room.phase === 'EXPLORING') {
              console.log(`Timer expired for room ${room.code}. Auto-transitioning to GUESSING.`);
              room.phase = 'GUESSING';
              io.to(room.code).emit('phase-changed', 'GUESSING');
              io.to(room.code).emit('timer-expired');
            }
          }
        }, 1000);
      }

      io.to(room.code).emit('match-started', {
        actualLocation: room.actualLocation,
        players: Array.from(room.players.values()),
        currentRound: room.currentRound,
        totalRounds: room.totalRounds,
        timerDuration: room.timerDuration
      });
    } catch (error) {
      console.error('Error starting match:', error);
      room.phase = 'LOBBY';
      io.to(room.code).emit('phase-changed', { phase: 'LOBBY', round: room.currentRound });
      io.to(room.code).emit('error', 'An unexpected error occurred while starting the match.');
    }
  });

  socket.on('next-round', () => {
    const playerRoom = Array.from(socket.rooms).find(r => rooms.has(r));
    if (!playerRoom) return;
    const room = rooms.get(playerRoom)!;
    if (room.hostId !== socket.id) return;
    
    if (room.timerInterval) {
      clearInterval(room.timerInterval);
      room.timerInterval = null;
    }

    if (room.currentRound >= room.totalRounds) {
      // End game - show final results then return to lobby
      console.log(`[Game] Game Over! Final scores:`, Array.from(room.players.values()).map(p => ({ name: p.name, score: p.score })));
      
      // Send final results to all players
      const finalResults = Array.from(room.players.values()).map(p => ({
        playerId: p.id,
        playerName: p.name,
        location: { lat: 0, lng: 0 },
        distanceKm: 0,
        score: p.score
      }));
      
      io.to(room.code).emit('game-over', { 
        finalScores: finalResults,
        totalRounds: room.totalRounds
      });
      
      // After 5 seconds, reset to lobby
      setTimeout(() => {
        room.phase = 'LOBBY';
        room.currentRound = 0;
        room.players.forEach(p => {
          p.score = 0;
          p.status = 'Exploring';
        });
        room.guesses.clear();
        room.evidence = [];
        io.to(room.code).emit('room-joined', { 
          code: room.code, 
          players: Array.from(room.players.values()),
          phase: room.phase,
          currentRound: room.currentRound,
          totalRounds: room.totalRounds
        });
      }, 5000);
    } else {
      // Next round - reset round-specific state
      room.phase = 'LOBBY';
      room.guesses.clear();
      room.players.forEach(p => {
        p.status = 'Exploring';
      });
      io.to(room.code).emit('phase-changed', 'LOBBY');
      io.to(room.code).emit('players-updated', Array.from(room.players.values()));
    }
  });

  socket.on('update-status', (status: PlayerStatus) => {
    const playerRoom = Array.from(socket.rooms).find(r => rooms.has(r));
    if (!playerRoom) return;
    const room = rooms.get(playerRoom)!;
    const player = room.players.get(socket.id);
    if (player) {
      player.status = status;
      io.to(room.code).emit('players-updated', Array.from(room.players.values()));
    }
  });

  socket.on('set-phase', (newPhase) => {
    const playerRoom = Array.from(socket.rooms).find(r => rooms.has(r));
    if (!playerRoom) return;
    const room = rooms.get(playerRoom)!;
    if (room.hostId !== socket.id) return;

    room.phase = newPhase;
    io.to(room.code).emit('phase-changed', newPhase);
  });

  socket.on('submit-evidence', (evidenceData: SubmitEvidenceData) => {
    console.log(`[Evidence] Request received from socket ${socket.id}`);
    console.log(`[Evidence] Type: ${evidenceData.type}, Content: "${evidenceData.content.substring(0, 50)}...", HasImage: ${!!evidenceData.image}, Tags: ${evidenceData.tags.join(', ')}`);
    
    const roomsArray = Array.from(socket.rooms);
    const playerRoom = roomsArray.find(r => rooms.has(r));
    
    if (!playerRoom) {
      console.warn(`[Evidence] FAILED: Player socket ${socket.id} is not in any active room. Rooms:`, roomsArray);
      socket.emit('error', 'You are not in a room');
      return;
    }
    
    const room = rooms.get(playerRoom)!;
    const player = room.players.get(socket.id);
    
    if (player) {
      console.log(`[Evidence] SUCCESS: Received from ${player.name} in room ${room.code}. Current board count: ${room.evidence.length}`);
      const evidence: Evidence = {
        ...evidenceData,
        id: Math.random().toString(36).substring(7),
        playerId: socket.id,
        playerName: player.name,
        timestamp: Date.now()
      };
      room.evidence.push(evidence);
      console.log(`[Evidence] Broadcasting updated board. New total: ${room.evidence.length} clues`);
      io.to(room.code).emit('evidence-received', room.evidence);
      console.log(`[Evidence] Broadcast complete to room ${room.code}`);
    } else {
      console.warn(`[Evidence] FAILED: Player ${socket.id} not found in room ${room.code} players map`);
      socket.emit('error', 'Player not found in room');
    }
  });

  socket.on('submit-guess', ({ location }: SubmitGuessData) => {
    const playerRoom = Array.from(socket.rooms).find(r => rooms.has(r));
    if (!playerRoom || !rooms.get(playerRoom)?.actualLocation) return;
    const room = rooms.get(playerRoom)!;
    
    // Calculate distance and score
    const actual = room.actualLocation!;
    const distanceKm = calculateDistance(actual.lat, actual.lng, location.lat, location.lng);
    const score = Math.max(0, Math.floor(5000 * Math.exp(-distanceKm / 500)));

    room.guesses.set(socket.id, { location, distanceKm, score });
    
    // Add to player's total score
    const player = room.players.get(socket.id);
    if (player) {
      player.score += score;
    }

    if (room.guesses.size === room.players.size) {
      if (room.timerInterval) {
        clearInterval(room.timerInterval);
        room.timerInterval = null;
      }
      room.phase = 'RESULT';
      const results = Array.from(room.guesses.entries()).map(([pid, g]) => ({
        playerId: pid,
        playerName: room.players.get(pid)?.name || 'Unknown',
        ...g
      }));
      io.to(room.code).emit('guess-results', results);
      io.to(room.code).emit('phase-changed', 'RESULT');
    } else {
      io.to(room.code).emit('guess-submitted', { playerId: socket.id });
    }
  });

  // Helper for distance calculation


  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    for (const [code, room] of rooms.entries()) {
      if (room.players.has(socket.id)) {
        room.players.delete(socket.id);
        
        if (room.players.size === 0) {
          console.log(`Room ${code} is empty, deleting.`);
          if (room.timerInterval) clearInterval(room.timerInterval);
          rooms.delete(code);
        } else {
          if (room.hostId === socket.id) {
            const nextHostId = Array.from(room.players.keys())[0];
            if (nextHostId) {
              room.hostId = nextHostId;
              console.log(`New host for room ${code}: ${nextHostId}`);
            }
          }
          io.to(code).emit('players-updated', Array.from(room.players.values()));
        }
      }
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`Socket.IO server running on port ${PORT}`);
});
