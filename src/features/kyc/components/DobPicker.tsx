import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS, RADIUS, SHADOWS, SPACING } from '@/shared/theme';
import { ms, vs } from '@/shared/utils/responsive';
import { MIN_RIDER_AGE, MAX_RIDER_AGE } from './usePersonalForm';

interface DobPickerProps {
  /** ISO date string ("YYYY-MM-DD") or empty string. */
  value: string;
  onChange: (iso: string) => void;
  label?: string;
  error?: string;
  placeholder?: string;
}

const MONTH_NAMES = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const ITEM_HEIGHT = 44;

function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}

function formatDisplay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${pad2(d)} ${MONTH_NAMES[m - 1]} ${y}`;
}

function daysInMonth(year: number, month1to12: number): number {
  return new Date(year, month1to12, 0).getDate();
}

/**
 * Cross-platform Date-of-Birth picker.
 *
 * - On web, this renders a native HTML `<input type="date">` with a `max`
 *   attribute that enforces the 18+ rule directly in the browser UI.
 * - On native (iOS / Android) it renders a tappable field that opens a
 *   modal containing three scrollable columns (Day / Month / Year).
 *   The year list is capped at `today - MIN_RIDER_AGE` so the user cannot
 *   pick a date that would make them under 18.
 */
export const DobPicker: React.FC<DobPickerProps> = ({
  value,
  onChange,
  label = 'DATE OF BIRTH',
  error,
  placeholder = 'Select date of birth',
}) => {
  // ---- date bounds ----
  const today = useMemo(() => new Date(), []);
  const maxDate = useMemo(() => {
    const d = new Date(today);
    d.setFullYear(d.getFullYear() - MIN_RIDER_AGE);
    return d;
  }, [today]);
  const minDate = useMemo(() => {
    const d = new Date(today);
    d.setFullYear(d.getFullYear() - MAX_RIDER_AGE);
    return d;
  }, [today]);

  const maxIso = `${maxDate.getFullYear()}-${pad2(maxDate.getMonth() + 1)}-${pad2(maxDate.getDate())}`;
  const minIso = `${minDate.getFullYear()}-${pad2(minDate.getMonth() + 1)}-${pad2(minDate.getDate())}`;

  // ---- web branch ----
  if (Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <View style={[styles.inputWrapper, error ? styles.inputWrapperError : null]}>
          <Ionicons
            name="calendar-outline"
            size={18}
            color={error ? '#EF4444' : COLORS.slate[400]}
            style={{ marginRight: 8 }}
          />
          {React.createElement('input', {
            type: 'date',
            value: /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '',
            min: minIso,
            max: maxIso,
            onChange: (e: { target: { value: string } }) => onChange(e.target.value),
            style: {
              flex: 1,
              border: 'none',
              outline: 'none',
              fontSize: 15,
              fontWeight: 600,
              color: '#1E293B',
              backgroundColor: 'transparent',
            },
          })}
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }

  // ---- native branch ----
  const [open, setOpen] = useState(false);

  // Initial selection: existing value, otherwise the latest legal DOB.
  const initial = useMemo(() => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-').map(Number);
      return { y, m, d };
    }
    return { y: maxDate.getFullYear(), m: maxDate.getMonth() + 1, d: maxDate.getDate() };
  }, [value, maxDate]);

  const [pendingY, setPendingY] = useState(initial.y);
  const [pendingM, setPendingM] = useState(initial.m);
  const [pendingD, setPendingD] = useState(initial.d);

  const years = useMemo(() => {
    const out: number[] = [];
    for (let y = maxDate.getFullYear(); y >= minDate.getFullYear(); y--) out.push(y);
    return out;
  }, [maxDate, minDate]);

  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);

  const days = useMemo(() => {
    const max = daysInMonth(pendingY, pendingM);
    return Array.from({ length: max }, (_, i) => i + 1);
  }, [pendingY, pendingM]);

  const dayRef = useRef<FlatList<number> | null>(null);
  const monthRef = useRef<FlatList<number> | null>(null);
  const yearRef = useRef<FlatList<number> | null>(null);

  const display = formatDisplay(value);

  const openModal = () => {
    setPendingY(initial.y);
    setPendingM(initial.m);
    setPendingD(initial.d);
    setOpen(true);
    // Snap each column to the current selection after the modal mounts.
    setTimeout(() => {
      const yIdx = Math.max(0, years.indexOf(initial.y));
      const mIdx = Math.max(0, initial.m - 1);
      const dIdx = Math.max(0, initial.d - 1);
      yearRef.current?.scrollToOffset({ offset: yIdx * ITEM_HEIGHT, animated: false });
      monthRef.current?.scrollToOffset({ offset: mIdx * ITEM_HEIGHT, animated: false });
      dayRef.current?.scrollToOffset({ offset: dIdx * ITEM_HEIGHT, animated: false });
    }, 50);
  };

  const confirm = () => {
    // Clamp day if month/year change made it invalid.
    const safeDay = Math.min(pendingD, daysInMonth(pendingY, pendingM));
    let iso = `${pendingY}-${pad2(pendingM)}-${pad2(safeDay)}`;
    // Defensive clamp against the 18+ ceiling.
    if (iso > maxIso) iso = maxIso;
    if (iso < minIso) iso = minIso;
    onChange(iso);
    setOpen(false);
  };

  const renderColumn = (
    data: number[],
    selected: number,
    onSelect: (n: number) => void,
    refObj: React.MutableRefObject<FlatList<number> | null>,
    formatter: (n: number) => string = (n) => String(n),
  ) => (
    <View style={styles.column}>
      <FlatList
        ref={refObj}
        data={data}
        keyExtractor={(n) => String(n)}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        getItemLayout={(_, i) => ({ length: ITEM_HEIGHT, offset: i * ITEM_HEIGHT, index: i })}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 2 }}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT);
          const next = data[Math.min(Math.max(idx, 0), data.length - 1)];
          if (next !== selected) onSelect(next);
        }}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.cell}
            onPress={() => {
              onSelect(item);
              const idx = data.indexOf(item);
              refObj.current?.scrollToOffset({ offset: idx * ITEM_HEIGHT, animated: true });
            }}
          >
            <Text style={[styles.cellText, item === selected && styles.cellTextActive]}>
              {formatter(item)}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={openModal}
        style={[styles.inputWrapper, error ? styles.inputWrapperError : null]}
      >
        <Ionicons
          name="calendar-outline"
          size={18}
          color={error ? '#EF4444' : COLORS.slate[400]}
          style={{ marginRight: 8 }}
        />
        <Text style={[styles.valueText, !display && styles.placeholderText]}>
          {display || placeholder}
        </Text>
      </TouchableOpacity>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <Animated.View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>SELECT DATE OF BIRTH</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.slate[400]} />
              </TouchableOpacity>
            </View>

            <Text style={styles.sheetSub}>You must be at least {MIN_RIDER_AGE} years old.</Text>

            <View style={styles.columnsRow}>
              {/* selection bar overlay */}
              <View style={styles.selectionBar} pointerEvents="none" />
              {renderColumn(days, pendingD, setPendingD, dayRef, pad2)}
              {renderColumn(months, pendingM, setPendingM, monthRef, (n) => MONTH_NAMES[n - 1])}
              {renderColumn(years, pendingY, setPendingY, yearRef)}
            </View>

            <TouchableOpacity style={styles.confirmBtn} onPress={confirm}>
              <Text style={styles.confirmBtnText}>CONFIRM</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
};

export default DobPicker;

const styles = StyleSheet.create({
  container: { width: '100%', marginBottom: vs(SPACING.m) },
  label: {
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 8,
    marginLeft: 4,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: COLORS.slate[500],
  },
  inputWrapper: {
    height: vs(56),
    borderRadius: RADIUS.lg,
    paddingHorizontal: ms(SPACING.m),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    ...SHADOWS.soft,
  },
  inputWrapperError: { borderColor: '#EF4444' },
  valueText: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
  placeholderText: { color: '#94A3B8', fontWeight: '500' },
  errorText: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 6,
    marginLeft: 4,
    fontWeight: '600',
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFF',
    borderRadius: RADIUS.xl,
    padding: SPACING.l,
    ...SHADOWS.high,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sheetTitle: { fontSize: 13, fontWeight: '900', letterSpacing: 1, color: COLORS.slate[600] },
  sheetSub: { fontSize: 11, color: COLORS.slate[400], marginBottom: SPACING.m },

  columnsRow: {
    flexDirection: 'row',
    height: ITEM_HEIGHT * 5,
    backgroundColor: COLORS.slate[50],
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  selectionBar: {
    position: 'absolute',
    top: ITEM_HEIGHT * 2,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    backgroundColor: 'rgba(24, 0, 173, 0.08)',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(24, 0, 173, 0.18)',
  },
  column: { flex: 1 },
  cell: { height: ITEM_HEIGHT, justifyContent: 'center', alignItems: 'center' },
  cellText: { fontSize: 16, fontWeight: '600', color: COLORS.slate[400] },
  cellTextActive: { fontSize: 18, fontWeight: '900', color: COLORS.primary },

  confirmBtn: {
    marginTop: SPACING.l,
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...SHADOWS.medium,
  },
  confirmBtnText: { color: '#FFF', fontWeight: '900', fontSize: 14, letterSpacing: 1 },
});
