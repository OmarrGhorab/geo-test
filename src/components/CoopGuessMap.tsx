'use client';

import { usePartyStore } from '@/store/partyStore';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, Navigation, CheckCircle2 } from 'lucide-react';
import { LatLng } from '@/types';

const GuessMapBase = dynamic(() => import('./GuessMap'), { ssr: false });

export default function CoopGuessMap() {
  const { submitFinalGuess, me, players } = usePartyStore();
  const [tempGuess, setTempGuess] = useState<LatLng | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleConfirm = () => {
    if (tempGuess) {
      submitFinalGuess(tempGuess);
      setIsSubmitted(true);
    }
  };

  const hasGuessed = players.find(p => p.id === me?.id)?.status === 'Guessing';

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-slate-950 animate-in fade-in duration-300">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 p-8 bg-linear-to-b from-slate-950/80 to-transparent flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-600 rounded-2xl">
            <MapPin className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight uppercase italic">Final Decision</h1>
            <p className="text-xs text-white/40 font-bold uppercase tracking-widest mt-1">Pinpoint the investigation target</p>
          </div>
        </div>

        {isSubmitted ? (
          <div className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-8 py-4 rounded-2xl font-black text-lg flex items-center gap-3 animate-pulse">
            <CheckCircle2 className="w-6 h-6" />
            GUESS SUBMITTED
          </div>
        ) : (
          <button
            disabled={!tempGuess}
            onClick={handleConfirm}
            className="pointer-events-auto flex items-center gap-3 px-10 py-5 bg-white text-slate-950 font-black text-xl rounded-2xl shadow-2xl transition-all hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 group"
          >
            CONFIRM LOCATION
            <Navigation className="w-6 h-6 fill-current group-hover:rotate-12 transition-transform" />
          </button>
        )}
      </div>

      {/* Map Implementation - Reusing existing GuessMap logic but controlling the submission */}
      <div className="flex-1 relative">
        <GuessMapBase 
          onConfirm={(loc) => {
            setTempGuess(loc);
            handleConfirm();
          }}
          onCancel={() => {
            // In multiplayer, maybe just go back to exploring?
            // For now, we'll stay in guessing phase until results.
          }}
        />
      </div>

      {/* Instructions Overlay */}
      {!isSubmitted && !tempGuess && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none">
          <div className="bg-slate-900/60 backdrop-blur-xl border border-white/10 rounded-full px-8 py-4 text-white/60 font-bold text-sm flex items-center gap-3 animate-in zoom-in-95 duration-700">
            <Navigation className="w-4 h-4" />
            CLICK THE MAP TO PLACE YOUR MARKER
          </div>
        </div>
      )}
    </div>
  );
}
