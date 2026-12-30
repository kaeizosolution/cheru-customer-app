import React, {useState} from 'react';
import {Alert, Image, Platform, Pressable, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import {LOGO} from '../../assets/Icon';
import ScreenWrapper from '../../components/ScreenWrapper';
import Button from '../../components/Button';
import Textbox from '../../components/Textbox';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {MOBILE_MAX_LENGTH, sanitizeMobile} from '../../helpers/Mobile';
import {setAccessToken} from '../../helpers/Auth';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import {syncLanguageToServer} from '../../helpers/Language';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';

const Register = ({navigation}) => {
  const {t} = useTranslation();
  const {syncServerCurrency} = useCurrency();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const onSignUp = async () => {
    const name = fullName.trim();
    const e = email.trim();
    const m = mobile.trim();
    const p = password.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mobileRegex = /^\d{10,15}$/;

    if (!name || !e || !m || !p) {
      showToast(t('Please fill all fields'));
      return;
    }
    if (!emailRegex.test(e)) {
      showToast(t('Please enter valid email address'));
      return;
    }
    if (!mobileRegex.test(m)) {
      showToast(t('Please enter valid mobile number'));
      return;
    }

    if (loading) {
      return;
    }

    try {
      setLoading(true);
      const body = new FormData();
      body.append('fname', name);
      body.append('email', e);
      body.append('mobile', m);
      body.append('password', p);

      const res = await fetch(`${APIURL}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (json.status === 1 || json.status === true || json.success === true);

      if (!ok) {
        const errorsPayload = json?.errors ?? json?.data?.errors;
        const errFromArray = Array.isArray(errorsPayload) && errorsPayload.length ? String(errorsPayload[0]) : '';
        const errFromObject =
          errorsPayload && !Array.isArray(errorsPayload) && typeof errorsPayload === 'object'
            ? String(Object.values(errorsPayload)[0])
            : '';
        const primaryMsg = errFromArray || errFromObject;
        const fallbackMsg = json && (json.message || json.error);
        const msg =
          primaryMsg ||
          (fallbackMsg && String(fallbackMsg).toLowerCase() === 'validation_error'
            ? t('Validation error')
            : fallbackMsg) ||
          (res.status === 409 ? t('Account already exists with this Email/Mobile') : t('Register failed'));
        showToast(msg);
        return;
      }

      showToast(t('Register Success'));

      try {
        const loginBody = new URLSearchParams();
        loginBody.append('email_mobile', e);
        loginBody.append('password', p);

        const loginRes = await fetch(`${APIURL}/api/v1/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body: loginBody.toString(),
        });

        const loginJson = await loginRes.json().catch(() => null);
        const loginOk = loginRes.ok && loginJson && (loginJson.status === 1 || loginJson.status === true || loginJson.success === true);

        if (loginOk) {
          const token =
            loginJson?.data?.access_token ??
            loginJson?.data?.token ??
            loginJson?.data?.data?.access_token ??
            loginJson?.data?.data?.token ??
            loginJson?.access_token ??
            loginJson?.token;
          if (token) {
            await setAccessToken(token);
            syncLanguageToServer(token);
            syncServerCurrency();
          }
          navigation?.navigate?.('Home');
        } else {
          navigation?.navigate?.('Login');
        }
      } catch (loginError) {
        navigation?.navigate?.('Login');
      }
    } catch (e2) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper topColor="#FFFFFF" bottomColor="#FFFFFF" barStyle="dark-content" backgroundColor="#FFFFFF">
      <View style={styles.container}>
        <LanguageSwitcher />
        <Image source={LOGO} style={styles.logo} />

        <Text style={styles.heading}>{t('Sign Up')}</Text>
        <Text style={styles.subheading}>{t('Register Subheading')}</Text>

        <View style={styles.form}>
          <Textbox
            placeholder={t('Full Name')}
            value={fullName}
            onChangeText={setFullName}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
          />

          <Textbox
            placeholder={t('Email')}
            value={email}
            onChangeText={setEmail}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Textbox
            placeholder={t('Mobile')}
            value={mobile}
            onChangeText={v => setMobile(sanitizeMobile(v))}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            autoCapitalize="none"
            keyboardType="number-pad"
            maxLength={MOBILE_MAX_LENGTH}
          />

          <Textbox
            placeholder={t('Password')}
            value={password}
            onChangeText={setPassword}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            passwordToggle
            autoCapitalize="none"
          />

          <Button
            title={loading ? t('Signing Up...') : t('Sign Up')}
            onPress={onSignUp}
            style={styles.signUpBtn}
            disabled={loading}
          />

          <View style={styles.footer}>
            <Text style={styles.footerText}>{`${t('Already have an account?')} `}</Text>
            <Pressable onPress={() => navigation?.navigate?.('Login')}>
              <Text style={styles.footerLink}>{t('Sign In')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default Register;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: wp(8),
    paddingTop: hp(2),
  },
  logo: {
    width: wp(60),
    height: hp(12),
    resizeMode: 'contain',
    alignSelf: 'center',
    marginTop: hp(1),
    marginBottom: hp(3),
  },
  heading: {
    fontSize: fp(2.2),
    fontWeight: '800',
    color: '#111118',
    textAlign: 'center',
  },
  subheading: {
    fontSize: fp(1.8),
    fontWeight: '600',
    color: '#111118',
    textAlign: 'center',
    marginTop: hp(0.8),
  },
  form: {
    marginTop: hp(3),
  },
  textboxWrap: {
    marginTop: hp(1.6),
  },
  textbox: {
    height: hp(5.2),
    backgroundColor: '#EEF2FF',
    borderWidth: 0,
    borderColor: 'transparent',
    borderRadius: wp(2.5),
  },
  signUpBtn: {
    marginTop: hp(3),
  },
  footer: {
    marginTop: hp(2),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerText: {
    fontSize: fp(1.5),
    color: '#6C6C7A',
    fontWeight: '500',
  },
  footerLink: {
    fontSize: fp(1.5),
    color: '#7F63FF',
    fontWeight: '700',
  },
});
