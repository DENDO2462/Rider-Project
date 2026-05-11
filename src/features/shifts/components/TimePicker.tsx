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
import { COLORS, RADIUS, SHADOWS, SPACING, TYPOGRAPHY } from '@/shared/theme';
import { ms, vs } from '@/shared/utils/responsive';

interface TimePickerProps {
  /** Time string ("08:00 AM") */
  value: string;
  onChange: (time: string) => void;
  visible: boolean;
  onClose: () => void;
  title?: string;
}

const HOURS = Array.from({ length: 12 }, (_, i) => i === 0 ? 12 : i);
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const AMPM = ['AM', 'PM'];

const ITEM_HEIGHT = 44;

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  visible,
  onClose,
  title = 'SELECT TIME',
}) => {
  // Parse initial value
  const initial = useMemo(() => {
    const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(value);
    if (m) {
      return { 
        h: Number.parseInt(m[1]!, 10), 
        m: m[2]!, 
        ap: m[3]!.toUpperCase() 
      };
    }
    return { h: 8, m: '00', ap: 'AM' };
  }, [value]);

  const [pendingH, setPendingH] = useState(initial.h);
  const [pendingM, setPendingM] = useState(initial.m);
  const [pendingAP, setPendingAP] = useState(initial.ap);

  const hRef = useRef<FlatList<number> | null>(null);
  const mRef = useRef<FlatList<string> | null>(null);
  const apRef = useRef<FlatList<string> | null>(null);

  const onShow = () => {
    setPendingH(initial.h);
    setPendingM(initial.m);
    setPendingAP(initial.ap);

    // Snap after modal mounts
    setTimeout(() => {
      const hIdx = HOURS.indexOf(initial.h);
      const mIdx = MINUTES.indexOf(initial.m);
      const apIdx = AMPM.indexOf(initial.ap);

      hRef.current?.scrollToOffset({ offset: hIdx * ITEM_HEIGHT, animated: false });
      mRef.current?.scrollToOffset({ offset: mIdx * ITEM_HEIGHT, animated: false });
      apRef.current?.scrollToOffset({ offset: apIdx * ITEM_HEIGHT, animated: false });
    }, 50);
  };

  const confirm = () => {
    onChange(`${String(pendingH).padStart(2, '0')}:${pendingM} ${pendingAP}`);
    onClose();
  };

  const renderColumn = <T extends any>(
    data: T[],
    selected: T,
    onSelect: (item: T) => void,
    refObj: React.MutableRefObject<FlatList<T> | null>,
  ) => (
    <View style={styles.column}>
      <FlatList
        ref={refObj}
        data={data}
        keyExtractor={(item) => String(item)}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        getItemLayout={(_, i) => ({ length: ITEM_HEIGHT, offset: i * ITEM_HEIGHT, index: i })}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 2 }}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_HEIGHT);
          const next = data[Math.min(Math.max(idx, 0), data.length - 1)];
          if (next !== selected) onSelect(next!);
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
              {String(item)}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );

  return (
    <Modal 
      visible={visible} 
      transparent 
      animationType="fade" 
      onShow={onShow}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={COLORS.slate[400]} />
            </TouchableOpacity>
          </View>

          <View style={styles.columnsRow}>
            <View style={styles.selectionBar} pointerEvents="none" />
            {renderColumn(HOURS, pendingH, setPendingH, hRef)}
            {renderColumn(MINUTES, pendingM, setPendingM, mRef)}
            {renderColumn(AMPM, pendingAP, setPendingAP, apRef)}
          </View>

          <TouchableOpacity style={styles.confirmBtn} onPress={confirm}>
            <Text style={styles.confirmBtnText}>CONFIRM</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF',
    borderRadius: RADIUS.xl,
    padding: SPACING.l,
    ...SHADOWS.high,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.m,
  },
  sheetTitle: { 
    fontSize: 13, 
    fontWeight: '900', 
    letterSpacing: 1, 
    color: COLORS.slate[600],
    textTransform: 'uppercase'
  },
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
