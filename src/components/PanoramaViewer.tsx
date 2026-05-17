'use client';

import { useEffect, useRef, useState } from 'react';
import { Viewer, NavigationDirection, CameraControls } from 'mapillary-js';
import 'mapillary-js/dist/mapillary.css';
import { usePartyStore } from '../store/partyStore';

interface PanoramaViewerProps {
  imageId: string;
  onImage?: (id: string, location: { lat: number; lng: number }) => void;
}

export default function PanoramaViewer({ imageId, onImage }: PanoramaViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const updateLocation = usePartyStore((state) => state.updateLocation);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMovingRef = useRef(false);
  const currentViewerImageRef = useRef<string>(imageId);



  // Create the viewer ONCE
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;

    // --- Silence annoying Mapillary cancellation errors ---
    const originalError = console.error;
    const originalWarn = console.warn;
    const originalLog = console.log;

    const shouldSuppress = (args: any[]) => {
      const msg = args.map(a => (a?.toString() || '')).join(' ');
      return (
        msg.includes('viewer removed') || 
        msg.includes('subsequent request') || 
        msg.includes('CancelMapillaryError') ||
        msg.includes('deactivate cover') ||
        msg.includes('Service temporarily unavailable') ||
        msg.includes('Incorrect mesh URL') ||
        msg.includes('Canvas2D limitations')
      );
    };

    console.error = (...args) => {
      if (shouldSuppress(args)) return;
      originalError.apply(console, args);
    };

    console.warn = (...args) => {
      if (shouldSuppress(args)) return;
      originalWarn.apply(console, args);
    };

    console.log = (...args) => {
      if (shouldSuppress(args)) return;
      originalLog.apply(console, args);
    };

    const handler = (e: PromiseRejectionEvent) => {
      const msg = e.reason?.message || '';
      const name = e.reason?.name || '';
      const reasonStr = e.reason?.toString() || '';
      if (
        name === 'CancelMapillaryError' || 
        msg.includes('viewer removed') || 
        msg.includes('subsequent request') ||
        msg.includes('Service temporarily unavailable') ||
        reasonStr.includes('CancelMapillaryError') ||
        reasonStr.includes('deactivate cover')
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('unhandledrejection', handler);
    // --------------------------------------------------------

    const accessToken = process.env.NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN;
    if (!accessToken) {
      setError('Mapillary Token Missing');
      return;
    }

    const viewer = new Viewer({
      accessToken,
      container: containerRef.current,
      imageId,
      cameraControls: CameraControls.Street,
      component: {
        cover: false,
        direction: true,
        zoom: true,
        keyboard: true,
        bearing: true,
        sequence: false,
      },
    });

    viewerRef.current = viewer;

    // Safety timeout: hide spinner after 8 seconds even if 'load' event didn't fire
    const timer = setTimeout(() => {
      setIsReady(true);
    }, 8000);

    viewer.on('load', () => {
      clearTimeout(timer);
      setIsReady(true);
      setError(null);
    });

    // Handle internal Mapillary errors
    const onMapillaryError = (e: any) => {
      console.warn('Mapillary Viewer Error:', e);
      if (e.message?.includes('Service temporarily unavailable')) {
        setError('Mapillary Service Unavailable (Rate Limited?)');
      }
    };

    // When the viewer navigates to a new image (user walked or we called moveTo),
    // just update the player's lat/lng silently — do NOT call setImageLoaded
    viewer.on('image', (event) => {
      const img = event.image;
      if (img?.lngLat) {
        currentViewerImageRef.current = img.id;
        const location = { lng: img.lngLat.lng, lat: img.lngLat.lat };
        updateLocation(img.id, location);
        if (onImage) {
          onImage(img.id, location);
        }
      }
    });

    // WASD movement
    const onKeyDown = (e: KeyboardEvent) => {
      if (!viewerRef.current || isMovingRef.current) return;
      const key = e.key.toLowerCase();
      
      if (key === 'w' || key === 's') {
        isMovingRef.current = true;
        const direction = key === 'w' ? NavigationDirection.Next : NavigationDirection.Prev;
        
        viewerRef.current.moveDir(direction)
          .catch(() => { /* ignore movement errors */ })
          .finally(() => {
            // Allow next movement after a small delay
            setTimeout(() => {
              isMovingRef.current = false;
            }, 250);
          });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    
    // Handle snapshot requests from other components (like CoopHUD)
    const onSnapshotRequest = async () => {
      if (!viewerRef.current) return;
      try {
        const viewer = viewerRef.current as any;
        const canvas = viewer.getCanvas ? viewer.getCanvas() : viewer.getContainer()?.querySelector('canvas');
        
        if (canvas) {
          console.log('[Snapshot] Requesting capture...');
          // Force a redraw
          viewer.resize(); 
          
          // Wait longer to ensure the WebGL buffer is ready and populated
          setTimeout(() => {
            try {
              let finalDataUrl = canvas.toDataURL('image/jpeg', 0.8);
              
              // If the data URL is huge (e.g., > 1MB), try downscaling it
              if (finalDataUrl.length > 800000) {
                console.log('[Snapshot] Image large, attempting downscale...');
                const offscreen = document.createElement('canvas');
                const ctx = offscreen.getContext('2d');
                const img = new Image();
                img.onload = () => {
                  // Aim for a max width/height of 1280
                  const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
                  offscreen.width = img.width * scale;
                  offscreen.height = img.height * scale;
                  ctx?.drawImage(img, 0, 0, offscreen.width, offscreen.height);
                  finalDataUrl = offscreen.toDataURL('image/jpeg', 0.7);
                  console.log('[Snapshot] Downscaled size:', finalDataUrl.length);
                  window.dispatchEvent(new CustomEvent('mapillary-snapshot-ready', { detail: finalDataUrl }));
                };
                img.src = finalDataUrl;
              } else {
                if (finalDataUrl === 'data:,' || finalDataUrl.length < 1000) {
                  console.warn('[Snapshot] Captured data URL seems empty or too small');
                }
                window.dispatchEvent(new CustomEvent('mapillary-snapshot-ready', { detail: finalDataUrl }));
                console.log('[Snapshot] Capture ready, size:', finalDataUrl.length);
              }
            } catch (e) {
              console.error('[Snapshot] toDataURL failed:', e);
            }
          }, 150);
        } else {
          console.error('[Snapshot] Mapillary canvas not found');
        }
      } catch (err) {
        console.error('[Snapshot] Error:', err);
      }
    };
    window.addEventListener('mapillary-request-snapshot', onSnapshotRequest);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mapillary-request-snapshot', onSnapshotRequest);
      try { viewer.remove(); } catch { /* ignore */ }
      viewerRef.current = null;
      
      // Restore console methods after a short delay to catch async rejections from remove()
      setTimeout(() => {
        window.removeEventListener('unhandledrejection', handler);
        console.error = originalError;
        console.warn = originalWarn;
        console.log = originalLog;
      }, 100);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updateLocation]);

  // When a NEW ROUND starts, the parent gives us a different imageId.
  // Tell the viewer to jump there.
  useEffect(() => {
    if (!viewerRef.current || !isReady) return;
    if (imageId === currentViewerImageRef.current) return; // already showing this

    currentViewerImageRef.current = imageId;
    viewerRef.current.moveTo(imageId).catch(() => {
      setError('Failed to load panorama location');
    });
  }, [imageId, isReady]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full bg-black" />
      {(!isReady || error) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 backdrop-blur-sm z-10">
          {!error ? (
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-white"></div>
          ) : (
            <div className="text-center p-6 bg-red-500/20 rounded-xl border border-red-500/40 backdrop-blur-md">
              <p className="text-white font-bold mb-2">{error}</p>
              <p className="text-white/60 text-sm">Wait a moment or try another round</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
