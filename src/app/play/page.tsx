'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useGameStore } from '@/store/gameStore';
import { fetchRandomImage } from '@/lib/mapillary';
import { SPAWN_REGIONS } from '@/lib/constants';
import GameHUD from '@/components/GameHUD';

// Dynamic imports for client-only components
const PanoramaViewer = dynamic(() => import('@/components/PanoramaViewer'), { ssr: false });
const Minimap = dynamic(() => import('@/components/Minimap'), { ssr: false });
const GuessMap = dynamic(() => import('@/components/GuessMap'), { ssr: false });
const ResultOverlay = dynamic(() => import('@/components/ResultOverlay'), { ssr: false });

export default function PlayPage() {
  const { phase, round, currentImageId, setImageLoaded, startGame } = useGameStore();
  const [initialLoading, setInitialLoading] = useState(true);

  // Initialize game on mount if needed
  useEffect(() => {
    if (phase === 'IDLE') {
      startGame();
    }
    setInitialLoading(false);
  }, []);

  // Handle image fetching when round changes or loading starts
  useEffect(() => {
    if (phase === 'LOADING') {
      const loadNewLocation = async () => {
        // Pick a random region
        const region = SPAWN_REGIONS[Math.floor(Math.random() * SPAWN_REGIONS.length)];
        
        // Fetch image
        const result = await fetchRandomImage(region.bbox);
        
        if (result) {
          // Note: setImageLoaded will transition phase to EXPLORING
          setImageLoaded(result.id, result.location);
        } else {
          // Retry if failed
          loadNewLocation();
        }
      };

      loadNewLocation();
    }
  }, [phase, setImageLoaded]);

  if (initialLoading) return null;

  return (
    <main className="relative w-full h-screen overflow-hidden bg-black">
      {/* 1. Exploration Layer */}
      {currentImageId && (
        <div className="absolute inset-0 z-0">
          <PanoramaViewer imageId={currentImageId} />
        </div>
      )}

      {/* 2. HUD Layer */}
      {phase === 'EXPLORING' && (
        <>
          <GameHUD />
          <Minimap />
        </>
      )}

      {/* 3. Guessing Layer */}
      {phase === 'GUESSING' && <GuessMap />}

      {/* 4. Result Layer */}
      {phase === 'RESULT' && <ResultOverlay />}

      {/* 5. Loading Overlay */}
      {phase === 'LOADING' && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 text-white">
          <div className="relative w-24 h-24 mb-8">
            <div className="absolute inset-0 border-4 border-blue-500/20 rounded-full" />
            <div className="absolute inset-0 border-4 border-blue-500 rounded-full border-t-transparent animate-spin" />
          </div>
          <h2 className="text-2xl font-black tracking-widest uppercase animate-pulse">
            Finding Location...
          </h2>
          <p className="mt-2 text-white/40 text-sm font-bold uppercase tracking-wider">
            Round {round}
          </p>
        </div>
      )}
    </main>
  );
}
