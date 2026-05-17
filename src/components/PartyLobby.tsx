'use client';

import { usePartyStore } from '@/store/partyStore';
import { 
  Users, 
  Play, 
  Copy, 
  LogOut, 
  CheckCircle2, 
  Loader2, 
  Ghost, 
  User, 
  UserRound, 
  Users2, 
  Crown, 
  Shield, 
  Cpu, 
  Compass, 
  Flame, 
  Zap, 
  Search, 
  Radio, 
  Terminal,
  Plus
} from 'lucide-react';
import { useState } from 'react';
import { DIFFICULTY_CONFIG, TEAM_MODE_CONFIG, Difficulty, GameMode } from '@/types';

export default function PartyLobby() {
  const { roomCode, players, me, mode, maxPlayers, startMatch, leaveRoom, difficulty, gameMode, timerDuration, hostId } = usePartyStore();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const copyRoomCode = () => {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyShareableUrl = () => {
    if (!roomCode || !me?.name) return;
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
    navigator.clipboard.writeText(`${baseUrl}/party?room=${roomCode}&player=${encodeURIComponent(me.name)}`);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const isHost = hostId === me?.id;
  const isFull = players.length === maxPlayers;
  const slotsNeeded = maxPlayers - players.length;
  const modeConfig = mode ? TEAM_MODE_CONFIG[mode] : null;

  const modeIcon = () => {
    if (!mode) return <Users className="w-4 h-4 text-blue-400" />;
    if (mode === 'SOLO') return <User className="w-4 h-4 text-blue-400" />;
    if (mode === 'DUO') return <UserRound className="w-4 h-4 text-indigo-400" />;
    if (mode === 'TRIO') return <Users className="w-4 h-4 text-violet-400" />;
    return <Users2 className="w-4 h-4 text-fuchsia-400" />;
  };

  const getDifficultyIcon = (d: Difficulty) => {
    if (d === 'EASY') return <Compass className="w-4 h-4 text-emerald-400" />;
    if (d === 'MEDIUM') return <Cpu className="w-4 h-4 text-blue-400" />;
    return <Flame className="w-4 h-4 text-rose-400" />;
  };

  const getGameModeIcon = (g: GameMode) => {
    if (g === 'FAST') return <Zap className="w-4 h-4 text-amber-400" />;
    return <Search className="w-4 h-4 text-sky-400" />;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6 relative overflow-hidden font-sans">
      {/* Premium Cyber Grid Backdrop */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff02_1px,transparent_1px),linear-gradient(to_bottom,#ffffff02_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute -top-1/4 -left-1/4 w-1/2 h-1/2 bg-blue-600/10 blur-[130px] rounded-full animate-pulse" />
        <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 bg-indigo-600/10 blur-[130px] rounded-full animate-pulse delay-1000" />
      </div>

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Command & Settings */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-6 bg-slate-900/60 border border-white/10 rounded-3xl backdrop-blur-xl shadow-2xl">
            <div className="flex items-center gap-2 mb-6 pb-4 border-b border-white/5">
              <Terminal className="w-4 h-4 text-blue-400" />
              <h2 className="text-xs font-black text-white/40 uppercase tracking-widest">LOBBY TRANSMISSION</h2>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-slate-950/80 rounded-2xl border border-white/5 flex flex-col gap-2">
                <span className="text-[10px] font-black text-white/30 uppercase tracking-widest block">DECRYPTED ROOM CODE</span>
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-black text-white font-mono tracking-widest">{roomCode}</span>
                  <button 
                    onClick={copyRoomCode} 
                    className="p-2 bg-white/5 hover:bg-white/10 border border-white/5 hover:border-white/10 rounded-xl text-white/60 hover:text-white transition-all cursor-pointer"
                  >
                    {copiedCode ? <CheckCircle2 className="w-4.5 h-4.5 text-emerald-400" /> : <Copy className="w-4.5 h-4.5" />}
                  </button>
                </div>
              </div>

              <button 
                onClick={copyShareableUrl} 
                className="w-full flex items-center justify-center gap-2 p-4 bg-blue-500/10 hover:bg-blue-500/15 border border-blue-500/25 hover:border-blue-500/40 rounded-xl text-blue-300 font-black text-xs uppercase tracking-wider transition-all cursor-pointer active:scale-98"
              >
                {copiedLink ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>LINK COPIED!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-blue-400" />
                    <span>COPY SECURE INVITE LINK</span>
                  </>
                )}
              </button>

              <div className="pt-2 grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-950/50 rounded-xl border border-white/5">
                  <span className="block text-[8px] font-black text-white/30 uppercase tracking-widest mb-1.5">GAME MODE</span>
                  <div className="flex items-center gap-1.5">
                    {getGameModeIcon(gameMode || 'FAST')}
                    <span className="text-xs font-black text-white tracking-wide uppercase">{gameMode}</span>
                  </div>
                </div>
                <div className="p-3 bg-slate-950/50 rounded-xl border border-white/5">
                  <span className="block text-[8px] font-black text-white/30 uppercase tracking-widest mb-1.5">TIMER LIMIT</span>
                  <div className="flex items-center gap-1.5">
                    <Radio className="w-4 h-4 text-indigo-400 animate-pulse" />
                    <span className="text-xs font-black text-white uppercase tracking-wide">
                      {gameMode === 'FAST' ? `${timerDuration / 60} MIN` : 'NONE'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-950/50 rounded-xl border border-white/5">
                <span className="block text-[8px] font-black text-white/30 uppercase tracking-widest mb-1.5">OPERATION DIFFICULTY</span>
                <div className="flex items-center gap-2">
                  {getDifficultyIcon(difficulty)}
                  <div>
                    <span className="block text-xs font-black text-white uppercase tracking-wider">
                      {difficulty} LEVEL
                    </span>
                    <span className="block text-[9px] text-white/40 font-medium">
                      {DIFFICULTY_CONFIG[difficulty].description}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button 
            onClick={leaveRoom} 
            className="w-full flex items-center justify-center gap-2 p-4 bg-rose-500/10 hover:bg-rose-500/15 text-rose-400 border border-rose-500/20 hover:border-rose-500/30 rounded-2xl font-black text-xs uppercase tracking-widest transition-all cursor-pointer"
          >
            <LogOut className="w-4.5 h-4.5" />
            <span>Abort Deployment</span>
          </button>
        </div>

        {/* Right Columns: Active Squad Members */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 md:p-8 bg-slate-900/60 border border-white/10 rounded-3xl backdrop-blur-xl shadow-2xl min-h-[480px] flex flex-col">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-white/5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-2xl">
                  <Users className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <h1 className="text-xl md:text-2xl font-black text-white uppercase tracking-tight">
                    {modeConfig ? `${mode} CONTROL ROOM` : 'COOPERATIVE DEPLOYMENT'}
                  </h1>
                  <p className="text-[10px] text-blue-400/80 font-black uppercase tracking-widest mt-0.5">
                    {players.length} OF {maxPlayers} AGENTS INITIALIZED
                  </p>
                </div>
              </div>
              {mode && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white">
                  {modeIcon()}
                  <span className="text-[10px] font-black uppercase tracking-wider">{mode}</span>
                </div>
              )}
            </div>

            {/* Players Deployment Grid */}
            <div className={`grid gap-4 ${
              maxPlayers === 2 
                ? 'grid-cols-1 sm:grid-cols-2' 
                : maxPlayers === 3 
                ? 'grid-cols-1 sm:grid-cols-3' 
                : 'grid-cols-2 sm:grid-cols-4'
            } my-auto`}>
              {Array.from({ length: maxPlayers }).map((_, idx) => {
                const player = players[idx];
                const isPlayerHost = player && hostId === player.id;
                const isPlayerMe = player && me?.id === player.id;

                return (
                  <div 
                    key={idx} 
                    className={`flex flex-col items-center justify-center p-6 rounded-2xl transition-all relative group ${
                      player 
                        ? 'bg-slate-950/60 border border-white/10 hover:border-blue-500/30 shadow-lg' 
                        : 'bg-slate-950/20 border-2 border-dashed border-white/5 hover:border-white/10'
                    }`}
                  >
                    {player ? (
                      <>
                        {/* Host Badge indicator */}
                        {isPlayerHost && (
                          <div className="absolute top-3 right-3 p-1 bg-amber-500/15 border border-amber-500/30 rounded-lg" title="Host">
                            <Crown className="w-3 h-3 text-amber-400 fill-amber-400/20" />
                          </div>
                        )}

                        <div className="w-14 h-14 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 rounded-2xl flex items-center justify-center text-xl font-black text-white mb-3 shadow-[0_4px_12px_rgba(37,99,235,0.25)] relative group-hover:scale-105 transition-all">
                          {player.name[0].toUpperCase()}
                          
                          {/* Live pulse radar to signify active agent */}
                          <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-emerald-500 border border-slate-950 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
                        </div>

                        <p className="text-xs font-black text-white text-center truncate w-full mb-1">
                          {player.name}
                        </p>
                        
                        <div className="flex gap-1">
                          {isPlayerMe && (
                            <span className="text-[8px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/30 px-1.5 py-0.5 rounded-md tracking-wider">
                              YOU
                            </span>
                          )}
                          <span className="text-[8px] font-black bg-white/5 text-white/40 border border-white/5 px-1.5 py-0.5 rounded-md tracking-wider uppercase">
                            {isPlayerHost ? 'LEAD' : 'AGENT'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <button 
                        onClick={copyShareableUrl}
                        className="flex flex-col items-center justify-center w-full h-full text-center hover:scale-102 transition-all cursor-pointer"
                      >
                        <div className="w-14 h-14 border border-dashed border-white/10 rounded-2xl flex items-center justify-center text-white/20 mb-3 group-hover:border-blue-500/30 group-hover:text-blue-400 transition-colors">
                          <Plus className="w-6 h-6 animate-pulse" />
                        </div>
                        <p className="text-[9px] font-black text-white/30 group-hover:text-blue-400 uppercase tracking-widest transition-colors">
                          INVITE AGENT
                        </p>
                        <span className="block text-[8px] text-white/20 uppercase mt-0.5 group-hover:text-blue-400/50">
                          (Click to Copy)
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Action Row */}
            <div className="mt-8 pt-6 border-t border-white/5 space-y-4">
              {isHost ? (
                <>
                  <button 
                    onClick={startMatch} 
                    disabled={!isFull} 
                    className="w-full flex items-center justify-center gap-3 p-5 bg-white hover:bg-slate-100 disabled:bg-white/10 disabled:text-white/25 active:scale-98 transition-all text-slate-950 font-black text-lg rounded-2xl disabled:cursor-not-allowed cursor-pointer shadow-lg"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>LAUNCH EXPEDITION</span>
                  </button>
                  {!isFull && (
                    <p className="text-center text-[10px] text-white/40 font-black uppercase tracking-wider">
                      AWAITING SQUAD SATURATION &mdash; NEED {slotsNeeded} MORE DEPLOYMENT{slotsNeeded > 1 ? 'S' : ''}
                    </p>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 py-4 text-white/40">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
                  <p className="font-black uppercase tracking-widest text-[10px]">
                    WAITING FOR COMMANDING HOST TO INITIATE MAP SECTOR LAUNCH...
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
