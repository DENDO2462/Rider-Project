import React from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  Modal, 
  Dimensions,
  Image,
  findNodeHandle
} from 'react-native';
import { useTourStore } from '@/shared/store/tourStore';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import Animated, { 
  FadeIn, 
  FadeOut, 
  ZoomIn, 
  useSharedValue, 
  withTiming 
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Mask as SvgMask, Rect, Circle } from 'react-native-svg';
import { useFocusEffect } from 'expo-router';
import { useThemeColor } from '@/shared/hooks/use-theme-color';

const { width, height } = Dimensions.get('window');
const PRIMARY_BLUE = '#1800ad';
const PRIMARY_GRADIENT = ['#1800ad', '#2563EB'] as const;

const AnimatedRect = Animated.createAnimatedComponent(Rect);

const SpotlightMask = ({ x, y, w, h, visible }: any) => {
  const animatedX = useSharedValue(x);
  const animatedY = useSharedValue(y);
  const animatedW = useSharedValue(w);
  const animatedH = useSharedValue(h);

  React.useEffect(() => {
    animatedX.value = withTiming(x);
    animatedY.value = withTiming(y);
    animatedW.value = withTiming(w);
    animatedH.value = withTiming(h);
  }, [x, y, w, h]);

  if (!visible) return null;

  return (
    <Animated.View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg 
        height={height + 2} 
        width={width + 2} 
        viewBox={`0 0 ${width} ${height}`} 
        style={{ position: 'absolute', left: -1, top: -1 }}
      >
        <Defs>
          <SvgMask id="mask" x="0" y="0" height="100%" width="100%">
            <Rect height="100%" width="100%" fill="white" />
            <AnimatedRect 
              x={animatedX} 
              y={animatedY} 
              width={animatedW} 
              height={animatedH} 
              rx="12"
              fill="black" 
            />
          </SvgMask>
        </Defs>
        <Rect height="100%" width="100%" fill="rgba(0,0,0,0.7)" mask="url(#mask)" />
      </Svg>
    </Animated.View>
  );
};

export default function AppTour() {
  const { 
    status, 
    steps, 
    stepIdx, 
    startTour, 
    stopTour,
    nextStep,
    prevStep
  } = useTourStore();

  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const borderColor = useThemeColor({}, 'border');

  if (status === 'idle') return null;

  const renderIcon = (step: any) => {
    const IconComponent = step.iconType === 'MaterialCommunityIcons' 
      ? MaterialCommunityIcons 
      : step.iconType === 'Feather' 
        ? Feather 
        : Ionicons;
    
    return <IconComponent name={step.icon || 'star'} size={50} color={PRIMARY_BLUE} />;
  };

  return (
    <Modal transparent visible={status === 'welcome' || status === 'active'} animationType="fade">
      <View style={styles.overlay}>
        {/* BACKGROUND DIMMER - Works for both Welcome and Active steps */}
        <Animated.View 
          entering={FadeIn} 
          exiting={FadeOut} 
          style={StyleSheet.absoluteFillObject}
        >
          <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFillObject} />
          <View style={[StyleSheet.absoluteFillObject, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
        </Animated.View>

        {/* WELCOME CARD */}
        {status === 'welcome' && (
          <Animated.View 
            entering={ZoomIn.duration(400)} 
            exiting={FadeOut}
            style={[styles.welcomeCard, { backgroundColor: cardColor }]}
          >
            <TouchableOpacity style={styles.closeBtn} onPress={stopTour}>
              <Ionicons name="close-circle" size={28} color="#CBD5E1" />
            </TouchableOpacity>

            <View style={styles.illustrationContainer}>
              <View style={styles.illustrationCircle}>
                <LinearGradient
                  colors={PRIMARY_GRADIENT}
                  style={StyleSheet.absoluteFillObject}
                />
                <MaterialCommunityIcons name="gesture-tap-button" size={60} color="#FFF" />
              </View>
            </View>

            <Text style={[styles.welcomeTitle, { color: textColor }]}>Explore what's new!</Text>
            <Text style={[styles.welcomeDesc, { color: subtextColor }]}>
              Take a quick 1-minute tour to see how we've improved your experience.
            </Text>

            <View style={styles.welcomeFooter}>
              <TouchableOpacity onPress={stopTour}>
                <Text style={styles.laterText}>Maybe later</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={startTour}>
                <LinearGradient 
                  colors={PRIMARY_GRADIENT}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={styles.startBtn}
                >
                  <Text style={styles.startBtnText}>Start Tour</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* ACTIVE TOUR STEP - Simplified Center Card */}
        {status === 'active' && steps[stepIdx] && (
          <Animated.View 
            entering={ZoomIn.duration(300)} 
            style={styles.stepCardContainer}
          >
            <View style={[styles.stepCard, { backgroundColor: cardColor, borderColor: borderColor }]}>
              <TouchableOpacity style={styles.miniCloseBtn} onPress={stopTour}>
                <Ionicons name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
              
              <View style={styles.stepMainContent}>
                <View style={styles.largeIconCircle}>
                   {renderIcon(steps[stepIdx])}
                </View>
                <Text style={[styles.stepTitle, { color: textColor }]}>{steps[stepIdx].title}</Text>
                <Text style={[styles.stepDesc, { color: subtextColor }]}>{steps[stepIdx].desc}</Text>
              </View>

              <View style={styles.stepFooter}>
                <View style={styles.dotsRow}>
                  {steps.map((_, i) => (
                    <View 
                      key={i} 
                      style={[
                        styles.dot, 
                        { backgroundColor: i === stepIdx ? PRIMARY_BLUE : '#E2E8F0', width: i === stepIdx ? 20 : 6 }
                      ]} 
                    />
                  ))}
                </View>

                <View style={styles.stepActions}>
                  {stepIdx > 0 && (
                    <TouchableOpacity onPress={prevStep} style={styles.prevBtn}>
                      <Text style={styles.prevText}>Back</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={nextStep}>
                    <LinearGradient
                      colors={PRIMARY_GRADIENT}
                      start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                      style={styles.nextBtn}
                    >
                      <Text style={styles.nextBtnText}>
                        {stepIdx === steps.length - 1 ? 'Finish' : 'Next'}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color="#FFF" />
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  welcomeCard: { 
    backgroundColor: '#FFF', 
    width: width * 0.85, 
    borderRadius: 24, 
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },
  closeBtn: {
    position: 'absolute',
    top: 15,
    right: 15,
    zIndex: 1,
  },
  illustrationContainer: {
    alignItems: 'center',
    marginBottom: 20,
    marginTop: 10,
  },
  illustrationCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  welcomeTitle: { 
    fontSize: 22, 
    fontWeight: '900', 
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 12
  },
  welcomeDesc: { 
    fontSize: 14, 
    color: '#64748B', 
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 30
  },
  welcomeFooter: { 
    flexDirection: 'row', 
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  laterText: {
    fontSize: 14,
    fontWeight: '700',
    color: PRIMARY_BLUE,
    textDecorationLine: 'underline'
  },
  startBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  startBtnText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14
  },

  stepCardContainer: {
    width: width * 0.85,
    zIndex: 100,
  },
  stepCard: {
    backgroundColor: '#FFF',
    borderRadius: 30,
    padding: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  miniCloseBtn: {
    position: 'absolute',
    top: 15,
    right: 15,
    zIndex: 1,
  },
  stepMainContent: {
    alignItems: 'center',
    marginBottom: 25,
    marginTop: 10,
  },
  largeIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 25,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  stepDesc: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  stepFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 15,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  stepActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  prevBtn: {
    paddingVertical: 8,
  },
  prevText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 4,
  },
  nextBtnText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14,
  },
});