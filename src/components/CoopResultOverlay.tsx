'use client';

import { usePartyStore } from '@/store/partyStore';
import { Trophy, ArrowRight, MapPin, Navigation, Globe, CheckCircle2 } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { LatLng, PlayerGuess } from '@/types';

interface ResultMapProps {
  actualLocation: LatLng;
  playerGuesses: PlayerGuess[];
}

const ResultMap = dynamic<ResultMapProps>(() => import('./ResultMap'), { ssr: false });

export default function CoopResultOverlay() {
  const { finalGuesses, targetLocation, nextRound, players, me, currentRound, totalRounds } = usePartyStore();

  const isHost = players[0]?.id === me?.id;
  const isGameOver = currentRound >= totalRounds;

  // Transform finalGuesses for ResultMap
  // ResultMap expects: { playerGuesses: PlayerGuess[], actualLocation: LatLng }
  
  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-slate-950 animate-in fade-in duration-500">
      {/* Header Info */}
      <div className="absolute top-0 left-0 right-0 z-10 p-8 bg-linear-to-b from-slate-950 to-transparent flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-6">
          <div className={`p-4 ${isGameOver ? 'bg-amber-500 animate-bounce' : 'bg-blue-600'} rounded-3xl shadow-[0_10px_30px_rgba(37,99,235,0.4)] animate-in slide-in-from-top-4 duration-700`}>
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-black text-white tracking-tight">
              {isGameOver ? 'EXPEDITION COMPLETE' : `Round ${currentRound} Results`}
            </h1>
            <p className="text-sm text-white/40 font-bold uppercase tracking-[0.2em]">
              {isGameOver ? 'Final investigation summary' : 'Investigation Phase Complete'}
            </p>
          </div>
        </div>

        {isHost && (
          <button
            onClick={nextRound}
            className={`pointer-events-auto flex items-center gap-3 px-8 py-5 ${isGameOver ? 'bg-amber-500' : 'bg-white'} text-slate-950 font-black text-xl rounded-2xl shadow-2xl transition-all hover:scale-105 active:scale-95 group`}
          >
            {isGameOver ? 'FINISH EXPEDITION' : 'NEXT ROUND'}
            <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
          </button>
        )}
      </div>

      {/* Map Content */}
      <div className="flex-1 relative">
        {targetLocation && (
          <ResultMap 
            actualLocation={targetLocation}
            playerGuesses={finalGuesses}
          />
        )}
      </div>

      {/* Leaderboard / Individual Results */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-10 w-full max-w-4xl px-6 pointer-events-none">
        <div className="bg-slate-900/80 backdrop-blur-2xl border border-white/10 rounded-[2.5rem] p-8 shadow-[0_30px_60px_rgba(0,0,0,0.8)] pointer-events-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {finalGuesses.sort((a, b) => b.score - a.score).map((guess, idx) => (
              <div 
                key={guess.playerId}
                className={`relative p-5 rounded-2xl border transition-all ${
                  idx === 0 ? 'bg-blue-600/20 border-blue-500/30' : 'bg-white/5 border-white/5'
                }`}
              >
                {idx === 0 && (
                  <div className="absolute -top-3 -right-2 p-1.5 bg-amber-500 rounded-lg shadow-lg">
                    <CheckCircle2 className="w-3 h-3 text-white" />
                  </div>
                )}
                
                <div className="flex items-center gap-3 mb-4">
                   <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center text-xs font-black text-white">
                      {guess.playerName[0].toUpperCase()}
                   </div>
                   <p className="font-bold text-white text-sm truncate">{guess.playerName}</p>
                </div>

                <div className="flex items-end justify-between">
                   <div>
                      <p className="text-[10px] font-black text-white/30 uppercase tracking-widest mb-1">
                        {isGameOver ? 'Final Score' : 'Round Score'}
                      </p>
                      <p className="text-2xl font-black text-white">
                        {guess.score.toLocaleString()}
                      </p>
                      {!isGameOver && players.find(p => p.id === guess.playerId) && (
                        <p className="text-[10px] font-bold text-white/20 mt-1 uppercase">
                          Total: {players.find(p => p.id === guess.playerId)?.score.toLocaleString()}
                        </p>
                      )}
                   </div>
                   <div className="text-right">
                      <p className="text-[10px] font-black text-white/30 uppercase tracking-widest mb-1">Distance</p>
                      <p className="text-sm font-bold text-blue-400">{guess.distanceKm.toFixed(1)} km</p>
                   </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
