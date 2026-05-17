'use client';

import { useGameStore } from '../store/gameStore';
import { usePartyStore } from '../store/partyStore';
import { 
  Play, 
  Globe, 
  Navigation, 
  MousePointer2, 
  Users, 
  ArrowRight, 
  Plus, 
  User, 
  UserRound, 
  Users2, 
  Zap, 
  Search, 
  Compass, 
  Flame, 
  Cpu, 
  ShieldAlert 
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import { TeamMode, TEAM_MODE_CONFIG, GameMode, GAME_MODE_CONFIG, TIMER_DURATIONS, Difficulty, DIFFICULTY_CONFIG } from '../types';

function StartScreenContent() {
  const startGame = useGameStore((state) => state.startGame);
  const { createRoom, joinRoom } = usePartyStore();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [view, setView] = useState<'main' | 'multiplayer' | 'mode-select'>('main');
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [selectedMode, setSelectedMode] = useState<TeamMode>('DUO');
  const [selectedGameMode, setSelectedGameMode] = useState<GameMode>('FAST');
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('MEDIUM');

  useEffect(() => {
    const urlRoomCode = searchParams.get('room');
    const urlPlayerName = searchParams.get('player');
    if (urlRoomCode && urlPlayerName) {
      setPlayerName(decodeURIComponent(urlPlayerName));
      setRoomCode(urlRoomCode.toUpperCase());
      setView('multiplayer');
    }
  }, [searchParams]);

  const handleStartSolo = () => {
    startGame();
    router.push('/play');
  };

  const handleCreateParty = () => {
    if (!playerName.trim()) return;
    createRoom(playerName, selectedMode, selectedGameMode, selectedDifficulty);
  };

  const handleModeSelect = (mode: TeamMode) => {
    setSelectedMode(mode);
    setView('mode-select');
  };

  const handleJoinParty = () => {
    if (!playerName.trim() || !roomCode.trim()) return;
    joinRoom(roomCode.toUpperCase(), playerName);
  };

  const currentRoomCode = usePartyStore((state) => state.roomCode);
  useEffect(() => {
    if (currentRoomCode) router.push('/party');
  }, [currentRoomCode, router]);

  const modeIcon = (mode: TeamMode) => {
    if (mode === 'SOLO') return <User className="w-5 h-5 text-blue-400" />;
    if (mode === 'DUO') return <UserRound className="w-5 h-5 text-indigo-400" />;
    if (mode === 'TRIO') return <Users className="w-5 h-5 text-violet-400" />;
    return <Users2 className="w-5 h-5 text-fuchsia-400" />;
  };

  const getGameModeIcon = (mode: GameMode) => {
    if (mode === 'FAST') return <Zap className="w-5 h-5 text-amber-400" />;
    return <Search className="w-5 h-5 text-sky-400" />;
  };

  const getDifficultyStyles = (d: Difficulty, isActive: boolean) => {
    if (d === 'EASY') {
      return isActive 
        ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-100 shadow-[0_0_20px_rgba(16,185,129,0.25)]' 
        : 'bg-slate-900/40 border-slate-800 hover:border-emerald-500/30 text-white/70 hover:text-white';
    }
    if (d === 'MEDIUM') {
      return isActive 
        ? 'bg-blue-500/20 border-blue-400/80 text-blue-100 shadow-[0_0_20px_rgba(59,130,246,0.25)]' 
        : 'bg-slate-900/40 border-slate-800 hover:border-blue-500/30 text-white/70 hover:text-white';
    }
    return isActive 
      ? 'bg-rose-500/20 border-rose-400/80 text-rose-100 shadow-[0_0_20px_rgba(244,63,94,0.25)]' 
      : 'bg-slate-900/40 border-slate-800 hover:border-rose-500/30 text-white/70 hover:text-white';
  };

  const getDifficultyIcon = (d: Difficulty) => {
    if (d === 'EASY') return <Compass className="w-4 h-4 text-emerald-400" />;
    if (d === 'MEDIUM') return <Cpu className="w-4 h-4 text-blue-400" />;
    return <Flame className="w-4 h-4 text-rose-400" />;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 overflow-hidden relative font-sans">
      {/* Dynamic Aesthetic Grid & Orbs */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
      <div className="absolute top-1/4 -left-1/4 w-1/2 h-1/2 bg-blue-600/10 blur-[140px] rounded-full animate-pulse" />
      <div className="absolute bottom-1/4 -right-1/4 w-1/2 h-1/2 bg-indigo-600/10 blur-[140px] rounded-full animate-pulse delay-1000" />
      
      {/* Outer Tactical Scanlines overlay */}
      <div className="absolute inset-0 bg-linear-to-b from-transparent via-white/[0.01] to-transparent pointer-events-none" />

      <div className="relative z-10 w-full max-w-2xl px-6 text-center py-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-white/60 text-xs font-black uppercase tracking-[0.2em] mb-8 shadow-sm">
          <Globe className="w-3.5 h-3.5 text-blue-400 animate-spin-slow" />
          <span>OSINT Cooperative Decrypt System</span>
        </div>

        <h1 className="text-7xl md:text-8xl font-black text-white mb-6 tracking-tighter">
          Geo<span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-500">Guess</span>
        </h1>

        {view === 'main' ? (
          <div className="transition-all duration-300">
            <p className="text-lg text-white/50 mb-12 max-w-lg mx-auto leading-relaxed">
              Cooperative geographic investigation system. Gather clues, coordinate search vectors, and deduce target locations with your squad.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
              <button 
                onClick={handleStartSolo} 
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-3 px-8 py-4.5 bg-white hover:bg-slate-100 active:scale-98 transition-all text-slate-950 font-black text-lg rounded-2xl shadow-[0_4px_20px_rgba(255,255,255,0.15)] cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current text-slate-950" />
                <span>SOLO OPERATION</span>
              </button>
              <button 
                onClick={() => setView('multiplayer')} 
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-3 px-8 py-4.5 bg-slate-900/60 hover:bg-slate-900 border border-white/10 hover:border-white/20 active:scale-98 transition-all text-white font-black text-lg rounded-2xl backdrop-blur-md cursor-pointer"
              >
                <Users className="w-5 h-5 text-indigo-400" />
                <span>CO-OP SQUAD</span>
              </button>
            </div>
          </div>
        ) : view === 'mode-select' ? (
          <div className="space-y-6 text-left max-w-xl mx-auto bg-slate-900/50 p-6 md:p-8 rounded-3xl border border-white/10 backdrop-blur-xl transition-all duration-300">
            <div>
              <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] block mb-2">IDENTIFICATION SIGNATURE</label>
              <input 
                type="text" 
                placeholder="ENTER AGENT ALIAS" 
                value={playerName} 
                onChange={(e) => setPlayerName(e.target.value.toUpperCase())} 
                maxLength={12} 
                className="w-full bg-slate-950/80 border border-white/10 rounded-2xl px-5 py-4 text-xl font-bold text-white tracking-widest placeholder:text-white/15 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all uppercase" 
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] block">OPERATION PHASE MODIFIER</label>
              <div className="grid grid-cols-2 gap-3">
                {(Object.entries(GAME_MODE_CONFIG) as [GameMode, typeof GAME_MODE_CONFIG[GameMode]][]).map(([mode, config]) => (
                  <button 
                    key={mode} 
                    type="button"
                    onClick={() => setSelectedGameMode(mode)} 
                    className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                      selectedGameMode === mode 
                        ? 'bg-indigo-500/15 border-indigo-500 text-white shadow-[0_0_15px_rgba(99,102,241,0.2)]' 
                        : 'bg-slate-950/50 border-white/5 text-white/60 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5">
                      {getGameModeIcon(mode)}
                      <span className="font-black text-xs tracking-wider uppercase">{config.label}</span>
                    </div>
                    <p className="text-[10px] text-white/40 font-medium leading-relaxed">{config.description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] block">TEAM SQUAD SIZE</label>
              <div className="grid grid-cols-4 gap-2">
                {(Object.entries(TEAM_MODE_CONFIG) as [TeamMode, typeof TEAM_MODE_CONFIG[TeamMode]][]).map(([mode, config]) => (
                  <button 
                    key={mode} 
                    type="button"
                    onClick={() => setSelectedMode(mode)} 
                    className={`p-3 rounded-xl border text-center cursor-pointer transition-all ${
                      selectedMode === mode 
                        ? 'bg-blue-500/15 border-blue-500 text-white shadow-[0_0_15px_rgba(59,130,246,0.2)]' 
                        : 'bg-slate-950/50 border-white/5 text-white/50 hover:border-white/15'
                    }`}
                  >
                    <div className="flex justify-center mb-1">{modeIcon(mode)}</div>
                    <span className="block font-black text-[10px] tracking-wider">{mode}</span>
                    <span className="block text-[8px] text-white/30 uppercase mt-0.5">{config.maxPlayers} Agent{config.maxPlayers > 1 ? 's' : ''}</span>
                  </button>
                ))}
              </div>
              <div className="text-[9px] font-black text-blue-400 uppercase tracking-widest text-right">
                {selectedGameMode === 'FAST' ? `⚡ ${TIMER_DURATIONS[selectedMode] / 60} MINUTE OPERATIONAL WINDOW` : '⏱️ UNLIMITED STRATEGIC CLUE SOLVING'}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] block">TERRAIN LEVEL DETECTOR (DIFFICULTY)</label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(DIFFICULTY_CONFIG) as Difficulty[]).map((d) => (
                  <button 
                    key={d} 
                    type="button"
                    onClick={() => setSelectedDifficulty(d)} 
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${getDifficultyStyles(d, selectedDifficulty === d)}`}
                  >
                    <div className="flex items-center gap-1.5 font-black text-[10px] tracking-widest uppercase mb-1">
                      {getDifficultyIcon(d)}
                      <span>{d}</span>
                    </div>
                    <p className="text-[9px] text-white/40 font-medium leading-tight">{DIFFICULTY_CONFIG[d].description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <button 
                onClick={handleCreateParty} 
                disabled={!playerName.trim()} 
                className="w-full flex items-center justify-center gap-2 p-5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-sm uppercase tracking-widest rounded-2xl shadow-lg active:scale-98 transition-all disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Initialize {selectedMode} Tactical Center</span>
              </button>
              <button 
                onClick={() => setView('multiplayer')} 
                className="w-full text-center text-white/40 hover:text-white font-bold text-xs uppercase tracking-[0.2em] py-1 cursor-pointer transition-colors"
              >
                Abort Parameters Setup
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6 text-left max-w-xl mx-auto bg-slate-900/50 p-6 md:p-8 rounded-3xl border border-white/10 backdrop-blur-xl transition-all duration-300">
            <div>
              <label className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] block mb-2">IDENTIFICATION SIGNATURE</label>
              <input 
                type="text" 
                placeholder="ENTER AGENT ALIAS" 
                value={playerName} 
                onChange={(e) => setPlayerName(e.target.value.toUpperCase())} 
                maxLength={12} 
                className="w-full bg-slate-950/80 border border-white/10 rounded-2xl px-5 py-4 text-xl font-bold text-white tracking-widest placeholder:text-white/15 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/30 transition-all uppercase" 
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col justify-between p-5 bg-slate-950/50 rounded-2xl border border-white/5">
                <div className="mb-4">
                  <span className="block text-[9px] font-black text-blue-400 uppercase tracking-wider mb-1">OPTION Alpha</span>
                  <h3 className="text-sm font-black text-white uppercase tracking-wide">ESTABLISH OPERATION ROOM</h3>
                  <p className="text-[10px] text-white/40 mt-1 leading-relaxed">Establish a clean tactical command hub and define difficulty coordinates, timer windows, and squad scale.</p>
                </div>
                <button 
                  onClick={() => handleModeSelect('DUO')} 
                  disabled={!playerName.trim()} 
                  className="w-full flex items-center justify-center gap-2 p-3.5 bg-blue-600 disabled:opacity-30 text-white rounded-xl font-black text-xs uppercase tracking-widest active:scale-98 transition-all cursor-pointer shadow-md disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                  <span>Setup Command</span>
                </button>
              </div>

              <div className="flex flex-col justify-between p-5 bg-slate-950/50 rounded-2xl border border-white/5 space-y-3">
                <div>
                  <span className="block text-[9px] font-black text-indigo-400 uppercase tracking-wider mb-1">OPTION Beta</span>
                  <h3 className="text-sm font-black text-white uppercase tracking-wide">DECRYPT AND JOIN ROOM</h3>
                  <p className="text-[10px] text-white/40 mt-1 leading-relaxed">Input direct transmission code to join an active deployment room and sync coordinates.</p>
                </div>
                <div className="space-y-2">
                  <input 
                    type="text" 
                    placeholder="ROOM CODE" 
                    value={roomCode} 
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())} 
                    maxLength={6} 
                    className="w-full bg-slate-950/90 border border-white/10 rounded-xl px-4 py-3 text-sm font-black text-white text-center tracking-[0.3em] uppercase focus:outline-none focus:border-indigo-500/50" 
                  />
                  <button 
                    onClick={handleJoinParty} 
                    disabled={!playerName.trim() || roomCode.length !== 6} 
                    className="w-full flex items-center justify-center gap-2 p-3.5 bg-indigo-600 disabled:opacity-30 text-white rounded-xl font-black text-xs uppercase tracking-widest active:scale-98 transition-all cursor-pointer shadow-md disabled:cursor-not-allowed"
                  >
                    <ArrowRight className="w-4 h-4" />
                    <span>Synchronize</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="text-center pt-2">
              <button 
                onClick={() => setView('main')} 
                className="text-white/40 hover:text-white font-bold text-xs uppercase tracking-[0.2em] cursor-pointer transition-colors"
              >
                Back to Main Menu
              </button>
            </div>
          </div>
        )}

        {/* Feature Highlights with Premium Stylings */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl hover:bg-slate-900/50 hover:border-white/10 transition-all duration-300">
            <div className="w-9 h-9 bg-blue-500/10 border border-blue-500/20 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Navigation className="w-4.5 h-4.5 text-blue-400" />
            </div>
            <p className="text-xs font-black text-white uppercase tracking-wider mb-1">Traverse</p>
            <p className="text-[10px] text-white/40 leading-relaxed">Use standard WASD keys or on-screen directional arrows to map terrain surroundings.</p>
          </div>
          <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl hover:bg-slate-900/50 hover:border-white/10 transition-all duration-300">
            <div className="w-9 h-9 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-center mx-auto mb-3">
              <MousePointer2 className="w-4.5 h-4.5 text-indigo-400" />
            </div>
            <p className="text-xs font-black text-white uppercase tracking-wider mb-1">Explore</p>
            <p className="text-[10px] text-white/40 leading-relaxed">Rotate standard 360 viewer camera vector to scan and analyze critical environment clues.</p>
          </div>
          <div className="p-5 bg-slate-900/30 border border-white/5 rounded-2xl hover:bg-slate-900/50 hover:border-white/10 transition-all duration-300">
            <div className="w-9 h-9 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center mx-auto mb-3">
              <Globe className="w-4.5 h-4.5 text-emerald-400" />
            </div>
            <p className="text-xs font-black text-white uppercase tracking-wider mb-1">Deduce</p>
            <p className="text-[10px] text-white/40 leading-relaxed">Leverage cooperative evidence panels, signal clues, and team theories to confirm guesses.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StartScreen() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="font-bold text-white/60 uppercase tracking-widest text-xs">Decrypting UI Environment...</p>
        </div>
      </div>
    }>
      <StartScreenContent />
    </Suspense>
  );
}
