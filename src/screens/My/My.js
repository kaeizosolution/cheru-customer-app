import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Alert, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useTranslation} from 'react-i18next';
import '../../i18n';
import Footer from '../../components/Footer';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken, setAccessToken} from '../../helpers/Auth';
import {FORWARDARROWBLUE, USERBLACKICON} from '../../assets/Icon';
import {applyLanguage, loadLanguages as loadLanguageList} from '../../helpers/Language';
import {useCurrency} from '../../context/CurrencyContext';
import {useProfilePhoto} from '../../helpers/useProfilePhoto';

const My = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [customer, setCustomer] = useState(null);
  const [langModalVisible, setLangModalVisible] = useState(false);
  const [languages, setLanguages] = useState([]);
  const [languagesLoading, setLanguagesLoading] = useState(false);
  const [selectedLanguageId, setSelectedLanguageId] = useState(0);
  const [switchingLanguageId, setSwitchingLanguageId] = useState(0);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const loadLanguages = async () => {
    try {
      setLanguagesLoading(true);
      const token = await getAccessToken();
      const {languages: list, selectedId} = await loadLanguageList(token);
      setLanguages(list);

      const savedId = Number(await AsyncStorage.getItem('app_language_id')) || 0;
      setSelectedLanguageId(savedId || selectedId);
    } finally {
      setLanguagesLoading(false);
    }
  };

  const openLanguageModal = () => {
    setLangModalVisible(true);
    loadLanguages();
  };

  const onSelectLanguage = async lang => {
    if (switchingLanguageId) {
      return;
    }
    const langId = Number(lang.language_id);
    try {
      setSwitchingLanguageId(langId);
      // Saved on the device (kept after logout) and on the customer's account
      const token = await getAccessToken();
      await applyLanguage(lang, token);
      setSelectedLanguageId(langId);
      showToast(t('Language Changed Successfully') || 'Language Changed Successfully');
      setLangModalVisible(false);
    } catch (e) {
      showToast(t('Failed to change language') || 'Failed to change language');
    } finally {
      setSwitchingLanguageId(0);
    }
  };

  // ── Currency ─────────────────────────────────────────────
  const {currency, currencies, loadCurrencies, changeCurrency} = useCurrency();
  const [curModalVisible, setCurModalVisible] = useState(false);
  const [currenciesLoading, setCurrenciesLoading] = useState(false);
  const [switchingCurrencyId, setSwitchingCurrencyId] = useState(0);

  const openCurrencyModal = async () => {
    setCurModalVisible(true);
    try {
      setCurrenciesLoading(true);
      await loadCurrencies();
    } finally {
      setCurrenciesLoading(false);
    }
  };

  const onSelectCurrency = async cur => {
    if (switchingCurrencyId) {
      return;
    }
    if (Number(cur.currency_id) === Number(currency.currency_id)) {
      setCurModalVisible(false);
      return;
    }
    setSwitchingCurrencyId(Number(cur.currency_id));
    const res = await changeCurrency(cur);
    setSwitchingCurrencyId(0);
    if (res.ok) {
      showToast(t('Currency Changed Successfully'));
      setCurModalVisible(false);
    } else {
      showToast(res.message || t('Failed to change currency'));
    }
  };

  const isActiveLanguage = lang => {
    if (selectedLanguageId) {
      return Number(lang.language_id) === selectedLanguageId;
    }
    return String(i18n.language || 'en').toLowerCase().startsWith(String(lang.iso_code || '').toLowerCase());
  };

  const onLogout = async () => {
    if (logoutLoading) {
      return;
    }

    try {
      setLogoutLoading(true);
      const res = await fetch(`${APIURL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (json.status === 1 || json.status === true || json.success === true);

      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Logout failed') || 'Logout failed';
        showToast(msg);
        return;
      }

      showToast(t('Logout Successfully') || 'Logout Successfully');

      setAccessToken('');

      navigation?.reset?.({index: 0, routes: [{name: 'Login'}]});
    } catch (e) {
      showToast(t('Network error. Please try again') || 'Network error. Please try again');
    } finally {
      setLogoutLoading(false);
    }
  };

  const loadProfile = async () => {
    const token = await getAccessToken();
    if (!token) {
      return;
    }

    try {
      setProfileLoading(true);
      const res = await fetch(`${APIURL}/api/v1/profile`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (json.status === 1 || json.status === true || json.success === true);

      if (!ok) {
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const c = data?.customer ?? data;
      setCustomer(c || null);
    } catch (e) {
      // ignore
    } finally {
      setProfileLoading(false);
    }
  };

  // Reload on every focus so a photo or name changed in Account Details shows here
  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadProfile);
    loadProfile();
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Profile photo ----
  const {uploadingPhoto, choosePhoto} = useProfilePhoto({
    onUpdated: updated => {
      if (updated) {
        setCustomer(prev => ({...(prev || {}), ...updated}));
      } else {
        loadProfile();
      }
      setAvatarFailed(false);
    },
    onAuthMissing: () => navigation?.navigate?.('Login'),
  });

  const onAvatarPress = () => {
    if (!customer) {
      return;
    }
    choosePhoto();
  };

  const avatarUri = customer?.user_img && !avatarFailed ? String(customer.user_img) : '';

  const onFooterPress = key => {
    if (key === 'Home') {
      navigation?.navigate?.('Home');
      return;
    }
    if (key === 'Category') {
      navigation?.navigate?.('Categories');
      return;
    }
    if (key === 'Cart') {
      navigation?.navigate?.('Cart');
      return;
    }
    if (key === 'Account') {
      return;
    }
  };

  const items = [
    {key: 'Dashboard', label: t('Dashboard') || 'Dashboard'},
    {key: 'Orders', label: t('My Orders') || 'My Orders'},
    {key: 'Returns', label: t('Returns') || 'Returns'},
    {key: 'Address', label: t('Address') || 'Address'},
    {key: 'AccountDetails', label: t('Account Details') || 'Account Details'},
    {key: 'WishList', label: t('Wish List') || 'Wish List'},
    {key: 'Wallet', label: t('Wallet') || 'Wallet'},
    {key: 'Language', label: t('Change Language') || 'Change Language'},
    {key: 'Currency', label: t('Change Currency'), value: `${currency.iso_code} (${currency.symbol})`},
    {key: 'Terms', label: t('Terms and Conditions') || 'Terms and Conditions'},
    {key: 'Logout', label: t('Logout') || 'Logout', danger: true},
  ];

  const fullName = customer ? `${customer.fname || ''} ${customer.lname || ''}`.trim() : '';

  return (
    <ScreenWrapper
      topColor="#3F2E93"
      bottomColor="#FFFFFF"
      barStyle="light-content"
      backgroundColor="#FFFFFF">
      <Header title={t('My Profile')} onBack={onBack} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.profileRow}>
          <Pressable
            onPress={onAvatarPress}
            disabled={uploadingPhoto || !customer}
            accessibilityRole="button"
            accessibilityLabel={t('Change your profile photo')}
            style={({pressed}) => [styles.avatarWrap, pressed && styles.pressed]}>
            <View style={styles.avatar}>
              {avatarUri ? (
                <Image
                  source={{uri: avatarUri}}
                  style={styles.avatarImg}
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <Image source={USERBLACKICON} style={styles.avatarIcon} />
              )}
              {uploadingPhoto ? (
                <View style={styles.avatarOverlay}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            <View style={styles.avatarBadge}>
              <Text style={styles.avatarBadgeText}>{'\u270E'}</Text>
            </View>
          </Pressable>

          <View style={styles.profileText}>
            <Text style={styles.name} numberOfLines={1}>
              {profileLoading && !customer ? 'Loading...' : fullName || '-'}
            </Text>
            <Text style={styles.profileMeta} numberOfLines={1}>
              {customer?.email || '-'}
            </Text>
            <Text style={styles.profileMeta} numberOfLines={1}>
              {customer?.mobile || '-'}
            </Text>
          </View>
        </View>

        <View style={styles.list}>
          {items.map((item, idx) => {
            const last = idx === items.length - 1;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  if (item.key === 'Dashboard') {
                    navigation?.navigate?.('MyDashboard');
                    return;
                  }
                  if (item.key === 'Orders') {
                    navigation?.navigate?.('Order');
                    return;
                  }
                  if (item.key === 'Returns') {
                    navigation?.navigate?.('Returns');
                    return;
                  }
                  if (item.key === 'Address') {
                    navigation?.navigate?.('Address');
                    return;
                  }
                  if (item.key === 'AccountDetails') {
                    navigation?.navigate?.('Account');
                    return;
                  }
                  if (item.key === 'WishList') {
                    navigation?.navigate?.('Wishlist');
                    return;
                  }
                  if (item.key === 'Wallet') {
                    navigation?.navigate?.('Wallet');
                    return;
                  }
                  if (item.key === 'Language') {
                    openLanguageModal();
                    return;
                  }
                  if (item.key === 'Currency') {
                    openCurrencyModal();
                    return;
                  }
                  if (item.key === 'Terms') {
                    navigation?.navigate?.('Termsnconditions');
                    return;
                  }
                  if (item.key === 'Logout') {
                    onLogout();
                    return;
                  }
                  Alert.alert(item.label);
                }}
                style={({pressed}) => [
                  styles.row,
                  pressed && styles.pressed,
                  !last && styles.rowBorder,
                ]}>
                <Text style={[styles.rowText, item.danger && styles.rowTextDanger]}>
                  {item.label}
                </Text>
                {item.value ? <Text style={styles.rowValue}>{item.value}</Text> : null}
                <Image
                  source={FORWARDARROWBLUE}
                  style={[styles.chevron, item.danger && styles.chevronDanger]}
                />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <Modal
        visible={langModalVisible}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setLangModalVisible(false)}>
        <ScreenWrapper
          topColor="#3F2E93"
          bottomColor="#FFFFFF"
          barStyle="light-content"
          backgroundColor="#FFFFFF">
          <Header title={t('Change Language') || 'Change Language'} onBack={() => setLangModalVisible(false)} />

          <View style={styles.langContainer}>
            <Text style={styles.langDesc}>{t('Select Language Desc') || 'Select your preferred language below:'}</Text>

            {languagesLoading && !languages.length ? (
              <ActivityIndicator size="large" color="#3F2E93" style={styles.langLoader} />
            ) : !languages.length ? (
              <Text style={styles.langDesc}>{t('No languages available') || 'No languages available'}</Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {languages.map(lang => {
                  const active = isActiveLanguage(lang);
                  const switching = switchingLanguageId === Number(lang.language_id);
                  return (
                    <Pressable
                      key={String(lang.language_id)}
                      disabled={!!switchingLanguageId}
                      onPress={() => onSelectLanguage(lang)}
                      style={({pressed}) => [
                        styles.langRow,
                        active && styles.langRowActive,
                        pressed && styles.pressed,
                      ]}>
                      <View style={styles.langLeft}>
                        <View style={[styles.langBadge, active && styles.langBadgeActive]}>
                          <Text style={[styles.langBadgeText, active && styles.langBadgeTextActive]}>
                            {String(lang.iso_code || '').toUpperCase()}
                          </Text>
                        </View>
                        <Text style={[styles.langText, active && styles.langTextActive]}>
                          {lang.name}
                        </Text>
                      </View>
                      {switching ? (
                        <ActivityIndicator size="small" color="#3F2E93" />
                      ) : active ? (
                        <Text style={styles.checkIcon}>✓</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </ScreenWrapper>
      </Modal>

      <Modal
        visible={curModalVisible}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setCurModalVisible(false)}>
        <ScreenWrapper
          topColor="#3F2E93"
          bottomColor="#FFFFFF"
          barStyle="light-content"
          backgroundColor="#FFFFFF">
          <Header title={t('Change Currency')} onBack={() => setCurModalVisible(false)} />

          <View style={styles.langContainer}>
            <Text style={styles.langDesc}>{t('Select Currency Desc')}</Text>

            {currenciesLoading && !currencies.length ? (
              <ActivityIndicator size="large" color="#3F2E93" style={styles.langLoader} />
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {currencies.map(cur => {
                  const active = Number(cur.currency_id) === Number(currency.currency_id);
                  const switching = switchingCurrencyId === Number(cur.currency_id);
                  return (
                    <Pressable
                      key={String(cur.currency_id)}
                      disabled={!!switchingCurrencyId}
                      onPress={() => onSelectCurrency(cur)}
                      accessibilityRole="radio"
                      accessibilityState={{checked: active}}
                      style={({pressed}) => [
                        styles.langRow,
                        active && styles.langRowActive,
                        pressed && styles.pressed,
                      ]}>
                      <View style={styles.langLeft}>
                        <View style={[styles.langBadge, active && styles.langBadgeActive]}>
                          <Text style={[styles.langBadgeText, active && styles.langBadgeTextActive]}>
                            {cur.symbol}
                          </Text>
                        </View>
                        <Text style={[styles.langText, active && styles.langTextActive]}>
                          {`${cur.iso_code} - ${cur.name}`}
                        </Text>
                      </View>
                      {switching ? (
                        <ActivityIndicator size="small" color="#3F2E93" />
                      ) : active ? (
                        <Text style={styles.checkIcon}>✓</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </ScreenWrapper>
      </Modal>

      <Footer active="Account" onPress={onFooterPress} />
    </ScreenWrapper>
  );
};

export default My;

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: wp(6),
    paddingTop: hp(3),
    paddingBottom: hp(3),
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp(3),
  },
  avatarWrap: {
    width: wp(18),
    height: wp(18),
  },
  avatar: {
    width: wp(18),
    height: wp(18),
    borderRadius: wp(9),
    backgroundColor: '#F5C34B',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarIcon: {
    width: fp(3.2),
    height: fp(3.2),
    resizeMode: 'contain',
    tintColor: '#111118',
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Pencil badge in the bottom-right corner signals the photo can be changed
  avatarBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: wp(7),
    height: wp(7),
    borderRadius: wp(3.5),
    backgroundColor: '#3F2E93',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBadgeText: {
    color: '#FFFFFF',
    fontSize: fp(1.4),
    fontWeight: '700',
    includeFontPadding: false,
  },
  profileText: {
    marginLeft: wp(4),
    flex: 1,
  },
  name: {
    fontSize: fp(2),
    color: '#111118',
    fontWeight: '800',
  },
  profileMeta: {
    marginTop: hp(0.4),
    fontSize: fp(1.3),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  list: {
    borderRadius: wp(3),
    backgroundColor: '#FFFFFF',
  },
  row: {
    height: hp(6.2),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(2),
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFF5',
  },
  rowText: {
    flex: 1,
    fontSize: fp(1.7),
    color: '#111118',
    fontWeight: '600',
  },
  rowValue: {
    marginRight: wp(2.5),
    fontSize: fp(1.45),
    color: '#3F2E93',
    fontWeight: '700',
  },
  rowTextDanger: {
    color: '#E53935',
  },
  chevron: {
    width: fp(1.8),
    height: fp(1.8),
    resizeMode: 'contain',
    tintColor: '#6C6C7A',
  },
  chevronDanger: {
    tintColor: '#E53935',
  },
  pressed: {
    opacity: 0.75,
  },
  langContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(6),
    paddingTop: hp(2.5),
  },
  langDesc: {
    fontSize: fp(1.45),
    color: '#6C6C7A',
    fontWeight: '600',
    marginBottom: hp(2.5),
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp(2.0),
    paddingHorizontal: wp(4),
    borderBottomWidth: 1,
    borderBottomColor: '#EFEFF5',
    borderRadius: wp(2.5),
    marginBottom: hp(1.2),
    backgroundColor: '#FFFFFF',
  },
  langRowActive: {
    backgroundColor: '#F3F4F8',
    borderColor: '#3F2E93',
    borderWidth: 1,
  },
  langLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: wp(4),
  },
  langLoader: {
    marginTop: hp(4),
  },
  langBadge: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(5),
    backgroundColor: '#F3F4F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBadgeActive: {
    backgroundColor: '#3F2E93',
  },
  langBadgeText: {
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#3F2E93',
  },
  langBadgeTextActive: {
    color: '#FFFFFF',
  },
  langText: {
    fontSize: fp(1.7),
    color: '#111118',
    fontWeight: '600',
  },
  langTextActive: {
    color: '#3F2E93',
    fontWeight: '800',
  },
  checkIcon: {
    fontSize: fp(1.9),
    fontWeight: '900',
    color: '#3F2E93',
  },
});
