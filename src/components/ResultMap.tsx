'use client';

import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { LatLng, PlayerGuess } from '@/types';
import { usePartyStore } from '@/store/partyStore';

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || '';

interface ResultMapProps {
  actualLocation: LatLng;
  playerGuesses: PlayerGuess[];
}

export default function ResultMap({ actualLocation, playerGuesses }: ResultMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const me = usePartyStore(state => state.me);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [actualLocation.lng, actualLocation.lat],
      zoom: 1,
    });

    mapRef.current = map;

    map.on('load', () => {
      // Add actual location marker (Green)
      const el = document.createElement('div');
      el.className = 'w-6 h-6 bg-emerald-500 rounded-full border-4 border-white shadow-xl flex items-center justify-center';
      el.innerHTML = '<div class="w-1.5 h-1.5 bg-white rounded-full"></div>';
      
      new mapboxgl.Marker(el)
        .setLngLat([actualLocation.lng, actualLocation.lat])
        .addTo(map);

      const bounds = new mapboxgl.LngLatBounds().extend([actualLocation.lng, actualLocation.lat]);

      // Add each player's guess
      playerGuesses.forEach((guess, idx) => {
        const isMe = guess.playerId === me?.id;
        const guessEl = document.createElement('div');
        guessEl.className = `w-5 h-5 ${isMe ? 'bg-blue-500' : 'bg-red-500'} rounded-full border-2 border-white shadow-lg flex items-center justify-center`;
        
        // Add player initial
        const initial = document.createElement('span');
        initial.className = 'text-[8px] font-black text-white';
        initial.innerText = guess.playerName[0].toUpperCase();
        guessEl.appendChild(initial);

        new mapboxgl.Marker(guessEl)
          .setLngLat([guess.location.lng, guess.location.lat])
          .addTo(map);

        bounds.extend([guess.location.lng, guess.location.lat]);

        // Draw line from guess to actual
        const lineId = `line-${guess.playerId}`;
        map.addSource(lineId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: [
                [guess.location.lng, guess.location.lat],
                [actualLocation.lng, actualLocation.lat],
              ],
            },
          },
        });

        map.addLayer({
          id: `${lineId}-layer`,
          type: 'line',
          source: lineId,
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': isMe ? '#3b82f6' : '#ffffff',
            'line-width': 2,
            'line-dasharray': [2, 2],
            'line-opacity': isMe ? 0.8 : 0.4
          },
        });
      });

      // Fit all markers in view
      map.fitBounds(bounds, { padding: 100, duration: 2000 });
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [actualLocation, playerGuesses, me]);

  return <div ref={mapContainer} className="w-full h-full" />;
}
