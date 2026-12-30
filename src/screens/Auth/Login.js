import React, {useState} from 'react';
import {Alert, Image, Platform, Pressable, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import {LOGO} from '../../assets/Icon';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {setAccessToken} from '../../helpers/Auth';
import Button from '../../components/Button';
import Textbox from '../../components/Textbox';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import {syncLanguageToServer} from '../../helpers/Language';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';

const Login = ({navigation}) => {
  const {t} = useTranslation();
  const {syncServerCurrency} = useCurrency();
  const [username, setUsername] = useState('atulmohindru@gmail.com');
  const [password, setPassword] = useState('Ronaldo@321');
  const [loading, setLoading] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const onSignIn = async () => {
    const u = username.trim();
    const p = password.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mobileRegex = /^\d{10,15}$/;

    const validLogin = emailRegex.test(u) || mobileRegex.test(u);
    if (!u || !p) {
      showToast(t('Please enter email/mobile and password'));
      return;
    }
    if (!validLogin) {
      showToast(t('Please enter valid email id or mobile no'));
      return;
    }

    if (loading) {
      return;
    }

    try {
      setLoading(true);
      const body = new URLSearchParams();
      body.append('email_mobile', u);
      body.append('password', p);

      const res = await fetch(`${APIURL}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: body.toString(),
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (json.status === 1 || json.status === true || json.success === true);

      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Login failed');
        showToast(msg);
        return;
      }

      const token =
        json?.data?.access_token ??
        json?.data?.token ??
        json?.data?.data?.access_token ??
        json?.data?.data?.token ??
        json?.access_token ??
        json?.token;
      if (token) {
        await setAccessToken(token);
        // Carry the language chosen before login over to the customer's account
        syncLanguageToServer(token);
        // Same for the currency (login resets the server session to the account's saved one)
        syncServerCurrency();
      }

      navigation?.navigate?.('Home');
    } catch (e) {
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

        <Text style={styles.heading}>{t('Welcome Back!')}</Text>
        <Text style={styles.subheading}>{t('Login Subheading')}</Text>

        <View style={styles.form}>
          <Textbox
            placeholder={t('Username or email address')}
            value={username}
            onChangeText={setUsername}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            autoCapitalize="none"
            keyboardType="email-address"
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

          <Pressable
            style={styles.forgotWrap}
            onPress={() => navigation?.navigate?.('Forgotpassword')}>
            <Text style={styles.forgot}>{t('Forgot Password?')}</Text>
          </Pressable>

          <Button
            title={loading ? t('Signing In...') : t('Sign In')}
            onPress={onSignIn}
            style={styles.signInBtn}
            disabled={loading}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{`${t("Don't have an account?")} `}</Text>
          <Pressable onPress={() => navigation?.navigate?.('Register')}>
            <Text style={styles.footerLink}>{t('Sign up')}</Text>
          </Pressable>
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default Login;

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
    marginBottom: hp(4),
  },
  heading: {
    fontSize: fp(2.4),
    fontWeight: '800',
    color: '#111118',
    textAlign: 'center',
  },
  subheading: {
    fontSize: fp(1.6),
    fontWeight: '500',
    color: '#6C6C7A',
    textAlign: 'center',
    marginTop: hp(0.8),
  },
  form: {
    marginTop: hp(4.4),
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
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: hp(1.5),
  },
  forgot: {
    fontSize: fp(1.5),
    fontWeight: '600',
    color: '#7F63FF',
  },
  signInBtn: {
    marginTop: hp(3),
  },
  footer: {
    marginTop: hp(5),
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
