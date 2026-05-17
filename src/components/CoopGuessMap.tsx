'use client';

import { usePartyStore } from '@/store/partyStore';
import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { MapPin, Navigation, CheckCircle2 } from 'lucide-react';
import { LatLng } from '@/types';

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || '';

export default function CoopGuessMap() {
  const { submitFinalGuess, moveSharedGuess, sharedGuessLocation, sharedGuessMovedBy, me, hostId } = usePartyStore();
  const [tempGuess, setTempGuess] = useState<LatLng | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);

  const isHost = hostId === me?.id;

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;
    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/satellite-streets-v12',
      center: [0, 20],
      zoom: 1.5,
    });
    mapRef.current = map;

    map.on('click', (e) => {
      const loc = { lat: e.lngLat.lat, lng: e.lngLat.lng };
      setTempGuess(loc);
      moveSharedGuess(loc);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [moveSharedGuess]);

  useEffect(() => {
    const guess = sharedGuessLocation || tempGuess;
    if (!mapRef.current || !guess) return;
    if (!markerRef.current) {
      markerRef.current = new mapboxgl.Marker({ color: '#f59e0b' }).setLngLat([guess.lng, guess.lat]).addTo(mapRef.current);
    } else {
      markerRef.current.setLngLat([guess.lng, guess.lat]);
    }
  }, [sharedGuessLocation, tempGuess]);

  const handleConfirm = () => {
    const location = sharedGuessLocation || tempGuess;
    if (!location || !isHost) return;
    submitFinalGuess(location);
    setIsSubmitted(true);
  };

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-slate-950">
      <div className="absolute top-0 left-0 right-0 z-10 p-8 bg-linear-to-b from-slate-950/85 to-transparent flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white uppercase">Team Guess Marker</h1>
          <p className="text-xs text-white/50 uppercase tracking-widest">Moved by: {sharedGuessMovedBy || 'No one yet'}</p>
        </div>

        {isHost ? (
          isSubmitted ? (
            <div className="bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-8 py-4 rounded-2xl font-black text-lg flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6" />CONFIRMED
            </div>
          ) : (
            <button disabled={!sharedGuessLocation && !tempGuess} onClick={handleConfirm} className="flex items-center gap-3 px-8 py-4 bg-white text-slate-950 font-black rounded-2xl disabled:opacity-50">
              CONFIRM TEAM LOCATION <Navigation className="w-5 h-5" />
            </button>
          )
        ) : (
          <div className="px-6 py-3 rounded-xl bg-white/10 text-white/70">Waiting for host to confirm...</div>
        )}
      </div>

      <div ref={mapContainer} className="w-full h-full" />

      <div className="absolute bottom-4 left-4 right-4 flex flex-wrap gap-2 justify-center">
        {usePartyStore.getState().players.map((p, idx) => (
          <div key={p.id} className="px-3 py-2 rounded-lg bg-black/50 border border-white/10 text-xs text-white/70">
            <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ backgroundColor: ['#3b82f6', '#ef4444', '#10b981', '#f59e0b'][idx % 4] }} />
            {p.name}
          </div>
        ))}
      </div>

      <div className="absolute top-24 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
        <div className="bg-slate-900/60 border border-white/10 rounded-full px-8 py-4 text-white/70 text-sm flex items-center gap-3">
          <MapPin className="w-4 h-4" />CLICK MAP TO MOVE SHARED MARKER
        </div>
      </div>
    </div>
  );
}

