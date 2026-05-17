import { create } from 'zustand';
import { GameState, LatLng } from '../types';
import { TOTAL_ROUNDS } from '../lib/constants';
import { haversineDistance, calculateScore } from '../lib/geo';

export const useGameStore = create<GameState>((set, get) => ({
  phase: 'IDLE',
  round: 0,
  totalRounds: TOTAL_ROUNDS,
  currentImageId: null,
  actualLocation: null,
  guessLocation: null,
  distanceKm: null,
  scores: [],

  startGame: () => {
    set({
      phase: 'LOADING',
      round: 1,
      scores: [],
      currentImageId: null,
      actualLocation: null,
      guessLocation: null,
      distanceKm: null,
    });
  },

  setImageLoaded: (imageId: string, location: LatLng) => {
    set({
      currentImageId: imageId,
      actualLocation: location,
      phase: 'EXPLORING',
    });
  },

  // Update position silently when walking (no phase change, no imageId change)
  updatePlayerPosition: (location: LatLng) => {
    set({ actualLocation: location });
  },

  openGuessMap: () => {
    set({ phase: 'GUESSING' });
  },

  cancelGuess: () => {
    set({ phase: 'EXPLORING' });
  },

  confirmGuess: (location: LatLng) => {
    const { actualLocation } = get();
    if (!actualLocation) return;

    const distance = haversineDistance(actualLocation, location);
    const score = calculateScore(distance);

    set((state) => ({
      guessLocation: location,
      distanceKm: distance,
      scores: [...state.scores, score],
      phase: 'RESULT',
    }));
  },

  nextRound: () => {
    const { round, totalRounds } = get();
    if (round < totalRounds) {
      set((state) => ({
        round: state.round + 1,
        phase: 'LOADING',
        currentImageId: null,
        actualLocation: null,
        guessLocation: null,
        distanceKm: null,
      }));
    } else {
      get().endGame();
    }
  },

  endGame: () => {
    set({ phase: 'IDLE' });
  },
}));
