'use client';

import { useEffect, useRef } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { usePartyStore } from '../store/partyStore';

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || '';

export default function Minimap() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const actualLocation = usePartyStore((state) => state.targetLocation);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    mapRef.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: actualLocation ? [actualLocation.lng, actualLocation.lat] : [0, 0],
      zoom: 3,
      interactive: false,
    });

    const el = document.createElement('div');
    el.className = 'w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-[0_0_10px_rgba(59,130,246,0.8)] animate-pulse';
    
    markerRef.current = new mapboxgl.Marker(el)
      .setLngLat(actualLocation ? [actualLocation.lng, actualLocation.lat] : [0, 0])
      .addTo(mapRef.current);

    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && actualLocation) {
      mapRef.current.setCenter([actualLocation.lng, actualLocation.lat]);
      markerRef.current?.setLngLat([actualLocation.lng, actualLocation.lat]);
    }
  }, [actualLocation]);

  return (
    <>
      {/* Only show minimap in development mode */}
      {process.env.NODE_ENV === 'development' && (
        <div className="absolute top-32 right-6 w-48 h-48 rounded-xl overflow-hidden border-2 border-white/20 shadow-2xl z-20 group transition-all duration-300 hover:scale-110">
          <div ref={mapContainer} className="w-full h-full" />
          <div className="absolute inset-0 pointer-events-none border border-white/10 rounded-xl" />
          <div className="absolute bottom-2 left-2 bg-red-500/80 px-2 py-1 rounded text-[8px] font-black text-white uppercase">
            DEV ONLY
          </div>
        </div>
      )}
    </>
  );
}
