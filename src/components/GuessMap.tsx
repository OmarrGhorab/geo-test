'use client';

import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useGameStore } from '../store/gameStore';
import { X, Check } from 'lucide-react';

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || '';

export interface GuessMapProps {
  onConfirm?: (location: { lat: number; lng: number }) => void;
  onCancel?: () => void;
}

export default function GuessMap({ onConfirm, onCancel }: GuessMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const [guess, setGuess] = useState<{ lng: number; lat: number } | null>(null);
  
  const gameConfirmGuess = useGameStore((state) => state.confirmGuess);
  const gameCancelGuess = useGameStore((state) => state.cancelGuess);

  const handleConfirm = () => {
    if (guess) {
      if (onConfirm) {
        onConfirm(guess);
      } else {
        gameConfirmGuess(guess);
      }
    }
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    } else {
      gameCancelGuess();
    }
  };

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    mapRef.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/satellite-streets-v12',
      center: [0, 20],
      zoom: 1.5,
    });

    mapRef.current.on('click', (e) => {
      const { lng, lat } = e.lngLat;
      setGuess({ lng, lat });

      if (markerRef.current) {
        markerRef.current.setLngLat([lng, lat]);
      } else {
        markerRef.current = new mapboxgl.Marker({ color: '#ef4444' })
          .setLngLat([lng, lat])
          .addTo(mapRef.current!);
      }
    });

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900 animate-in fade-in zoom-in duration-300">
      <div className="flex items-center justify-between p-4 bg-slate-900/90 backdrop-blur-md border-b border-white/10">
        <h2 className="text-xl font-bold text-white">Place your guess</h2>
        <button 
          onClick={handleCancel}
          className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/70 hover:text-white"
        >
          <X className="w-6 h-6" />
        </button>
      </div>
      
      <div className="flex-1 relative">
        <div ref={mapContainer} className="w-full h-full" />
        
        {guess && (
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2">
            <button
              onClick={handleConfirm}
              className="flex items-center gap-2 px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-full shadow-2xl transition-all hover:scale-105 active:scale-95 group"
            >
              <Check className="w-6 h-6" />
              CONFIRM GUESS
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
