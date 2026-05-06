import { create } from 'zustand';

export interface TourStep {
  id: string;
  title: string;
  desc: string;
  targetRef?: any;
  icon?: string;
  iconType?: 'Ionicons' | 'MaterialCommunityIcons' | 'Feather';
  padding?: number; // Optional custom padding for the spotlight
}

type TourStatus = 'idle' | 'welcome' | 'active' | 'finished';

interface TourState {
  status: TourStatus;
  steps: TourStep[];
  stepIdx: number;
  tourId: string | null;
  scrollRef: any | null;
  currentScrollY: number;
  
  // Actions
  showWelcome: (tourId: string, steps: TourStep[]) => void;
  measureAndStart: (steps: TourStep[]) => void;
  startTour: () => void;
  stopTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  setScrollRef: (ref: any) => void;
  setScrollY: (y: number) => void;
}

export const useTourStore = create<TourState>((set) => ({
  status: 'idle',
  steps: [],
  stepIdx: 0,
  tourId: null,
  scrollRef: null,
  currentScrollY: 0,

  showWelcome: (tourId, steps) => set({ 
    status: 'welcome', 
    tourId, 
    steps, 
    stepIdx: 0 
  }),
  measureAndStart: (steps) => set({
    status: 'welcome',
    tourId: 'dynamic',
    steps,
    stepIdx: 0
  }),

  startTour: () => set({ status: 'active', stepIdx: 0 }),

  stopTour: () => set({ 
    status: 'idle', 
    steps: [], 
    stepIdx: 0, 
    tourId: null,
    scrollRef: null
  }),

  nextStep: () => set((state) => {
    const isLast = state.stepIdx === state.steps.length - 1;
    return {
      stepIdx: isLast ? state.stepIdx : state.stepIdx + 1,
      status: isLast ? 'finished' : 'active'
    };
  }),

  prevStep: () => set((state) => ({
    stepIdx: Math.max(state.stepIdx - 1, 0)
  })),

  setScrollRef: (ref) => set({ scrollRef: ref }),
  setScrollY: (y) => set({ currentScrollY: y }),
}));
