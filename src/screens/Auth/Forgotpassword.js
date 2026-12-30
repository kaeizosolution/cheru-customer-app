import React, {useEffect, useRef, useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import ScreenWrapper from '../../components/ScreenWrapper';
import {LOGO} from '../../assets/Icon';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import Button from '../../components/Button';
import Textbox from '../../components/Textbox';
import LanguageSwitcher from '../../components/LanguageSwitcher';
import {useTranslation} from 'react-i18next';
import {showToast} from '../../helpers/Toast';

// How long the success message stays before going back to Login
const REDIRECT_DELAY_MS = 2500;

const Forgotpassword = ({navigation}) => {
  const {t} = useTranslation();
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const redirectTimerRef = useRef(null);

  // Don't navigate after the user has already left this screen
  useEffect(() => () => clearTimeout(redirectTimerRef.current), []);

  const onSubmit = async () => {
    const email = value.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email) {
      showToast(t('Please enter email address'));
      return;
    }

    if (!emailRegex.test(email)) {
      showToast(t('Please enter valid email address'));
      return;
    }

    if (loading || sent) {
      return;
    }

    try {
      setLoading(true);
      const body = new URLSearchParams();
      body.append('email', email);

      const res = await fetch(`${APIURL}/api/v1/auth/forgot-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: body.toString(),
      });

      // Read as text first: if the server sends something that isn't JSON (e.g. a PHP
      // error or "Connection Failure" from the mail sender) we can log what it was.
      const raw = await res.text().catch(() => '');
      let json = null;
      try {
        json = raw ? JSON.parse(raw) : null;
      } catch (parseErr) {
        json = null;
      }
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

      if (!ok && !json) {
        if (__DEV__) {
          console.warn(`forgot-password: HTTP ${res.status}, non-JSON response:`, raw.slice(0, 500));
        }
        showToast(t('Unable to send email right now. Please try again later'));
        return;
      }

      if (!ok) {
        // Backend: 404 + message "not_found" when no customer has this email
        if (res.status === 404 || json?.message === 'not_found') {
          showToast(t('Email id does not exist'));
          return;
        }
        // Other failures put the readable text in errors[0]; message is only a code
        const errors = json?.errors;
        const msg =
          (Array.isArray(errors) && errors.length ? String(errors[0]) : '') ||
          (json && (json.error || json.message)) ||
          t('Request failed');
        showToast(msg);
        return;
      }

      setSent(true);
      showToast(t('Password reset link has been sent to your email id'), true);
      redirectTimerRef.current = setTimeout(() => {
        navigation?.navigate?.('Login');
      }, REDIRECT_DELAY_MS);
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

        <Text style={styles.title}>{t('Forgot Password')}</Text>

        <View style={styles.form}>
          <Textbox
            placeholder={t('Email address')}
            value={value}
            onChangeText={setValue}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!sent}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
          />

          <Button
            title={loading ? t('Submitting...') : t('Submit')}
            onPress={onSubmit}
            style={styles.submitBtn}
            disabled={loading || sent}
          />
        </View>

        <View style={styles.backRow}>
          <Pressable onPress={() => navigation?.navigate?.('Login')}>
            <Text style={styles.backLink}>{t('Back to Sign In')}</Text>
          </Pressable>
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default Forgotpassword;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: wp(10),
    paddingTop: hp(2),
  },
  logo: {
    width: wp(60),
    height: hp(12),
    resizeMode: 'contain',
    alignSelf: 'center',
    marginTop: hp(2),
    marginBottom: hp(6),
  },
  title: {
    textAlign: 'center',
    fontSize: fp(2.1),
    fontWeight: '800',
    color: '#111118',
    marginBottom: hp(2.5),
  },
  form: {
    marginTop: hp(0.5),
  },
  textboxWrap: {
    marginTop: 0,
  },
  textbox: {
    backgroundColor: '#EEF3FF',
    borderWidth: 0,
    borderColor: 'transparent',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
  },
  submitBtn: {
    marginTop: hp(2.2),
    height: hp(5.5),
  },
  backRow: {
    marginTop: hp(3),
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backLink: {
    fontSize: fp(1.5),
    fontWeight: '700',
    color: '#7F63FF',
  },
});
