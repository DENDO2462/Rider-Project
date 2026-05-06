import { useCallback } from 'react';
import { useTourStore } from '@/shared/store/tourStore';
import { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

interface UseSpotlightTourOptions {
  refs?: Record<string, React.RefObject<any>>;
  scrollRef?: React.RefObject<any>;
  keys?: string[];
}

export function useSpotlightTour(options: UseSpotlightTourOptions = {}) {
  const { setScrollY } = useTourStore();

  const onLayoutTarget = useCallback((key: string) => (event: any) => {
    // This can be used to trigger a re-measurement if the layout changes
    // But our AppTour component currently handles measurement on step change.
  }, []);

  const onScrollBeginDrag = useCallback(() => {
    // Optional: pause tour or hide spotlight during scroll
  }, []);

  const onMomentumScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setScrollY(e.nativeEvent.contentOffset.y);
  }, [setScrollY]);

  return {
    onLayoutTarget,
    onScrollBeginDrag,
    onMomentumScrollEnd,
  };
}
