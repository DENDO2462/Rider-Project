import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { riderService } from '@/services/api/features/rider';
import { walletService } from '@/services/api/features/wallet';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

export interface BankData {
  type: 'bank' | 'upi';
  accHolder: string;
  accNumber?: string;
  ifsc?: string;
  bankName?: string;
  upiId?: string;
  bankType?: string;      // Legacy support
  settlementType?: string; // Legacy support
  colorScheme?: string[];  // For the card gradient
}

export interface UserContextType {
  riderName: string;
  profileImage: string | null;
  isOnline: boolean;
  setProfileImage: (uri: string | null) => Promise<void>;
  updateRiderName: (name: string) => Promise<void>;
  setOnlineStatus: (status: boolean) => void;
  orderStats: { received: number; accepted: number; declined: number };
  trackOrderAction: (action: 'received' | 'accepted' | 'declined') => void;
  bankData: BankData | null;
  updateBankData: (data: BankData) => void;
  tourStep: number | null;
  setTourStep: (step: number | null) => void;
  secondsOnline: number;
  resetSecondsOnline: () => void;
  walletBalance: number;
  updateWalletBalance: (amount: number) => void;
  rating: number;
  totalDeliveries: number;
  joiningDate: string | null;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [riderName, setRiderName] = useState('');
  const [profileImage, setProfileImageState] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [orderStats, setOrderStats] = useState({ received: 0, accepted: 0, declined: 0 });
  const [bankData, setBankData] = useState<BankData | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [secondsOnline, setSecondsOnline] = useState<number>(0);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [rating, setRating] = useState<number>(0.0);
  const [totalDeliveries, setTotalDeliveries] = useState<number>(0);
  const [joiningDate, setJoiningDate] = useState<string | null>(null);

  // Load persisted data on mount and hydrate from API
  useEffect(() => {
    const loadUserData = async () => {
      // ── Step 1: load AsyncStorage fallbacks first (offline-first UX) ──
      try {
        const savedImage = await AsyncStorage.getItem('@profile_image');
        const savedName = await AsyncStorage.getItem('@rider_name');
        const kycPhoto = await AsyncStorage.getItem('@kyc_profile_photo');
        const savedStatus = await AsyncStorage.getItem('@is_online');
        const savedBank = await AsyncStorage.getItem('@bank_data');

        // Priority check for KYC data
        const kycRaw = await AsyncStorage.getItem('@personal_data');
        if (kycRaw) {
          const kycData = JSON.parse(kycRaw);
          if (kycData.fullName) setRiderName(kycData.fullName);
          else if (kycData.name) setRiderName(kycData.name);
        } else if (savedName) {
          setRiderName(savedName);
        }

        if (savedBank) setBankData(JSON.parse(savedBank));

        // Image priority: KYC Selfie -> Profile Upload -> Default
        if (kycPhoto) {
          setProfileImageState(kycPhoto);
        } else if (savedImage) {
          setProfileImageState(savedImage);
        }

        if (savedStatus) setIsOnline(savedStatus === 'true');

        const savedStats = await AsyncStorage.getItem('@order_stats');
        if (savedStats) setOrderStats(JSON.parse(savedStats));

        const savedSeconds = await AsyncStorage.getItem('@seconds_online');
        if (savedSeconds) setSecondsOnline(parseInt(savedSeconds));

        const savedBalance = await AsyncStorage.getItem('@wallet_balance');
        if (savedBalance) setWalletBalance(parseFloat(savedBalance) || 0);
      } catch (e) {
        console.error('Error loading user data:', e);
      }

      // ── Step 2: hydrate from API (silent — UI already rendered) ──
      try {
        const profile = await riderService.getProfile();
        if (profile.name) setRiderName(profile.name);
        if (profile.profileImage) setProfileImageState(profile.profileImage);
        if (typeof profile.isOnline === 'boolean') setIsOnline(profile.isOnline);
        // Map deliveries -> accepted (received/declined come from backend if/when provided)
        if (typeof profile.totalDeliveries === 'number') {
          setTotalDeliveries(profile.totalDeliveries);
          setOrderStats((prev) => ({
            ...prev,
            accepted: profile.totalDeliveries,
          }));
        }
        if (typeof profile.rating === 'number') setRating(profile.rating);
        if (profile.joiningDate) setJoiningDate(profile.joiningDate);
      } catch {
        /* silent — fallback values already set from AsyncStorage */
      }

      try {
        const balance = await walletService.getBalance();
        if (typeof balance.availableForWithdrawal === 'number') {
          setWalletBalance(balance.availableForWithdrawal);
          await AsyncStorage.setItem('@wallet_balance', String(balance.availableForWithdrawal));
        }
      } catch {
        /* silent */
      }
    };
    loadUserData();
  }, []);

  const setProfileImage = useCallback(async (uri: string | null) => {
    try {
      setProfileImageState(uri);
      if (uri) {
        await AsyncStorage.setItem('@profile_image', uri);
        await AsyncStorage.setItem('@kyc_profile_photo', uri); // Sync with KYC
      } else {
        await AsyncStorage.removeItem('@profile_image');
        await AsyncStorage.removeItem('@kyc_profile_photo');
      }
    } catch (e) {
      console.error('Error saving profile image:', e);
    }
  }, []);

  const updateRiderName = useCallback(async (name: string) => {
    try {
      setRiderName(name);
      await AsyncStorage.setItem('@rider_name', name);
    } catch (e) {
      console.error('Error saving rider name:', e);
    }
  }, []);

  const setOnlineStatus = useCallback(async (status: boolean) => {
    try {
      setIsOnline(status);
      await AsyncStorage.setItem('@is_online', status ? 'true' : 'false');
    } catch (e) {
      console.error('Error saving online status:', e);
    }
  }, []);

  const resetSecondsOnline = useCallback(async () => {
    setSecondsOnline(0);
    await AsyncStorage.setItem('@seconds_online', '0');
  }, []);

  useEffect(() => {
    if (isOnline) {
      activateKeepAwakeAsync().catch(() => {});
    } else {
      deactivateKeepAwake();
    }
    
    let interval: any;
    if (isOnline) {
      interval = setInterval(() => {
        setSecondsOnline(prev => {
          const next = prev + 1;
          // Persist every 10 seconds to avoid excessive storage calls
          if (next % 10 === 0) {
            AsyncStorage.setItem('@seconds_online', next.toString());
          }
          return next;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isOnline]);

  const trackOrderAction = useCallback(async (action: 'received' | 'accepted' | 'declined') => {
    try {
      setOrderStats((prev) => {
        const next = { ...prev, [action]: prev[action] + 1 };
        AsyncStorage.setItem('@order_stats', JSON.stringify(next));
        return next;
      });
    } catch (e) {
      console.error('Error tracking order action:', e);
    }
  }, []);

  const updateBankData = useCallback(async (data: BankData) => {
    try {
      setBankData(data);
      await AsyncStorage.setItem('@bank_data', JSON.stringify(data));
    } catch (e) {
      console.error('Error updating bank data:', e);
    }
  }, []);

  const updateWalletBalance = useCallback(async (amount: number) => {
    setWalletBalance(amount);
    await AsyncStorage.setItem('@wallet_balance', amount.toString());
  }, []);

  return (
    <UserContext.Provider
      value={{
        riderName,
        profileImage,
        isOnline,
        setProfileImage,
        updateRiderName,
        setOnlineStatus,
        orderStats,
        trackOrderAction,
        bankData,
        updateBankData,
        tourStep,
        setTourStep,
        secondsOnline,
        resetSecondsOnline,
        walletBalance,
        updateWalletBalance,
        rating,
        totalDeliveries,
        joiningDate,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};