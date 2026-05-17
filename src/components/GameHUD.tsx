'use client';

import { useGameStore } from '../store/gameStore';
import { Map, Info } from 'lucide-react';

export default function GameHUD() {
  const { round, totalRounds, scores, openGuessMap } = useGameStore();
  const totalScore = scores.reduce((a, b) => a + b, 0);

  return (
    <div className="fixed inset-x-0 top-0 pointer-events-none p-6 flex justify-between items-start z-30">
      {/* Top Left: Stats */}
      <div className="flex flex-col gap-2 pointer-events-auto">
        <div className="bg-slate-900/60 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center gap-6">
            <div>
              <p className="text-[10px] font-black text-white/40 uppercase tracking-widest">Round</p>
              <p className="text-xl font-black text-white">{round} <span className="text-white/30">/ {totalRounds}</span></p>
            </div>
            <div className="w-px h-8 bg-white/10" />
            <div>
              <p className="text-[10px] font-black text-white/40 uppercase tracking-widest">Total Score</p>
              <p className="text-xl font-black text-white">{totalScore.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Top Right: Empty space */}

      {/* Bottom Center: Guess Button */}
      <div className="fixed bottom-10 left-1/2 -translate-x-1/2 pointer-events-auto">
        <button
          onClick={openGuessMap}
          className="flex items-center gap-3 px-10 py-5 bg-white text-slate-950 font-black rounded-2xl shadow-[0_20px_50px_rgba(255,255,255,0.2)] transition-all hover:scale-105 active:scale-95 group"
        >
          <Map className="w-6 h-6" />
          GUESS LOCATION
        </button>
      </div>
    </div>
  );
}
