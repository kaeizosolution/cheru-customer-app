import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {fp, hp, wp} from '../helpers/Dimensions';
import {useTranslation} from 'react-i18next';
import {CATEGORYBLACKICON, CARTBLACKICON, HOMEBLACKICON, USERBLACKICON} from '../assets/Icon';
import {useCart} from '../context/CartContext';
import CountBadge from './CountBadge';

const Footer = ({active = 'Home', onPress}) => {
  const {t} = useTranslation();
  const {cartCount} = useCart();
  const items = [
    {key: 'Home', label: t('Home'), icon: HOMEBLACKICON},
    {key: 'Category', label: t('Category'), icon: CATEGORYBLACKICON},
    {key: 'Cart', label: t('Cart'), icon: CARTBLACKICON},
    {key: 'Account', label: t('Account'), icon: USERBLACKICON},
  ];

  return (
    <View style={styles.container}>
      {items.map(item => {
        const isActive = active === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onPress?.(item.key)}
            style={({pressed}) => [
              styles.item,
              isActive && styles.itemActive,
              pressed && styles.pressed,
            ]}>
            <View>
              <Image
                source={item.icon}
                style={[styles.icon, isActive && styles.iconActive]}
              />
              {item.key === 'Cart' && <CountBadge count={cartCount} />}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export default Footer;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
    borderTopWidth: 1,
    borderTopColor: '#E6E8F0',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp(0.8),
  },
  itemActive: {
    backgroundColor: '#443297',
  },
  pressed: {
    opacity: 0.75,
  },
  icon: {
    width: fp(2.6),
    height: fp(2.6),
    resizeMode: 'contain',
    tintColor: '#111118',
    marginBottom: hp(0.5),
  },
  iconActive: {
    tintColor: '#FFFFFF',
  },
  label: {
    fontSize: fp(1.3),
    color: '#111118',
    fontWeight: '500',
  },
  labelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
