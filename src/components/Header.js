import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {hp, wp, fp} from '../helpers/Dimensions';
import {BACKARROWWHITE} from '../assets/Icon';

const Header = ({title, onBack}) => {
  return (
    <View style={styles.container}>
      <Pressable
        onPress={onBack}
        style={({pressed}) => [styles.backBtn, pressed && styles.pressed]}
        hitSlop={10}>
        <Image source={BACKARROWWHITE} style={styles.backIcon} />
      </Pressable>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.rightSpace} />
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({
  container: {
    height: hp(7),
    backgroundColor: '#3F2E93',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp(4),
  },
  backBtn: {
    width: wp(10),
    height: hp(5),
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  backIcon: {
    width: wp(5),
    height: wp(5),
    resizeMode: 'contain',
    tintColor: '#FFFFFF',
  },
  title: {
    flex: 1,
    textAlign: 'left',
    color: '#FFFFFF',
    fontSize: fp(2.2),
    fontWeight: '700',
    marginLeft: wp(2),
  },
  rightSpace: {
    width: wp(10),
  },
});
