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

const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#a855f7'];

export default function ResultMap({ actualLocation, playerGuesses }: ResultMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const me = usePartyStore((state) => state.me);
  const explorationPaths = usePartyStore((state) => state.explorationPaths);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [0, 15],
      zoom: 1,
    });

    mapRef.current = map;

    map.on('load', () => {
      const actual = document.createElement('div');
      actual.className = 'w-6 h-6 rounded-full border-4 border-white bg-emerald-500 animate-pulse-ring';
      new mapboxgl.Marker(actual).setLngLat([actualLocation.lng, actualLocation.lat]).addTo(map);

      setTimeout(() => {
        map.flyTo({ center: [actualLocation.lng, actualLocation.lat], zoom: 6, duration: 1600, essential: true });
      }, 350);

      const bounds = new mapboxgl.LngLatBounds().extend([actualLocation.lng, actualLocation.lat]);

      playerGuesses.forEach((guess, idx) => {
        const color = COLORS[idx % COLORS.length];
        const isMe = guess.playerId === me?.id;

        const guessEl = document.createElement('div');
        guessEl.className = 'w-5 h-5 rounded-full border-2 border-white shadow-lg flex items-center justify-center text-[8px] font-black text-white';
        guessEl.style.background = isMe ? '#3b82f6' : color;
        guessEl.innerText = guess.playerName[0].toUpperCase();
        new mapboxgl.Marker(guessEl).setLngLat([guess.location.lng, guess.location.lat]).addTo(map);
        bounds.extend([guess.location.lng, guess.location.lat]);

        const lineId = `line-${guess.playerId}`;
        map.addSource(lineId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: [[guess.location.lng, guess.location.lat], [actualLocation.lng, actualLocation.lat]],
            },
          },
        });

        map.addLayer({
          id: `${lineId}-layer`,
          type: 'line',
          source: lineId,
          paint: {
            'line-color': color,
            'line-width': 2,
            'line-dasharray': [1.5, 2],
            'line-opacity': 0.85,
          },
        });
      });

      Object.entries(explorationPaths).forEach(([pid, points], idx) => {
        if (points.length < 2) return;
        const pathId = `path-${pid}`;
        map.addSource(pathId, {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: points.map((p) => [p.lng, p.lat]),
            },
          },
        });

        map.addLayer({
          id: `${pathId}-layer`,
          type: 'line',
          source: pathId,
          paint: {
            'line-color': COLORS[idx % COLORS.length],
            'line-width': 3,
            'line-opacity': 0.45,
          },
        });

        const spawn = document.createElement('div');
        spawn.className = 'w-3 h-3 rounded-full border border-white';
        spawn.style.background = COLORS[idx % COLORS.length];
        new mapboxgl.Marker(spawn).setLngLat([points[0].lng, points[0].lat]).addTo(map);
      });

      setTimeout(() => {
        map.fitBounds(bounds, { padding: 90, duration: 1700 });
      }, 2300);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [actualLocation, playerGuesses, me, explorationPaths]);

  return <div ref={mapContainer} className="w-full h-full" />;
}

