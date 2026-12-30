import React from 'react';
import {Alert, Pressable, StyleSheet, Text} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {useWishlist} from '../context/WishlistContext';
import {showToast as notify} from '../helpers/Toast';

// \uFE0E asks for the plain text glyph, not the colour emoji
const HEART_FILLED = '\u2665\uFE0E';
const HEART_OUTLINE = '\u2661\uFE0E';

// Round heart button that adds/removes a product from the wishlist.
// Place it inside a product card; by default it sits in the card's top-right corner.
const WishlistHeart = ({productId, size = 30, style, absolute = true}) => {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const {isWishlisted, isPending, toggleWishlist} = useWishlist();

  if (productId == null || productId === '') {
    return null;
  }

  const active = isWishlisted(productId);
  const busy = isPending(productId);

  const onPress = async () => {
    const res = await toggleWishlist(productId);
    if (res.ok) {
      notify(res.added ? t('Added to wishlist') : t('Removed from wishlist'));
      return;
    }
    if (res.reason === 'auth') {
      Alert.alert(t('Login'), t('Please login to use wishlist'), [
        {text: t('Cancel'), style: 'cancel'},
        {text: t('Login'), onPress: () => navigation?.navigate?.('Login')},
      ]);
      return;
    }
    if (res.reason === 'error') {
      notify(res.message || t('Unable to update wishlist'));
    }
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{selected: active, busy}}
      accessibilityLabel={active ? t('Remove from wishlist') : t('Add to wishlist')}
      style={({pressed}) => [
        styles.btn,
        {width: size, height: size, borderRadius: size / 2},
        absolute && styles.absolute,
        (pressed || busy) && styles.pressed,
        style,
      ]}>
      <Text style={[styles.heart, {fontSize: size * 0.62, lineHeight: size * 0.8}, active && styles.heartActive]}>
        {active ? HEART_FILLED : HEART_OUTLINE}
      </Text>
    </Pressable>
  );
};

export default WishlistHeart;

const styles = StyleSheet.create({
  btn: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E6E8F0',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: {width: 0, height: 1},
    elevation: 2,
  },
  absolute: {
    position: 'absolute',
    top: 6,
    right: 6,
    zIndex: 5,
  },
  pressed: {
    opacity: 0.6,
  },
  heart: {
    color: '#6C6C7A',
    textAlign: 'center',
    includeFontPadding: false,
  },
  heartActive: {
    color: '#E53935',
  },
});
