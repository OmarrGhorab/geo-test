import { LatLng } from '../types';

/**
 * Calculates the distance between two points in kilometers using the Haversine formula.
 */
export function haversineDistance(a: LatLng, b: LatLng): number {
  const R = 6371; // Earth's radius in km
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLon = (b.lng - a.lng) * Math.PI / 180;
  const lat1 = a.lat * Math.PI / 180;
  const lat2 = b.lat * Math.PI / 180;

  const x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  return R * c;
}

/**
 * Calculates a score based on distance.
 * 0 km = 5000 points
 * > 2000 km = ~0 points
 */
export function calculateScore(distanceKm: number): number {
  const MAX_SCORE = 5000;
  const score = Math.round(MAX_SCORE * Math.exp(-distanceKm / 1000));
  return Math.max(0, score);
}

/**
 * Generates a random point within a bounding box.
 */
export function getRandomPointInBbox(bbox: [number, number, number, number]): LatLng {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  return {
    lat: minLat + Math.random() * (maxLat - minLat),
    lng: minLng + Math.random() * (maxLng - minLng),
  };
}
