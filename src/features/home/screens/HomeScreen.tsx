import { useSettings } from "@/core/providers/SettingsContext";
import { useEarnings } from "@/features/earnings/hooks/useEarnings";
import { BottomDecor } from "@/shared/components/layout/BottomDecor";
import { useThemeColor } from "@/shared/hooks/use-theme-color";
import { useSpotlightTour } from "@/shared/hooks/useSpotlightTour";
import { useTourStore } from "@/shared/store/tourStore";
import { SHADOWS } from "@/shared/theme";
import { vs } from "@/shared/utils/responsive";
import { Feather } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Home Feature Components & Hooks
import { SettleBalanceModal } from "@/features/wallet/components/SettleBalanceModal";
import socketClient from "@/services/socket/socketClient";
import { GateBanner } from "@/shared/components/feedback/GateBanner";
import { DutyToggleCard } from "../components/DutyToggleCard";
import { GoalTracker } from "../components/GoalTracker";
import { HomeHeader } from "../components/HomeHeader";
import { PerformanceStats } from "../components/PerformanceStats";
import { WeeklyInsights } from "../components/WeeklyInsights";
import { useDutyGate } from "../hooks/useDutyGate";
import { useHomeData } from "../hooks/useHomeData";

const { width } = Dimensions.get("window");
const PRIMARY_BLUE = "#1800ad";

export default function Home() {
  const router = useRouter();
  const params = useLocalSearchParams<{ showTour?: string }>();
  const tabBarHeight = useBottomTabBarHeight();
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);

  // Precision Refs
  const refs = {
    header: useRef<View>(null),
    status: useRef<View>(null),
    metrics: useRef<View>(null),
    heatmap: useRef<View>(null),
    goal: useRef<View>(null),
    insights: useRef<View>(null),
  };

  const keys = ["header", "status", "metrics", "heatmap", "goal", "insights"];

  // Custom Hooks
  const { isOnline, riderName, profileImage, getGreeting, toggleDuty } =
    useHomeData();

  // Duty-gate (KYC verified + wallet >= 0). When blocked, the toggle is
  // disabled and a banner appears at the top of the screen explaining why.
  const gate = useDutyGate();
  const [settleVisible, setSettleVisible] = React.useState(false);

  const onGateAction = () => {
    if (gate.reason === "wallet_negative") {
      setSettleVisible(true);
      return;
    }
    if (
      gate.reason === "kyc_under_review" ||
      gate.reason === "kyc_rejected" ||
      gate.reason === "kyc_not_started"
    ) {
      router.push("/kyc");
    }
  };

  const guardedToggle = React.useCallback(
    async (next: boolean) => {
      if (next && !gate.canGoOnline) {
        onGateAction();
        return;
      }
      await toggleDuty(next);
    },
    [gate.canGoOnline, gate.reason, toggleDuty],
  );

  const { showWelcome, setScrollRef, setScrollY } = useTourStore();
  const { onLayoutTarget, onScrollBeginDrag, onMomentumScrollEnd } =
    useSpotlightTour();
  const [tourVisible, setTourVisible] = React.useState(
    params.showTour === "true",
  );

  React.useEffect(() => {
    setScrollRef(scrollRef);
    return () => setScrollRef(null);
  }, [scrollRef]);

  React.useEffect(() => {
    if (!tourVisible) return;
    setTourVisible(false);
    showWelcome("home", [
      {
        id: "header",
        title: "Quick Actions",
        desc: "Access your profile, notifications, and app instructions quickly from here.",
        icon: "flash",
        iconType: "Ionicons",
        targetRef: refs.header,
        padding: 2,
      },
      {
        id: "status",
        title: "Status Toggle",
        desc: "Switch this on to go online and start receiving high-priority order pings.",
        icon: "power",
        iconType: "Ionicons",
        targetRef: refs.status,
        padding: 2,
      },
      {
        id: "metrics",
        title: "Performance Metrics",
        desc: "Track your real-time earnings and mission counts for the current day.",
        icon: "bar-chart",
        iconType: "Ionicons",
        targetRef: refs.metrics,
      },
      {
        id: "heatmap",
        title: "Operational Heatmap",
        desc: "View live demand hotspots in your city to find areas with higher payouts.",
        icon: "map",
        iconType: "Feather",
        targetRef: refs.heatmap,
      },
      {
        id: "goal",
        title: "Daily Goal",
        desc: "Stay motivated by tracking your daily goal and unlocking bonus rewards.",
        icon: "trending-up",
        iconType: "Ionicons",
        targetRef: refs.goal,
      },
      {
        id: "insights",
        title: "Weekly Insights",
        desc: "Analyze your performance trends over the last 7 days to optimize your shifts.",
        icon: "analytics",
        iconType: "Ionicons",
        targetRef: refs.insights,
      },
    ]);
  }, [tourVisible]);
  

  const { t } = useTranslation();
  const { darkMode } = useSettings();
  const isDark = darkMode;
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "subtext");
  const bgColor = useThemeColor({}, "background");
  const cardColor = useThemeColor({}, "card");

  const { refresh: refreshEarnings } = useEarnings("today");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([gate.refresh(), refreshEarnings()]);
    } catch (e) {
      if (__DEV__) console.warn("Refresh failed:", e);
    } finally {
      setRefreshing(false);
    }
  }, [gate, refreshEarnings]);

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <BottomDecor style={{ bottom: -20, right: -40 }} />
      <StatusBar style="light" />

      <ScrollView
        ref={scrollRef}
        collapsable={false}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#FFF"
            colors={[PRIMARY_BLUE]}
          />
        }
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          scrollY.current = y;
          setScrollY(y);
        }}
        onScrollBeginDrag={onScrollBeginDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: tabBarHeight + 30 },
        ]}
      >
        {/* ELEGANT HERO HEADER - NOW INSIDE SCROLLVIEW */}
        <View style={styles.heroBg}>
          <LinearGradient
            colors={["#1800ad", "#2563EB"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.blob1} />
          <View style={styles.blob2} />
          <View style={styles.elegantPattern}>
            <Image
              source={require("@/assets/images/rider_illustration.png")}
              style={styles.patternImg}
              resizeMode="cover"
            />
          </View>
        </View>

        <SafeAreaView edges={["top"]} style={styles.safeHeader}>
          <View ref={refs.header} collapsable={false}>
            <HomeHeader
              greeting={getGreeting()}
              riderName={riderName}
              profileImage={profileImage}
              isOnline={isOnline}
              onLayout={onLayoutTarget("header")}
            />
          </View>

          <View style={styles.mainOverlap}>
            {gate.reason ? (
              <GateBanner
                reason={gate.reason}
                amountDue={gate.amountDue}
                onAction={onGateAction}
              />
            ) : null}

            <View
              ref={refs.status}
              onLayout={onLayoutTarget("status")}
              collapsable={false}
            >
              <DutyToggleCard
                isOnline={isOnline}
                onToggle={guardedToggle}
                disabled={!gate.canGoOnline}
              />
            </View>

            <View
              ref={refs.metrics}
              onLayout={onLayoutTarget("metrics")}
              collapsable={false}
            >
              <PerformanceStats />
            </View>

            {/* HEATMAP ACCESS */}
            <View
              ref={refs.heatmap}
              onLayout={onLayoutTarget("heatmap")}
              collapsable={false}
            >
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push("/heatmap")}
              >
                <LinearGradient
                  colors={
                    isDark ? ["#1E293B", "#334155"] : ["#EEF2FF", "#E0E7FF"]
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.heatmapBanner}
                >
                  <View
                    style={[
                      styles.hmIconWrap,
                      {
                        backgroundColor: isDark
                          ? "rgba(255,255,255,0.1)"
                          : "#FFF",
                      },
                    ]}
                  >
                    <Feather
                      name="map"
                      size={20}
                      color={isDark ? "#FFF" : PRIMARY_BLUE}
                    />
                  </View>
                  <View style={styles.hmTextWrap}>
                    <Text style={[styles.hmTitle, { color: textColor }]}>
                      {t("home.demand_heatmap")}
                    </Text>
                    <Text style={[styles.hmSub, { color: subtextColor }]}>
                      {t(
                        "home.heatmap_desc",
                        "Identify high-demand zones instantly",
                      )}
                    </Text>
                  </View>
                  <Feather
                    name="chevron-right"
                    size={20}
                    color={isDark ? "#FFF" : PRIMARY_BLUE}
                  />
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <View
              ref={refs.goal}
              onLayout={onLayoutTarget("goal")}
              collapsable={false}
            >
              <GoalTracker />
            </View>

            <View
              ref={refs.insights}
              onLayout={onLayoutTarget("insights")}
              collapsable={false}
            >
              <WeeklyInsights />
            </View>

          </View>
        </SafeAreaView>
      </ScrollView>

      <SettleBalanceModal
        visible={settleVisible}
        onClose={() => setSettleVisible(false)}
        amount={gate.amountDue}
        purpose="cod_settlement"
        onPaid={() => {
          void gate.refresh();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F7FA" },
  heroBg: {
    height: vs(260),
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    overflow: "hidden",
  },
  blob1: {
    position: "absolute",
    top: -40,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  blob2: {
    position: "absolute",
    bottom: -20,
    left: -20,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  elegantPattern: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    opacity: 0.15,
  },
  patternImg: {
    width: "100%",
    height: "100%",
  },
  safeHeader: {
    paddingHorizontal: 20,
  },
  mainOverlap: {
    marginTop: 0,
    gap: 16,
  },
  scrollContent: {
    paddingTop: 0,
  },
  heatmapBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 20,
    gap: 12,
    marginTop: -8,
    backgroundColor: "#FFF",
    ...SHADOWS.soft,
  },
  hmIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  hmTextWrap: {
    flex: 1,
  },
  hmTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  hmSub: {
    fontSize: 12,
    fontWeight: "500",
    marginTop: 2,
  },
  devSection: {
    marginTop: 10,
    marginBottom: 20,
    paddingHorizontal: 5,
  },
  devLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: "#94A3B8",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  simulateBtn: {
    borderRadius: 16,
    overflow: "hidden",
    ...SHADOWS.medium,
  },
  simulateGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    gap: 10,
  },
  simulateText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "800",
  },
});
