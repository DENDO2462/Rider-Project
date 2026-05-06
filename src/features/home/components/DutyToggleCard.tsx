import React from 'react';
import { View, Text, Switch, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useThemeColor } from '@/shared/hooks/use-theme-color';

interface DutyToggleCardProps {
  isOnline: boolean;
  onToggle: (value: boolean) => void;
  onLayout?: (event: any) => void;
  /** When true, the rider cannot transition online — gated by KYC / wallet. */
  disabled?: boolean;
}

export const DutyToggleCard = React.forwardRef<View, DutyToggleCardProps>(({
  isOnline,
  onToggle,
  onLayout,
  disabled = false,
}, ref) => {
  const { t } = useTranslation();

  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'subtext');
  const activeColor = "#10B981";
  const inactiveColor = "#94A3B8";
  const lockedColor = "#CBD5E1";

  return (
    <View
      style={[styles.elegantCard, { backgroundColor: cardColor, shadowColor: subtextColor }, disabled && styles.disabledCard]}
      ref={ref}
      onLayout={onLayout}
    >
      <View style={styles.dutyRow}>
        <View style={styles.dutyInfo}>
          <View style={styles.statusLabelRow}>
            <View
              style={[
                styles.statusIndicator,
                { backgroundColor: disabled ? lockedColor : isOnline ? activeColor : inactiveColor },
              ]}
            />
            <Text style={[styles.dutyStatusText, { color: textColor }]}>
              {disabled
                ? t("home.duty_locked", "Duty Locked")
                : isOnline
                  ? t("home.active_on_duty", "Active Duty")
                  : t("home.currently_offline", "Off Duty")}
            </Text>
          </View>
          <Text style={[styles.dutySubText, { color: subtextColor }]}>
            {disabled
              ? t("home.duty_locked_sub", "Resolve the alert above to start receiving orders.")
              : isOnline
                ? t("home.active_sub", "System is actively matching you with orders.")
                : t("home.offline_sub", "Toggle to begin your shift and receive orders.")}
          </Text>
        </View>
        <Switch
          value={isOnline && !disabled}
          onValueChange={onToggle}
          disabled={disabled && !isOnline}
          trackColor={{ false: disabled ? lockedColor : inactiveColor, true: activeColor }}
          thumbColor="#FFF"
          style={styles.switchCtrl}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  elegantCard: {
    borderRadius: 20,
    padding: 22,
    marginBottom: 20,
    elevation: 6,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  disabledCard: {
    opacity: 0.8,
  },
  dutyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dutyInfo: {
    flex: 1,
    paddingRight: 15,
  },
  statusLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  dutyStatusText: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  dutySubText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  switchCtrl: {
    transform: [{ scaleX: 1.2 }, { scaleY: 1.2 }],
  },
});