import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {fp} from '../helpers/Dimensions';

// Small count bubble pinned to the top-right corner of its parent (the parent needs no extra styles).
const CountBadge = ({count, style}) => {
  const n = Number(count) || 0;
  if (n <= 0) {
    return null;
  }
  return (
    <View style={[styles.badge, style]} pointerEvents="none">
      <Text style={styles.text} numberOfLines={1}>
        {n > 99 ? '99+' : String(n)}
      </Text>
    </View>
  );
};

export default CountBadge;

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: '#F5C34B',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#111118',
    includeFontPadding: false,
  },
});
