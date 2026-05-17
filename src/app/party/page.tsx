'use client';

import { useEffect, useState, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { usePartyStore } from '@/store/partyStore';
import { fetchNearbyImages } from '@/lib/mapillary';
import PartyLobby from '@/components/PartyLobby';
import CoopHUD from '@/components/CoopHUD';
import CoopGuessMap from '@/components/CoopGuessMap';
import CoopResultOverlay from '@/components/CoopResultOverlay';
import { useRouter, useSearchParams } from 'next/navigation';

// Dynamic imports
const PanoramaViewer = dynamic(() => import('@/components/PanoramaViewer'), { ssr: false });
const Minimap = dynamic(() => import('@/components/Minimap'), { ssr: false });

function PartyPageContent() {
  const { 
    roomCode, 
    phase, 
    me, 
    players, 
    targetLocation, 
    updateLocation,
    currentRound,
    joinRoom
  } = usePartyStore();
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const [currentImageId, setCurrentImageId] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [showInterstitial, setShowInterstitial] = useState(false);

  // Handle URL sync - check for room code in URL and auto-join
  useEffect(() => {
    const urlRoomCode = searchParams.get('room');
    const urlPlayerName = searchParams.get('player');
    
    if (urlRoomCode && urlPlayerName && !roomCode && !isInitialized) {
      // Auto-join from URL
      console.log('[Party] Auto-joining from URL:', urlRoomCode);
      joinRoom(urlRoomCode.toUpperCase(), decodeURIComponent(urlPlayerName));
      setIsInitialized(true);
    } else if (!urlRoomCode && roomCode && !isInitialized) {
      // Update URL when room code is set (from manual creation/join)
      const playerName = me?.name || 'PLAYER';
      const newUrl = `/party?room=${roomCode}&player=${encodeURIComponent(playerName)}`;
      window.history.replaceState({}, '', newUrl);
      setIsInitialized(true);
    }
  }, [searchParams, roomCode, me?.name, joinRoom, isInitialized]);

  // Redirect if no room code (accidental direct navigation)
  useEffect(() => {
    if (isInitialized && !roomCode) {
      router.push('/');
    }
  }, [roomCode, router, isInitialized]);

  // Handle spawn and image assignment
  useEffect(() => {
    if (phase === 'EXPLORING' && me?.imageId) {
      setCurrentImageId(me.imageId);
    }
  }, [phase, me?.imageId]);

  useEffect(() => {
    if (phase === 'LOADING') {
      setShowInterstitial(true);
      const t = setTimeout(() => setShowInterstitial(false), 1500);
      return () => clearTimeout(t);
    }
  }, [phase, currentRound]);

  if (!roomCode) return null;

  return (
    <main className="relative w-full h-screen overflow-hidden bg-slate-950">
      {/* 1. Lobby Phase */}
      {phase === 'LOBBY' && <PartyLobby />}

      {/* 2. Exploration Phase */}
      {phase === 'EXPLORING' && (
        <>
          {currentImageId && (
            <PanoramaViewer 
              imageId={currentImageId} 
              onImage={(id, loc) => updateLocation(id, loc)}
            />
          )}
          <CoopHUD />
          <Minimap />
        </>
      )}

      {/* 3. Guessing Phase */}
      {phase === 'GUESSING' && <CoopGuessMap />}

      {/* 4. Result Phase */}
      {phase === 'RESULT' && <CoopResultOverlay />}

      {/* 5. Loading Overlay */}
      {phase === 'LOADING' && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 text-white">
          <div className="relative w-24 h-24 mb-8">
            <div className="absolute inset-0 border-4 border-blue-500/20 rounded-full" />
            <div className="absolute inset-0 border-4 border-blue-500 rounded-full border-t-transparent animate-spin" />
          </div>
          <h2 className="text-2xl font-black tracking-widest uppercase animate-pulse text-center">
            Deploying Investigation Team...
          </h2>
          <p className="mt-2 text-white/40 text-sm font-bold uppercase tracking-wider">
            Round {currentRound}
          </p>
        </div>
      )}
      {showInterstitial && (
        <div className="absolute inset-0 z-[60] bg-black/75 flex items-center justify-center animate-fade-in">
          <div className="text-center">
            <p className="text-white/50 text-xs uppercase tracking-[0.2em]">Investigation Briefing</p>
            <h3 className="text-white text-4xl font-black mt-2">Round {currentRound} of {usePartyStore.getState().totalRounds}</h3>
          </div>
        </div>
      )}
    </main>
  );
}

export default function PartyPage() {
  return (
    <Suspense fallback={
      <div className="relative w-full h-screen overflow-hidden bg-slate-950 flex items-center justify-center">
        <div className="text-white text-center">
          <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="font-bold uppercase tracking-widest">Loading Party...</p>
        </div>
      </div>
    }>
      <PartyPageContent />
    </Suspense>
  );
}
