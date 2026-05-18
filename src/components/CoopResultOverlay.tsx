'use client';

import { usePartyStore } from '@/store/partyStore';
import { Trophy, ArrowRight } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { LatLng, PlayerGuess } from '@/types';
import { playRevealSound } from '@/lib/sounds';

interface ResultMapProps {
  actualLocation: LatLng;
  playerGuesses: PlayerGuess[];
}

const ResultMap = dynamic<ResultMapProps>(() => import('./ResultMap'), { ssr: false });

function useCountUp(target: number, duration = 1000) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let frame = 0;
    const steps = Math.max(20, Math.floor(duration / 16));
    const tick = () => {
      frame += 1;
      setValue(Math.round((target * frame) / steps));
      if (frame < steps) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration]);
  return value;
}

export default function CoopResultOverlay() {
  const { finalGuesses, targetLocation, nextRound, players, me, currentRound, totalRounds, teamScore, hostId, leaveRoom } = usePartyStore();
  const router = useRouter();
  const [autoLeft, setAutoLeft] = useState(8);
  const isHost = hostId === me?.id;
  const isGameOver = currentRound >= totalRounds;

  const sorted = useMemo(() => [...finalGuesses].sort((a, b) => b.score - a.score), [finalGuesses]);
  const totalTeam = useMemo(() => players.reduce((sum, p) => sum + p.score, 0), [players]);
  const teamScoreCount = useCountUp(teamScore || 0, 950);
  const totalCount = useCountUp(totalTeam, 1300);

  useEffect(() => {
    playRevealSound();
  }, []);

  useEffect(() => {
    if (!isHost || isGameOver) return;
    const resetTimer = setTimeout(() => setAutoLeft(8), 0);
    const timer = setInterval(() => {
      setAutoLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          nextRound();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      clearTimeout(resetTimer);
      clearInterval(timer);
    };
  }, [isHost, isGameOver, nextRound, currentRound]);

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-slate-950 animate-in fade-in duration-500">
      <div className="absolute inset-0 bg-black/50 animate-fade-in" />

      <div className="absolute top-0 left-0 right-0 z-10 p-8 bg-linear-to-b from-slate-950 to-transparent flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className={`p-4 ${isGameOver ? 'bg-amber-500 glow-pulse' : 'bg-blue-600'} rounded-3xl`}>
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-black text-white tracking-tight">{isGameOver ? 'EXPEDITION COMPLETE' : `Round ${currentRound} Reveal`}</h1>
            <p className="text-sm text-white/40 font-bold uppercase tracking-[0.2em]">Cinematic Debrief</p>
          </div>
        </div>

        {isHost && (
          <div className="flex flex-col items-end gap-2">
            {!isGameOver ? (
              <button onClick={nextRound} className="flex items-center gap-3 px-8 py-5 bg-white text-slate-950 font-black text-xl rounded-2xl">
                NEXT ROUND <ArrowRight className="w-6 h-6" />
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  onClick={nextRound}
                  className="flex items-center gap-3 px-8 py-5 bg-amber-500 text-slate-950 font-black text-xl rounded-2xl"
                >
                  PLAY AGAIN
                </button>
                <button
                  onClick={() => {
                    leaveRoom();
                    router.push('/');
                  }}
                  className="flex items-center gap-3 px-6 py-5 bg-white/15 text-white font-black text-lg rounded-2xl border border-white/20"
                >
                  BACK TO LOBBY
                </button>
              </div>
            )}
            {!isGameOver && (
              <div className="w-52 h-2 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-blue-400 transition-all" style={{ width: `${(autoLeft / 8) * 100}%` }} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 relative">
        {targetLocation && <ResultMap actualLocation={targetLocation} playerGuesses={finalGuesses} />}
      </div>

      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10 w-full max-w-5xl px-6">
        <div className="bg-slate-900/80 border border-white/10 rounded-[2.5rem] p-7">
          <div className="flex items-center justify-between mb-4 text-white">
            <div className="text-sm uppercase tracking-widest text-white/50">Round Team Score</div>
            <div className="text-3xl font-black animate-count-up">{teamScoreCount.toLocaleString()}</div>
          </div>
          <div className="flex items-center justify-between mb-6 text-white">
            <div className="text-sm uppercase tracking-widest text-white/50">Team Total</div>
            <div className="text-2xl font-black">{totalCount.toLocaleString()}</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {sorted.map((guess, idx) => (
              <div key={guess.playerId} className={`p-4 rounded-2xl border ${idx === 0 ? 'bg-blue-600/20 border-blue-500/40' : 'bg-white/5 border-white/10'}`}>
                <div className="flex items-center justify-between text-white mb-2">
                  <div className="font-bold text-sm">{guess.playerName}</div>
                  <div>{idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '•'}</div>
                </div>
                <div className="text-white text-xl font-black">{guess.score.toLocaleString()}</div>
                <div className="text-blue-300 text-xs">{guess.distanceKm.toFixed(1)} km</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

