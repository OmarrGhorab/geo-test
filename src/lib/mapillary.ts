import { LatLng } from '../types';
import { getRandomPointInBbox } from './geo';

const MAPILLARY_TOKEN = process.env.NEXT_PUBLIC_MAPILLARY_CLIENT_TOKEN;

export async function fetchRandomImage(bbox: [number, number, number, number]): Promise<{ id: string; location: LatLng } | null> {
  if (!MAPILLARY_TOKEN) {
    console.error('Mapillary token missing');
    return null;
  }

  // Generate a few random points to try
  for (let i = 0; i < 5; i++) {
    const point = getRandomPointInBbox(bbox);
    
    // Create a small 100m bbox around the point
    const delta = 0.001;
    const miniBbox = [point.lng - delta, point.lat - delta, point.lng + delta, point.lat + delta];

    const url = `https://graph.mapillary.com/images?bbox=${miniBbox.join(',')}&is_pano=true&fields=id,geometry&limit=1&access_token=${MAPILLARY_TOKEN}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.data && data.data.length > 0) {
        const image = data.data[0];
        return {
          id: image.id,
          location: {
            lng: image.geometry.coordinates[0],
            lat: image.geometry.coordinates[1],
          },
        };
      }
    } catch (error) {
      console.error('Error fetching Mapillary image:', error);
    }
  }

  return null;
}

export async function fetchNearbyImages(lat: number, lng: number, radius: number = 100): Promise<{ id: string; location: LatLng }[]> {
  if (!MAPILLARY_TOKEN) return [];

  // Approximate radius in degrees (very rough: 0.001 deg ~= 111m)
  const delta = (radius / 1000) * 0.01; 
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta];

  const url = `https://graph.mapillary.com/images?bbox=${bbox.join(',')}&is_pano=true&fields=id,geometry&limit=5&access_token=${MAPILLARY_TOKEN}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (data.data && data.data.length > 0) {
      return data.data.map((img: any) => ({
        id: img.id,
        location: {
          lng: img.geometry.coordinates[0],
          lat: img.geometry.coordinates[1]
        }
      }));
    }
  } catch (error) {
    console.error('Error fetching nearby Mapillary images:', error);
  }

  return [];
}
