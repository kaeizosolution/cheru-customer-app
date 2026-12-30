import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {useTranslation} from 'react-i18next';

const Termsnconditions = ({navigation}) => {
  const {t} = useTranslation();
  const onBack = () => {
    if (navigation?.navigate) {
      navigation.navigate('My');
      return;
    }
    navigation?.goBack?.();
  };

  return (
    <ScreenWrapper
      topColor="#3F2E93"
      bottomColor="#FFFFFF"
      barStyle="light-content"
      backgroundColor="#FFFFFF">
      <Header title={t('Terms and Conditions')} onBack={onBack} />

      <View style={styles.content}>
        <Text style={styles.heading}>{t('Terms and Conditions')}</Text>
        <Text style={styles.text}>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore
          magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo
          consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla
          pariatur.
        </Text>
      </View>
    </ScreenWrapper>
  );
};

export default Termsnconditions

const styles = StyleSheet.create({
content: {
    flex: 1,
    paddingHorizontal: wp(6),
    paddingTop: hp(2.2),
  },
  heading: {
    fontSize: fp(2),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(1.2),
  },
  text: {
    fontSize: fp(1.45),
    fontWeight: '500',
    color: '#6C6C7A',
    lineHeight: fp(2.2),
  },

})