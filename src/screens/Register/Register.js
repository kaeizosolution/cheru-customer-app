import React, {useState} from 'react';
import {Alert, Image, Platform, Pressable, SafeAreaView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import {LOGO} from '../../assets/Icon';
import Button from '../../components/Button';
import Textbox from '../../components/Textbox';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';

const Register = ({navigation}) => {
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

    showToast("Hello");
    return;
    const name = fullName.trim();
    const e = email.trim();
    const m = mobile.trim();
    const p = password.trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mobileRegex = /^\d{10,15}$/;

    if (!name || !e || !m || !p) {
      showToast('Please fill all fields');
      return;
    }
    if (!emailRegex.test(e)) {
      showToast('Please enter valid email address');
      return;
    }
    if (!mobileRegex.test(m)) {
      showToast('Please enter valid mobile number');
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

      showToast(APIURL);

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
            ? 'Validation error'
            : fallbackMsg) ||
          (res.status === 409 ? 'Account already exists with this Email/Mobile' : 'Register failed');
        showToast(msg + "1");
        return;
      }

      showToast((json && json.message) || 'Sign up has been successfully done');
      setTimeout(() => {
        navigation?.navigate?.('Login');
      }, 700);
    } catch (e2) {
      showToast('Network error. Please try again');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.container}>
        <Image source={LOGO} style={styles.logo} />

        <Text style={styles.heading}>Sign Up</Text>
        <Text style={styles.subheading}>& Start Shopping</Text>

        <View style={styles.form}>
          <Textbox
            placeholder="Full Name"
            value={fullName}
            onChangeText={setFullName}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
          />

          <Textbox
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Textbox
            placeholder="Mobile"
            value={mobile}
            onChangeText={setMobile}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            autoCapitalize="none"
            keyboardType="number-pad"
          />

          <Textbox
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            style={styles.textboxWrap}
            inputStyle={styles.textbox}
            secureTextEntry
          />

          <Button
            title={loading ? 'Signing Up...' : 'Sign Up'}
            onPress={onSignUp}
            style={styles.signUpBtn}
            disabled={loading}
          />

          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <Pressable onPress={() => navigation?.navigate?.('Login')}>
              <Text style={styles.footerLink}>Sign in</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default Register;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    paddingHorizontal: wp(8),
    paddingTop: hp(4),
  },
  logo: {
    width: wp(60),
    height: hp(12),
    resizeMode: 'contain',
    alignSelf: 'center',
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
