'use client';

import { useGameStore } from '../store/gameStore';
import { usePartyStore } from '../store/partyStore';
import { Play, Globe, Navigation, MousePointer2, Users, ArrowRight, Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import { TeamMode, TEAM_MODE_CONFIG, GameMode, GAME_MODE_CONFIG, TIMER_DURATIONS } from '../types';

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

  // Check for room code in URL on mount
  useEffect(() => {
    const urlRoomCode = searchParams.get('room');
    const urlPlayerName = searchParams.get('player');
    
    if (urlRoomCode && urlPlayerName) {
      // Pre-fill the join form with URL parameters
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
    createRoom(playerName, selectedMode, selectedGameMode);
  };

  const handleModeSelect = (mode: TeamMode) => {
    setSelectedMode(mode);
    setView('mode-select');
  };

  const handleJoinParty = () => {
    if (!playerName.trim() || !roomCode.trim()) return;
    joinRoom(roomCode.toUpperCase(), playerName);
  };

  const currentRoomCode = usePartyStore(state => state.roomCode);
  useEffect(() => {
    if (currentRoomCode) {
      router.push('/party');
    }
  }, [currentRoomCode, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 overflow-hidden relative">
      {/* Background Decoration */}
      <div className="absolute top-1/4 -left-1/4 w-1/2 h-1/2 bg-blue-600/20 blur-[120px] rounded-full animate-pulse" />
      <div className="absolute bottom-1/4 -right-1/4 w-1/2 h-1/2 bg-indigo-600/20 blur-[120px] rounded-full animate-pulse delay-1000" />
      
      <div className="relative z-10 w-full max-w-2xl px-6 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-white/60 text-sm font-bold mb-8 animate-in slide-in-from-top-4 duration-700">
          <Globe className="w-4 h-4" />
          STREET-LEVEL GEOGRAPHY TEST
        </div>
        
        <h1 className="text-7xl md:text-8xl font-black text-white mb-6 tracking-tight animate-in slide-in-from-bottom-8 duration-700">
          Geo<span className="text-transparent bg-clip-text bg-linear-to-r from-blue-400 to-indigo-500">Guess</span>
        </h1>

        {view === 'main' ? (
          <>
            <p className="text-xl text-white/50 mb-12 max-w-lg mx-auto leading-relaxed animate-in slide-in-from-bottom-12 duration-700">
              Test your sense of direction. You&apos;ll be placed in a random location worldwide. 
              Traverse the streets, find clues, and pinpoint your location.
            </p>
            
            <div className="flex flex-col md:flex-row items-center justify-center gap-4 animate-in slide-in-from-bottom-16 duration-700">
              <button
                onClick={handleStartSolo}
                className="w-full md:w-auto group relative inline-flex items-center justify-center gap-3 px-10 py-5 bg-white text-slate-950 font-black text-xl rounded-2xl shadow-[0_20px_50px_rgba(255,255,255,0.1)] transition-all hover:scale-105 active:scale-95"
              >
                <Play className="w-6 h-6 fill-current" />
                SOLO RUN
              </button>

              <button
                onClick={() => setView('multiplayer')}
                className="w-full md:w-auto group relative inline-flex items-center justify-center gap-3 px-10 py-5 bg-white/5 hover:bg-white/10 text-white border border-white/10 backdrop-blur-xl font-black text-xl rounded-2xl transition-all hover:scale-105 active:scale-95"
              >
                <Users className="w-6 h-6" />
                PLAY WITH FRIENDS
              </button>
            </div>
          </>
        ) : view === 'mode-select' ? (
          <div className="space-y-8 animate-in fade-in zoom-in-95 duration-500">
            <div className="space-y-4">
              <input
                type="text"
                placeholder="YOUR NAME"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                maxLength={12}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-5 text-2xl font-black text-white text-center placeholder:text-white/20 focus:outline-hidden focus:border-blue-500/50 transition-all uppercase"
              />
              
              <div className="space-y-6">
                <div className="space-y-4">
                  <label className="text-xs font-black text-white/40 uppercase tracking-[0.2em] block">Select Game Mode</label>
                  <div className="grid grid-cols-2 gap-3">
                    {(Object.entries(GAME_MODE_CONFIG) as [GameMode, typeof GAME_MODE_CONFIG[GameMode]][]).map(([mode, config]) => (
                      <button
                        key={mode}
                        onClick={() => setSelectedGameMode(mode)}
                        className={`flex flex-col items-center justify-center gap-2 p-4 rounded-2xl transition-all border-2 ${
                          selectedGameMode === mode
                            ? 'bg-indigo-600 border-indigo-400 scale-105'
                            : 'bg-white/5 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <span className="text-3xl">{config.icon}</span>
                        <span className="font-black text-sm text-white">{config.label}</span>
                        <span className="text-[10px] text-white/60">{config.description}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-white/40 uppercase tracking-[0.2em] block">Select Team Size</label>
                    {selectedGameMode === 'FAST' ? (
                      <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest bg-blue-400/10 px-2 py-1 rounded-md">
                        ⏱ {TIMER_DURATIONS[selectedMode] / 60} MIN TIMER
                      </span>
                    ) : (
                      <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest bg-emerald-400/10 px-2 py-1 rounded-md">
                        ∞ NO TIMER
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(Object.entries(TEAM_MODE_CONFIG) as [TeamMode, typeof TEAM_MODE_CONFIG[TeamMode]][]).map(([mode, config]) => (
                      <button
                        key={mode}
                        onClick={() => setSelectedMode(mode)}
                        className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl transition-all border-2 ${
                          selectedMode === mode
                            ? 'bg-blue-600 border-blue-400 scale-105'
                            : 'bg-white/5 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <span className="text-2xl">{config.icon}</span>
                        <span className="font-black text-[10px] text-white">{mode}</span>
                        <span className="text-[8px] text-white/60">{config.maxPlayers}P</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={handleCreateParty}
                disabled={!playerName.trim()}
                className="w-full flex items-center justify-center gap-3 p-6 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-2xl transition-all hover:scale-105 active:scale-95 shadow-xl font-black"
              >
                <Plus className="w-6 h-6" />
                <span>Create {selectedMode} Party</span>
              </button>
            </div>

            <button
              onClick={() => setView('multiplayer')}
              className="text-white/40 hover:text-white font-bold text-sm uppercase tracking-[0.2em] transition-colors"
            >
              ← Back
            </button>
          </div>
        ) : (
          <div className="space-y-8 animate-in fade-in zoom-in-95 duration-500">
            <div className="space-y-4">
              <input
                type="text"
                placeholder="YOUR NAME"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                maxLength={12}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-5 text-2xl font-black text-white text-center placeholder:text-white/20 focus:outline-hidden focus:border-blue-500/50 transition-all uppercase"
              />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  onClick={() => handleModeSelect('DUO')}
                  disabled={!playerName.trim()}
                  className="flex flex-col items-center justify-center gap-2 p-6 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-3xl transition-all hover:scale-105 active:scale-95 shadow-xl"
                >
                  <Plus className="w-8 h-8" />
                  <span className="font-black text-sm uppercase tracking-widest">Create Party</span>
                </button>

                <div className="space-y-4">
                  <div className="relative group">
                    <input
                      type="text"
                      placeholder="ROOM CODE"
                      value={roomCode}
                      onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                      maxLength={6}
                      className="w-full bg-white/5 border border-white/10 rounded-3xl px-6 py-5 text-xl font-black text-white text-center placeholder:text-white/20 focus:outline-hidden focus:border-indigo-500/50 transition-all uppercase"
                    />
                  </div>
                  <button
                    onClick={handleJoinParty}
                    disabled={!playerName.trim() || roomCode.length !== 6}
                    className="w-full flex items-center justify-center gap-2 p-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed text-white rounded-2xl transition-all font-black uppercase tracking-widest shadow-lg"
                  >
                    <ArrowRight className="w-5 h-5" />
                    Join Party
                  </button>
                </div>
              </div>
            </div>

            <button
              onClick={() => setView('main')}
              className="text-white/40 hover:text-white font-bold text-sm uppercase tracking-[0.2em] transition-colors"
            >
              ← Back to Main
            </button>
          </div>
        )}

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-1000">
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl">
            <Navigation className="w-6 h-6 text-blue-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-white uppercase mb-1">Traverse</p>
            <p className="text-[10px] text-white/40">Use WASD or arrows to move</p>
          </div>
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl">
            <MousePointer2 className="w-6 h-6 text-indigo-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-white uppercase mb-1">Explore</p>
            <p className="text-[10px] text-white/40">Drag to look around in 360°</p>
          </div>
          <div className="p-4 bg-white/5 border border-white/5 rounded-2xl">
            <Globe className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
            <p className="text-xs font-bold text-white uppercase mb-1">Guess</p>
            <p className="text-[10px] text-white/40">Pinpoint on the world map</p>
          </div>
        </div>
      </div>

      {/* Grid Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-size-[40px_40px] pointer-events-none" />
    </div>
  );
}

export default function StartScreen() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <div className="text-white text-center">
          <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="font-bold uppercase tracking-widest">Loading...</p>
        </div>
      </div>
    }>
      <StartScreenContent />
    </Suspense>
  );
}
