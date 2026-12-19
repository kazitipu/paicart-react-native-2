import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, FlatList, Modal, Keyboard, Pressable, Dimensions, StyleSheet } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { ChevronDown, X, Search, Check } from 'lucide-react-native';
import { C, SHADOW, ORANGE, Press, Spinner } from '@/components/product/ui';
import { TS, BODY } from '@/components/cart/CartBits';
import { useKeyboardHeight } from '@/lib/keyboard';

/* ═══════════════════════════════════════════════════════════════════════
   Type-to-search select, used for every Pathao City / Zone / Area field
   (profile address book and the booking forms' delivery address).

   The field looks like the form's other selects (`fieldStyle`,
   `pressedBg`, `openStyle`, chevron size / offset come from the caller).
   Tapping it opens a bottom sheet in a Modal (so it can live anywhere in a
   scroll view) with a search box (focused once the sheet is shown) over a
   FlatList:
   - case-insensitive; names STARTING with the text first, then names
     CONTAINING it, each group in the list's own order,
   - the current value is ticked,
   - "No match" when nothing fits, a spinner while `loading`,
   - `disabled` (e.g. until the parent level is chosen) never opens.

   Picking a row does not rely on Pressable's onPress alone. On some Samsung
   phones a row got its pressed highlight but onPress never fired (the press
   was cancelled while the finger was still), so the Zone could not be
   chosen. Each row also reads the raw touch: a touch that ends near where
   it started, with the list not scrolled in between, is a tap and picks the
   row. onPress stays for TalkBack and for phones where it works; the first
   of the two to arrive wins.

   options: [{ value, label }] — values compared as strings.
   onSelect(value) receives the option's value.
   ═══════════════════════════════════════════════════════════════════════ */

const PLACEHOLDER = C.gray300;
/* How far (dp) a finger may drift during a tap, and how far the list may
   scroll, before the touch counts as a scroll instead. */
const TAP_SLOP = 10;
const SCROLL_SLOP = 2;

export const rankOptions = (options, query) => {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return options;
  const starts = [];
  const contains = [];
  options.forEach((o) => {
    const l = String(o.label || '').toLowerCase();
    if (l.startsWith(q)) starts.push(o);
    else if (l.includes(q)) contains.push(o);
  });
  return [...starts, ...contains];
};

function PickerSheetModal({ visible, title, options, value, loading, onSelect, onClose, accent, searchPlaceholder }) {
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  /* The Modal's window is full-screen and the app's root keyboard box does
     not reach it, so the sheet lifts itself onto the keyboard. */
  const kbH = useKeyboardHeight();
  const inputRef = useRef(null);
  const focusTimer = useRef(null);
  const picked = useRef(false);
  const scrollY = useRef(0);
  const touch = useRef(null);
  useEffect(() => {
    if (visible) {
      setQ('');
      picked.current = false;
      scrollY.current = 0;
      touch.current = null;
    }
    return () => clearTimeout(focusTimer.current);
  }, [visible]);

  /* Once per opening: a tap can reach both onTouchEnd and onPress. */
  const choose = (v) => {
    if (picked.current) return;
    picked.current = true;
    onSelect(v);
  };

  /* Focus the search box after the sheet's window is up. autoFocus fires
     before the Modal's window has focus, and on some Samsung phones that
     left a blinking cursor with no keyboard. */
  const focusSearch = () => {
    clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => inputRef.current?.focus(), 120);
  };

  const list = useMemo(() => rankOptions(options || [], q), [options, q]);
  const winH = Dimensions.get('window').height;
  const maxH = Math.max(240, (winH - kbH) * 0.8);
  const cur = value == null ? '' : String(value);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onShow={focusSearch} onRequestClose={onClose}>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View entering={FadeIn.duration(180)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(260)}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: kbH,
            maxHeight: maxH,
            backgroundColor: '#ffffff',
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            boxShadow: SHADOW['2xl'],
            paddingBottom: kbH ? 0 : 16,
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: 8 }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.gray200 }} />
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
              paddingTop: 8,
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderBottomColor: C.gray100,
            }}
          >
            <Text style={[TS.sm, { fontWeight: '700', color: C.gray800 }]}>{title}</Text>
            <Press
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={({ pressed }) => ({ padding: 4, borderRadius: 8, backgroundColor: pressed ? C.gray100 : 'transparent' })}
            >
              <X size={16} color={C.gray500} />
            </Press>
          </View>

          <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 }}>
            <View
              style={{
                height: 42,
                borderWidth: 1,
                borderRadius: 12,
                justifyContent: 'center',
                borderColor: focused ? accent : C.gray200,
                backgroundColor: C.gray50,
              }}
            >
              <View pointerEvents="none" style={{ position: 'absolute', left: 14 }}>
                <Search size={14} color={C.gray400} />
              </View>
              <TextInput
                ref={inputRef}
                value={q}
                onChangeText={setQ}
                placeholder={searchPlaceholder || `Search ${String(title || '').toLowerCase()}`}
                placeholderTextColor={PLACEHOLDER}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                style={{
                  height: 40,
                  paddingVertical: 0,
                  paddingLeft: 36,
                  paddingRight: q ? 36 : 14,
                  fontSize: 14,
                  color: BODY,
                  includeFontPadding: false,
                }}
              />
              {!!q && (
                <Press
                  onPress={() => setQ('')}
                  hitSlop={8}
                  accessibilityLabel="Clear search"
                  style={{ position: 'absolute', right: 12 }}
                >
                  <X size={14} color={C.gray400} />
                </Press>
              )}
            </View>
          </View>

          {loading ? (
            <View style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
              <Spinner size={18} color={accent} />
              <Text style={[TS.xs, { color: C.gray400 }]}>Loading…</Text>
            </View>
          ) : (
            <FlatList
              data={list}
              keyExtractor={(o, i) => `${o.value}-${i}`}
              keyboardShouldPersistTaps="always"
              onScroll={(e) => {
                scrollY.current = e.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={16}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ paddingVertical: 4 }}
              initialNumToRender={20}
              ListEmptyComponent={
                <Text style={[TS.sm, { color: C.gray400, textAlign: 'center', paddingVertical: 24 }]}>No match</Text>
              }
              renderItem={({ item }) => {
                const selected = String(item.value) === cur;
                return (
                  <Press
                    onPress={() => choose(item.value)}
                    onTouchStart={(e) => {
                      const { pageX, pageY } = e.nativeEvent;
                      touch.current = { value: item.value, x: pageX, y: pageY, scroll: scrollY.current };
                    }}
                    onTouchEnd={(e) => {
                      const t = touch.current;
                      touch.current = null;
                      if (!t || t.value !== item.value) return;
                      const { pageX, pageY } = e.nativeEvent;
                      if (
                        Math.abs(pageX - t.x) <= TAP_SLOP &&
                        Math.abs(pageY - t.y) <= TAP_SLOP &&
                        Math.abs(scrollY.current - t.scroll) <= SCROLL_SLOP
                      ) {
                        choose(item.value);
                      }
                    }}
                    onTouchCancel={() => {
                      touch.current = null;
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      paddingHorizontal: 16,
                      paddingVertical: 12,
                      backgroundColor: pressed ? C.gray50 : selected ? C.orange50 : '#ffffff',
                    })}
                  >
                    <Text
                      style={[TS.sm, { flexShrink: 1, color: selected ? accent : C.gray700, fontWeight: selected ? '700' : '400' }]}
                    >
                      {item.label}
                    </Text>
                    {selected && <Check size={15} color={accent} strokeWidth={2.5} />}
                  </Press>
                );
              }}
            />
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

export default function SearchablePicker({
  label,
  title,
  options,
  value,
  onSelect,
  loading = false,
  disabled = false,
  accent = ORANGE,
  fieldStyle,
  pressedBg = C.gray100,
  openStyle,
  chevronSize = 14,
  chevronRight = 12,
  chevronColor = C.gray400,
  searchPlaceholder,
  accessibilityLabel,
}) {
  const [open, setOpen] = useState(false);
  const openSheet = () => {
    /* Leave no form field focused behind the sheet: a TextInput still
       focused under the Modal (its keyboard closed with Back) fought the
       sheet's own search box for the keyboard on some Samsung phones. */
    Keyboard.dismiss();
    setOpen(true);
  };
  const close = () => {
    Keyboard.dismiss();
    setOpen(false);
  };
  const bg = (fieldStyle && fieldStyle.backgroundColor) || C.gray50;

  return (
    <>
      <Press
        onPress={openSheet}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        accessibilityState={{ disabled: !!disabled, expanded: open }}
        style={({ pressed }) => [
          {
            height: 42,
            borderWidth: 1,
            borderRadius: 12,
            justifyContent: 'center',
            borderColor: C.gray200,
            paddingLeft: 14,
            paddingRight: 32,
          },
          fieldStyle,
          { backgroundColor: pressed ? pressedBg : bg, opacity: disabled ? 0.7 : 1 },
          open && [{ borderColor: accent }, openStyle],
        ]}
      >
        <Text style={[TS.sm, { color: BODY }]} numberOfLines={1}>
          {label}
        </Text>
        <View pointerEvents="none" style={{ position: 'absolute', right: chevronRight }}>
          {loading ? <Spinner size={chevronSize} color={C.gray400} /> : <ChevronDown size={chevronSize} color={chevronColor} />}
        </View>
      </Press>
      <PickerSheetModal
        visible={open}
        title={title}
        options={options}
        value={value}
        loading={loading}
        accent={accent}
        searchPlaceholder={searchPlaceholder}
        onClose={close}
        onSelect={(v) => {
          close();
          onSelect?.(v);
        }}
      />
    </>
  );
}
