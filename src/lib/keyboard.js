/* ═══════════════════════════════════════════════════════════════════════
   Keyboard avoidance for the whole app — one implementation, both platforms.

   Why this exists: Android 15+ runs the app edge-to-edge, where
   `adjustResize` no longer shrinks the window, and iOS never shrank it. So
   nothing moves out of the keyboard's way on its own, and every screen,
   sheet and dialog used to carry its own copy of keyboard code (some
   missing, some wrong inside a Modal).

   Three pieces:

   1. useKeyboard() — the keyboard's height and the y of its top edge, in
      window coordinates (one listener for the app, shared by every reader).

   2. <KeyboardAvoidingBox> — a View that pads its own bottom by exactly the
      part of it the keyboard covers (measured in the window, so it is right
      anywhere: the app root, a full-screen Modal, a sheet). Inside it,
      flex children shrink and a bottom bar sits on the keyboard, just as
      `adjustResize` used to do. App.jsx wraps the navigator in one; every
      RN <Modal> with a text field needs its own, because a Modal is a
      separate window that the root box does not reach.

   3. The focused-field watcher — whenever the keyboard opens, or focus
      moves to another field while it is open, the focused TextInput's
      nearest vertical ScrollView is scrolled just enough to show the field
      above the keyboard. No field has to register: it walks up from
      TextInput.State.currentlyFocusedInput() through the host tree. It
      stops at a Modal boundary, so a sheet's field never scrolls the screen
      behind the sheet. Started once by the first KeyboardAvoidingBox.

   4. useKeyboardObstruction(height) — a screen with a bar pinned over the
      bottom of its scroll content (Cart's settlement bar, Place Order's
      bar) declares its height while focused, so fields stop above the bar
      rather than behind it. Never applied to a field inside a Modal.
   ═══════════════════════════════════════════════════════════════════════ */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Dimensions, Keyboard, LayoutAnimation, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import ScrollViewCommands from 'react-native/Libraries/Components/ScrollView/ScrollViewCommands';

const IOS = Platform.OS === 'ios';
/* Gap kept between a focused field and the keyboard's top edge. */
const FIELD_GAP = 16;

/* ── 1. shared keyboard state ─────────────────────────────────────────── */

const CLOSED = { height: 0, top: Infinity };
let kbState = CLOSED;
const subscribers = new Set();
let started = false;

function windowHeight() {
  return Dimensions.get('window').height;
}

function publish(next, duration) {
  if (next.height === kbState.height && next.top === kbState.top) return;
  /* iOS: slide the padding in step with the keyboard (as RN's own
     KeyboardAvoidingView does). Android reports the keyboard only once it
     is up (keyboardDidShow), so there is nothing to keep step with. */
  if (IOS && duration) {
    LayoutAnimation.configureNext({
      duration: Math.max(duration, 10),
      update: { duration: Math.max(duration, 10), type: LayoutAnimation.Types.keyboard },
    });
  }
  kbState = next;
  subscribers.forEach((fn) => fn());
  if (next.height > 0) scheduleReveal(IOS ? (duration || 0) + 60 : 60);
}

function start() {
  if (started) return;
  started = true;
  if (IOS) {
    /* willChangeFrame covers show, hide and height changes (QuickType bar,
       emoji keyboard). screenY is the keyboard's top on screen; on iPhone
       the window is the screen. */
    Keyboard.addListener('keyboardWillChangeFrame', (e) => {
      const top = e.endCoordinates?.screenY ?? windowHeight();
      const height = Math.max(0, windowHeight() - top);
      publish(height > 0 ? { height, top } : CLOSED, e.duration);
    });
    Keyboard.addListener('keyboardWillHide', (e) => publish(CLOSED, e.duration));
  } else {
    /* Android fires keyboardDidShow again when the keyboard's height
       changes. Its `height` leaves out the navigation bar under the
       keyboard (24dp with gesture navigation, 48dp with buttons), so a lift
       by `height` stopped short and the field's lower edge stayed hidden;
       screenY is the keyboard's real top edge in the full-screen
       (edge-to-edge) window. */
    Keyboard.addListener('keyboardDidShow', (e) => {
      const c = e.endCoordinates || {};
      const winH = windowHeight();
      const top = c.screenY > 0 ? c.screenY : winH - (c.height || 0);
      const height = Math.max(0, winH - top);
      publish(height > 0 ? { height, top } : CLOSED);
    });
    Keyboard.addListener('keyboardDidHide', () => publish(CLOSED));
  }
}

function subscribe(fn) {
  start();
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

const getSnapshot = () => kbState;

/* { height, top }: height 0 (top Infinity) while the keyboard is closed. */
export function useKeyboard() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/* Just the height, for a sheet or bar that lifts itself by hand. */
export function useKeyboardHeight() {
  return useKeyboard().height;
}

/* ── 2. KeyboardAvoidingBox ───────────────────────────────────────────── */

function measureInWindow(node) {
  return new Promise((resolve) => {
    if (!node?.measureInWindow) {
      resolve(null);
      return;
    }
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}

/* Pads its bottom by the part of it the keyboard covers. Give it the layout
   the plain View would have had (flex: 1 for a screen or a Modal's root);
   any paddingBottom in `style` is kept and the keyboard's share added. */
export function KeyboardAvoidingBox({ style, children, enabled = true, onLayout, ...rest }) {
  const kb = useKeyboard();
  const ref = useRef(null);
  const [bottom, setBottom] = useState(null);

  const measure = useCallback(() => {
    measureInWindow(ref.current).then((r) => {
      if (r) setBottom(r.y + r.height);
    });
  }, []);

  /* The box's frame does not change with its own padding, so a measurement
     taken at any time is good; re-measure when the keyboard moves in case
     the box itself moved (a sheet sliding in). */
  useEffect(() => {
    if (kb.height) measure();
  }, [kb.height, kb.top, measure]);

  const flat = StyleSheet.flatten(style) || {};
  const basePad = flat.paddingBottom ?? flat.paddingVertical ?? flat.padding ?? 0;
  const lift = enabled && kb.height && bottom != null ? Math.max(0, Math.round(bottom - kb.top)) : 0;

  return (
    <View
      ref={ref}
      {...rest}
      onLayout={(e) => {
        measure();
        onLayout?.(e);
      }}
      style={[style, lift ? { paddingBottom: basePad + lift } : null]}
    >
      {children}
    </View>
  );
}

/* ── 4. pinned-bar obstructions ──────────────────────────────────────── */

const obstructions = new Map();
let obstructionKey = 0;

export function useKeyboardObstruction(height) {
  const key = useRef(null);
  if (key.current == null) key.current = ++obstructionKey;
  useFocusEffect(
    useCallback(() => {
      const k = key.current;
      obstructions.set(k, height || 0);
      return () => obstructions.delete(k);
    }, [height]),
  );
}

function obstruction() {
  let max = 0;
  obstructions.forEach((h) => {
    if (h > max) max = h;
  });
  return max;
}

/* ── 3. focused-field watcher ─────────────────────────────────────────── */

let revealTimer = null;
let settleTimer = null;
let pollTimer = null;
let lastFocused = null;

/* Two passes: one as soon as the keyboard is up, and one once the screens
   have shrunk — a native-stack screen takes its new size from the native
   side a few hundred ms after the root box pads, and only then is the
   ScrollView's visible height final. A pass with nothing to do is a no-op. */
function scheduleReveal(delay) {
  clearTimeout(revealTimer);
  clearTimeout(settleTimer);
  revealTimer = setTimeout(revealFocused, delay);
  settleTimer = setTimeout(revealFocused, delay + 380);
  startFocusPoll();
}

/* Focus moving between fields fires no keyboard event, so while the
   keyboard is open the focused field is checked a few times a second. */
function startFocusPoll() {
  if (pollTimer) return;
  lastFocused = TextInput.State.currentlyFocusedInput();
  pollTimer = setInterval(() => {
    if (!kbState.height) {
      clearInterval(pollTimer);
      pollTimer = null;
      lastFocused = null;
      return;
    }
    const now = TextInput.State.currentlyFocusedInput();
    if (now && now !== lastFocused) {
      lastFocused = now;
      clearTimeout(revealTimer);
      clearTimeout(settleTimer);
      revealTimer = setTimeout(revealFocused, 50);
      /* a field in a block that just opened may still be laying out */
      settleTimer = setTimeout(revealFocused, 400);
    }
  }, 250);
}

const tagOf = (node) => {
  try {
    return String(node?.nodeName || '');
  } catch {
    return '';
  }
};

/* The focused field's nearest ScrollView ancestor that scrolls vertically,
   or null. Never looks past a Modal: the Modal's window is not the
   ancestor ScrollView's window. */
async function scrollAncestor(input) {
  let node = input?.parentNode;
  while (node) {
    const tag = tagOf(node);
    if (/ModalHostView/.test(tag)) return null;
    if (/ScrollView$/.test(tag) && !/Horizontal/.test(tag)) {
      const content = node.children?.[0] ?? node.firstElementChild ?? null;
      const [sv, inner] = await Promise.all([measureInWindow(node), measureInWindow(content)]);
      /* A horizontal list on iOS has the same tag: skip one whose content
         is wider than it and no taller. */
      const horizontal = sv && inner && inner.width > sv.width + 1 && inner.height <= sv.height + 1;
      if (sv && inner && !horizontal) {
        let up = node.parentNode;
        let inModal = false;
        while (up && !inModal) {
          inModal = /ModalHostView/.test(tagOf(up));
          up = up.parentNode;
        }
        return { node, sv, inner, inModal };
      }
    }
    node = node.parentNode;
  }
  return null;
}

async function revealFocused() {
  if (!kbState.height) return;
  const input = TextInput.State.currentlyFocusedInput();
  if (!input?.measureInWindow) return;
  try {
    const [field, found] = await Promise.all([measureInWindow(input), scrollAncestor(input)]);
    if (!field || !found) return;
    const { node, sv, inner, inModal } = found;
    const visibleTop = sv.y;
    const visibleBottom = Math.min(sv.y + sv.height, kbState.top) - (inModal ? 0 : obstruction());
    const fieldBottom = field.y + field.height;
    let delta = 0;
    if (field.height + 2 * FIELD_GAP > visibleBottom - visibleTop) delta = field.y - visibleTop - FIELD_GAP;
    else if (fieldBottom + FIELD_GAP > visibleBottom) delta = fieldBottom + FIELD_GAP - visibleBottom;
    else if (field.y < visibleTop) delta = field.y - visibleTop - FIELD_GAP;
    if (Math.abs(delta) < 1) return;
    const offset = sv.y - inner.y;
    const maxOffset = Math.max(0, inner.height - sv.height);
    const target = Math.min(maxOffset, Math.max(0, offset + delta));
    if (Math.abs(target - offset) < 1) return;
    ScrollViewCommands.scrollTo(node, 0, target, true);
  } catch (e) {
    if (__DEV__) console.warn('[keyboard] could not reveal the focused field', e);
  }
}
