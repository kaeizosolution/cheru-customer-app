import React, {useMemo, useRef, useState} from 'react';
import {Animated, Image, Modal, PanResponder, Pressable, StatusBar, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_MS = 280;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const distance = touches => {
  const [a, b] = touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
};

// Full-screen image viewer: pinch to zoom, double-tap to zoom in/out, drag to pan while zoomed.
// Built on PanResponder so it needs no extra native library.
const ImageZoomModal = ({visible, uri, onClose}) => {
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({width: 0, height: 0});

  const scale = useRef(new Animated.Value(1)).current;
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;

  // Committed values between gestures, plus per-gesture bookkeeping
  const g = useRef({
    scale: 1,
    x: 0,
    y: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
    panStartX: 0,
    panStartY: 0,
    lastTap: 0,
    moved: false,
    touchCount: 0,
    liveScale: 1,
    liveX: 0,
    liveY: 0,
  }).current;

  const boxRef = useRef(box);
  boxRef.current = box;

  // How far the image may move at a given zoom so its edges never come inside the screen
  const limits = s => ({
    x: Math.max(0, (boxRef.current.width * (s - 1)) / 2),
    y: Math.max(0, (boxRef.current.height * (s - 1)) / 2),
  });

  const animateTo = (s, x, y) => {
    g.scale = g.liveScale = s;
    g.x = g.liveX = x;
    g.y = g.liveY = y;
    Animated.parallel([
      Animated.spring(scale, {toValue: s, useNativeDriver: true, friction: 7}),
      Animated.spring(tx, {toValue: x, useNativeDriver: true, friction: 7}),
      Animated.spring(ty, {toValue: y, useNativeDriver: true, friction: 7}),
    ]).start();
  };

  const reset = () => {
    g.scale = g.liveScale = 1;
    g.x = g.liveX = 0;
    g.y = g.liveY = 0;
    scale.setValue(1);
    tx.setValue(0);
    ty.setValue(0);
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: evt => {
          g.moved = false;
          g.touchCount = evt.nativeEvent.touches.length;
          g.panStartX = g.x;
          g.panStartY = g.y;
          if (g.touchCount >= 2) {
            g.pinchStartDist = distance(evt.nativeEvent.touches);
            g.pinchStartScale = g.scale;
          }
        },
        onPanResponderMove: (evt, gs) => {
          const touches = evt.nativeEvent.touches;
          if (Math.abs(gs.dx) > 4 || Math.abs(gs.dy) > 4) {
            g.moved = true;
          }

          if (touches.length >= 2) {
            // A second finger landed mid-gesture: start the pinch from here
            if (g.touchCount < 2) {
              g.touchCount = touches.length;
              g.pinchStartDist = distance(touches);
              g.pinchStartScale = g.liveScale;
            }
            g.moved = true;
            const next = clamp((g.pinchStartScale * distance(touches)) / (g.pinchStartDist || 1), MIN_SCALE * 0.8, MAX_SCALE);
            g.liveScale = next;
            scale.setValue(next);
            // Keep the current pan inside the new bounds
            const lim = limits(Math.max(next, 1));
            g.liveX = clamp(g.x, -lim.x, lim.x);
            g.liveY = clamp(g.y, -lim.y, lim.y);
            tx.setValue(g.liveX);
            ty.setValue(g.liveY);
            return;
          }

          // One finger: pan only when zoomed in
          if (g.liveScale > 1.01 && g.touchCount < 2) {
            const lim = limits(g.liveScale);
            g.liveX = clamp(g.panStartX + gs.dx, -lim.x, lim.x);
            g.liveY = clamp(g.panStartY + gs.dy, -lim.y, lim.y);
            tx.setValue(g.liveX);
            ty.setValue(g.liveY);
          }
        },
        onPanResponderRelease: () => {
          // Commit what the gesture did
          g.scale = g.liveScale;
          g.x = g.liveX;
          g.y = g.liveY;

          if (!g.moved) {
            const now = Date.now();
            if (now - g.lastTap < DOUBLE_TAP_MS) {
              g.lastTap = 0;
              if (g.scale > 1.01) {
                animateTo(1, 0, 0);
              } else {
                animateTo(DOUBLE_TAP_SCALE, 0, 0);
              }
              return;
            }
            g.lastTap = now;
            return;
          }

          if (g.scale < 1) {
            animateTo(1, 0, 0);
          }
          g.touchCount = 0;
        },
        onPanResponderTerminate: () => {
          g.touchCount = 0;
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const close = () => {
    reset();
    onClose?.();
  };

  return (
    <Modal visible={visible} transparent={false} animationType="fade" onRequestClose={close} onShow={reset}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <View
        style={styles.root}
        onLayout={e => setBox({width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height})}
        {...responder.panHandlers}>
        {uri ? (
          <Animated.View
            style={[styles.fill, {transform: [{translateX: tx}, {translateY: ty}, {scale}]}]}>
            <Image source={{uri}} style={styles.image} />
          </Animated.View>
        ) : null}
      </View>

      <Pressable
        onPress={close}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={[styles.closeBtn, {top: insets.top + 12}]}>
        <Text style={styles.closeText}>{'\u2715'}</Text>
      </Pressable>
    </Modal>
  );
};

export default ImageZoomModal;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  closeBtn: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
});
