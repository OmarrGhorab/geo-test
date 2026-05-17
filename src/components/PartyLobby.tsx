'use client';

import { usePartyStore } from '@/store/partyStore';
import { Users, Play, Copy, LogOut, CheckCircle2, Loader2, Ghost } from 'lucide-react';
import { useState } from 'react';
import { TEAM_MODE_CONFIG } from '@/types';


export default function PartyLobby() {
  const { roomCode, players, me, mode, maxPlayers, startMatch, leaveRoom } = usePartyStore();
  const [copied, setCopied] = useState(false);


  const copyRoomCode = () => {
    if (roomCode) {
      navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyShareableUrl = () => {
    if (roomCode && me?.name) {
      const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
      const shareUrl = `${baseUrl}/party?room=${roomCode}&player=${encodeURIComponent(me.name)}`;
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const isHost = players[0]?.id === me?.id;
  const isFull = players.length === maxPlayers;
  const slotsNeeded = maxPlayers - players.length;

  const handleStartMatch = (e: React.MouseEvent) => {
    const isShiftClick = e.shiftKey;
    if (isShiftClick) {
      // Force start for dev testing
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (usePartyStore.setState as any)({ forceStart: true });
    }
    startMatch();
    if (isShiftClick) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (usePartyStore.setState as any)({ forceStart: false });
    }
  };

  const modeConfig = mode ? TEAM_MODE_CONFIG[mode] : null;
  const { gameMode, timerDuration } = usePartyStore();

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-6 relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-1/4 -left-1/4 w-1/2 h-1/2 bg-blue-600/10 blur-[120px] rounded-full" />
        <div className="absolute -bottom-1/4 -right-1/4 w-1/2 h-1/2 bg-indigo-600/10 blur-[120px] rounded-full" />
      </div>

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Left Column: Room Info */}
        <div className="md:col-span-1 space-y-6">
          <div className="p-6 bg-white/5 border border-white/10 rounded-3xl backdrop-blur-xl">
            <h2 className="text-sm font-black text-white/40 uppercase tracking-widest mb-4">Room Settings</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-black/40 rounded-xl border border-white/5">
                <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">Room Code</span>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-black text-white font-mono">{roomCode}</span>
                  <button 
                    onClick={copyRoomCode} 
                    title="Copy room code"
                    className="text-white/40 hover:text-white transition-colors"
                  >
                    {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              
              <button
                onClick={copyShareableUrl}
                className="w-full flex items-center justify-center gap-2 p-3 bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 rounded-xl transition-all text-blue-300 font-bold text-sm uppercase tracking-wider"
                title="Copy shareable URL to invite friends"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Invite Link
                  </>
                )}
              </button>
              
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="block text-[8px] font-black text-white/30 uppercase mb-1">Mode</span>
                  <span className="text-sm font-black text-white flex items-center gap-1">
                    {gameMode === 'FAST' ? '⚡ FAST' : '🔍 NORMAL'}
                  </span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="block text-[8px] font-black text-white/30 uppercase mb-1">Timer</span>
                  <span className="text-sm font-black text-white">
                    {gameMode === 'FAST' ? `${timerDuration / 60} MIN` : '∞ NONE'}
                  </span>
                </div>
              </div>
            </div>
            
            <p className="mt-4 text-[10px] text-white/20 font-medium leading-relaxed italic text-center">
              Settings are selected by host during room creation.
            </p>
          </div>

          <button
            onClick={leaveRoom}
            className="w-full flex items-center justify-center gap-2 p-4 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-2xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <LogOut className="w-5 h-5" />
            Leave Party
          </button>
        </div>

        {/* Right Column: Player List & Actions */}
        <div className="md:col-span-2 space-y-6">
          <div className="p-8 bg-white/5 border border-white/10 rounded-4xl backdrop-blur-xl min-h-[400px] flex flex-col">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/20 rounded-xl">
                  <Users className="w-6 h-6 text-blue-400" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-white">
                    {modeConfig ? `${mode} Room` : 'Party Lobby'}
                  </h1>
                  <p className="text-sm text-white/40 font-bold uppercase tracking-wider">
                    {players.length} / {maxPlayers} PLAYERS
                  </p>
                </div>
              </div>
              {modeConfig && (
                <div className="px-4 py-2 bg-blue-600/20 border border-blue-500/30 rounded-2xl">
                  <span className="font-black text-blue-300 text-sm uppercase tracking-wider">
                    {modeConfig.icon} {mode}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black text-white/30 uppercase tracking-[0.2em]">Players</label>
              <div className={`grid gap-3 ${
                maxPlayers === 2 ? 'grid-cols-2' : 
                maxPlayers === 3 ? 'grid-cols-3' : 
                'grid-cols-4'
              }`}>
                {Array.from({ length: maxPlayers }).map((_, idx) => {
                  const player = players[idx];
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col items-center justify-center p-4 rounded-2xl transition-all ${
                        player
                          ? 'bg-white/5 border border-white/10'
                          : 'bg-white/5 border border-dashed border-white/20'
                      }`}
                    >
                      {player ? (
                        <>
                          <div className="w-10 h-10 bg-linear-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center text-sm font-black text-white mb-2">
                            {player.name[0].toUpperCase()}
                          </div>
                          <p className="text-[10px] font-bold text-white text-center truncate w-full">
                            {player.name}
                          </p>
                          <div className="w-2 h-2 bg-emerald-500 rounded-full mt-1 animate-pulse" />
                        </>
                      ) : (
                        <>
                          <Ghost className="w-6 h-6 text-white/30 mb-2" />
                          <p className="text-[10px] font-bold text-white/40 uppercase">Waiting...</p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex-1" />

            <div className="mt-8 pt-8 border-t border-white/5 space-y-6">
              {/* Region selector removed for multiplayer - always random */}
              {isHost ? (
                <>
                  <button
                    onClick={handleStartMatch}
                    disabled={!isFull}
                    title={!isFull ? `Need ${slotsNeeded} more players (Shift+Click to force start for testing)` : 'Start the match'}
                    className="w-full flex items-center justify-center gap-3 p-6 bg-white text-slate-950 font-black text-xl rounded-2xl shadow-[0_20px_50px_rgba(255,255,255,0.1)] transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100 group"
                  >
                    <Play className="w-6 h-6 fill-current" />
                    START MISSION
                    <div className="absolute inset-0 rounded-2xl bg-white/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                  {!isFull && (
                    <p className="text-center text-xs text-white/40 font-bold uppercase tracking-wider">
                      Need {slotsNeeded} more {slotsNeeded === 1 ? 'player' : 'players'} to start
                    </p>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center gap-4 py-4 text-white/40">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <p className="font-bold uppercase tracking-widest text-sm animate-pulse">Waiting for host to start...</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
