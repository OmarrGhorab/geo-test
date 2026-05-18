'use client';

import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useGameStore } from '../store/gameStore';
import { Trophy, ArrowRight, MapPin } from 'lucide-react';
import { useRouter } from 'next/navigation';

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || '';

export default function ResultOverlay() {
  const router = useRouter();
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  
  const { actualLocation, guessLocation, distanceKm, scores, nextRound, totalRounds, startGame } = useGameStore();
  const currentScore = scores[scores.length - 1];
  const isGameOver = scores.length >= totalRounds;

  useEffect(() => {
    if (!mapContainer.current || !actualLocation || !guessLocation || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [
        (actualLocation.lng + guessLocation.lng) / 2,
        (actualLocation.lat + guessLocation.lat) / 2
      ],
      zoom: 1,
    });

    mapRef.current = map;

    map.on('load', () => {
      // Add markers
      new mapboxgl.Marker({ color: '#22c55e' }) // Actual (Green)
        .setLngLat([actualLocation.lng, actualLocation.lat])
        .addTo(map);

      new mapboxgl.Marker({ color: '#ef4444' }) // Guess (Red)
        .setLngLat([guessLocation.lng, guessLocation.lat])
        .addTo(map);

      // Draw line
      map.addSource('line', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [
              [guessLocation.lng, guessLocation.lat],
              [actualLocation.lng, actualLocation.lat],
            ],
          },
        },
      });

      map.addLayer({
        id: 'line-layer',
        type: 'line',
        source: 'line',
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#ffffff',
          'line-width': 2,
          'line-dasharray': [2, 2],
        },
      });

      // Fit bounds
      const bounds = new mapboxgl.LngLatBounds()
        .extend([actualLocation.lng, actualLocation.lat])
        .extend([guessLocation.lng, guessLocation.lat]);

      map.fitBounds(bounds, { padding: 100, duration: 2000 });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [actualLocation, guessLocation]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 animate-in fade-in duration-500">
      <div className="flex-1 relative">
        <div ref={mapContainer} className="w-full h-full" />
        
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-full max-w-md px-4">
          <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl text-center">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-yellow-500/20 rounded-full">
                <Trophy className="w-8 h-8 text-yellow-500" />
              </div>
            </div>
            
            <h2 className="text-4xl font-black text-white mb-1">{currentScore.toLocaleString()} pts</h2>
            <p className="text-white/60 text-lg mb-6">
              You were <span className="text-white font-bold">{distanceKm?.toFixed(2)} km</span> away
            </p>
            
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="p-3 bg-white/5 rounded-xl border border-white/5 text-left">
                <div className="flex items-center gap-2 text-red-400 text-xs font-bold uppercase mb-1">
                  <MapPin className="w-3 h-3" /> Your Guess
                </div>
                <div className="text-white/90 text-sm truncate">
                  {guessLocation?.lat.toFixed(4)}, {guessLocation?.lng.toFixed(4)}
                </div>
              </div>
              <div className="p-3 bg-white/5 rounded-xl border border-white/5 text-left">
                <div className="flex items-center gap-2 text-green-400 text-xs font-bold uppercase mb-1">
                  <MapPin className="w-3 h-3" /> Actual
                </div>
                <div className="text-white/90 text-sm truncate">
                  {actualLocation?.lat.toFixed(4)}, {actualLocation?.lng.toFixed(4)}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                if (isGameOver) {
                  startGame();
                  return;
                }
                nextRound();
              }}
              className="w-full py-4 bg-white text-slate-950 font-black rounded-xl hover:bg-slate-200 transition-all flex items-center justify-center gap-2 group"
            >
              {isGameOver ? 'PLAY AGAIN' : 'NEXT ROUND'}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
            {isGameOver && (
              <button
                onClick={() => router.push('/')}
                className="mt-3 w-full py-3 bg-white/10 text-white font-bold rounded-xl border border-white/15 hover:bg-white/15 transition-all"
              >
                BACK TO LOBBY
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
