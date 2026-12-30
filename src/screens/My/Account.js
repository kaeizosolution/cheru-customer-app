import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import Header from '../../components/Header';
import Buttonyellow from '../../components/Buttonyellow';
import ScreenWrapper from '../../components/ScreenWrapper';
import Textbox from '../../components/Textbox';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {USERBLACKICON} from '../../assets/Icon';
import {APIURL} from '../../helpers/Constants';
import {MOBILE_MAX_LENGTH, sanitizeMobile} from '../../helpers/Mobile';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';
import {useProfilePhoto} from '../../helpers/useProfilePhoto';

const Account = ({navigation}) => {
  const {t} = useTranslation();
  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [photoUri, setPhotoUri] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);

  const {uploadingPhoto, choosePhoto} = useProfilePhoto({
    onUpdated: updated => {
      if (updated?.user_img) {
        setPhotoUri(String(updated.user_img));
        setPhotoFailed(false);
      } else {
        loadProfile();
      }
    },
    onAuthMissing: () => navigation?.navigate?.('Login'),
  });

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const onSave = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const name = String(fullName || '').trim();
    const e = String(email || '').trim();
    const m = String(phone || '').trim();

    if (!name || !e || !m) {
      showToast(t('Please fill all fields'));
      return;
    }

    const parts = name.split(' ').map(s => s.trim()).filter(Boolean);
    const fname = parts[0] || '';
    const lname = parts.slice(1).join(' ');

    if (savingProfile) {
      return;
    }

    try {
      setSavingProfile(true);
      const body = new FormData();
      body.append('fname', fname);
      body.append('lname', lname);
      body.append('email', e);
      body.append('mobile', m);

      const res = await fetch(`${APIURL}/api/v1/profile/update`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const errorsPayload = json?.errors ?? json?.data?.errors;
        const errFromArray = Array.isArray(errorsPayload) && errorsPayload.length ? String(errorsPayload[0]) : '';
        const msg = errFromArray || (json && (json.message || json.error)) || t('Failed to update profile');
        showToast(msg);
        return;
      }

      showToast(t('Profile has been updated Successfully'));
      navigation?.navigate?.('My');
    } catch (e2) {
      showToast(t('Network error. Please try again'));
    } finally {
      setSavingProfile(false);
    }
  };

  const loadProfile = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    try {
      setLoadingProfile(true);
      const res = await fetch(`${APIURL}/api/v1/profile`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load profile');
        showToast(msg);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const customer = data?.customer ?? data;

      const fname = String(customer?.fname || '').trim();
      const lname = String(customer?.lname || '').trim();
      const name = `${fname}${fname && lname ? ' ' : ''}${lname}`.trim();

      if (name) {
        setFullName(name);
      }
      if (customer?.email != null) {
        setEmail(String(customer.email));
      }
      if (customer?.mobile != null) {
        setPhone(String(customer.mobile));
      }
      setPhotoUri(customer?.user_img ? String(customer.user_img) : '');
      setPhotoFailed(false);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onUpdatePassword = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const np = String(newPassword || '').trim();
    const cp = String(confirmPassword || '').trim();

    if (!np || !cp) {
      showToast(t('Please enter new password and confirm password'));
      return;
    }
    if (np !== cp) {
      showToast(t('Passwords do not match'));
      return;
    }
    if (updatingPassword) {
      return;
    }

    try {
      setUpdatingPassword(true);
      const body = new FormData();
      body.append('new_password', np);
      body.append('confirm_password', cp);

      const res = await fetch(`${APIURL}/api/v1/profile/change-password`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

      if (!ok) {
        const errorsPayload = json?.errors ?? json?.data?.errors;
        const errFromArray = Array.isArray(errorsPayload) && errorsPayload.length ? String(errorsPayload[0]) : '';
        const msg = errFromArray || (json && (json.message || json.error)) || t('Failed to update password');
        showToast(msg);
        return;
      }

      showToast(t('Password Changed Successfully'));
      navigation?.navigate?.('My');
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <ScreenWrapper
      topColor="#3F2E93"
      bottomColor="#FFFFFF"
      barStyle="light-content"
      backgroundColor="#FFFFFF">
      <Header title={t('Account Details')} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.subTitle}>{t('Primary info for orders & invoices')}</Text>

        <View style={styles.avatarWrap}>
          <Pressable
            onPress={choosePhoto}
            disabled={uploadingPhoto || loadingProfile}
            accessibilityRole="button"
            accessibilityLabel={t('Change your profile photo')}
            style={({pressed}) => [styles.avatarCircle, pressed && styles.pressed]}>
            <View style={styles.avatarClip}>
              {photoUri && !photoFailed ? (
                <Image source={{uri: photoUri}} style={styles.avatarImg} onError={() => setPhotoFailed(true)} />
              ) : (
                <Image source={USERBLACKICON} style={styles.avatarIcon} />
              )}
              {uploadingPhoto ? (
                <View style={styles.avatarOverlay}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            <View style={styles.editBadge}>
              <Text style={styles.editText}>✎</Text>
            </View>
          </Pressable>
          <Pressable onPress={choosePhoto} disabled={uploadingPhoto || loadingProfile} hitSlop={8}>
            <Text style={styles.changePhotoText}>{t('Change your profile photo')}</Text>
          </Pressable>
        </View>

        <Textbox label={t('Full Name')} placeholder={t('Full Name')} value={fullName} onChangeText={setFullName} />
        <Textbox
          label={t('Email Address')}
          placeholder={t('Email Address')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
        />
        <Textbox label={t('Mobile')} placeholder={t('Mobile')} value={phone} onChangeText={v => setPhone(sanitizeMobile(v))} keyboardType="phone-pad" maxLength={MOBILE_MAX_LENGTH} />

        <View style={styles.btnWrap}>
          <Buttonyellow
            title={savingProfile ? t('Saving...') : t('Save Changes')}
            onPress={onSave}
            disabled={savingProfile}
          />
        </View>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>{t('Keep your account secure')}</Text>
        <Text style={styles.sectionDesc}>{t('Password Hint')}</Text>

        <Textbox label={t('New Password')} placeholder={t('New Password')} value={newPassword} onChangeText={setNewPassword} secureTextEntry />
        <Textbox
          label={t('Confirm Password')}
          placeholder={t('Confirm Password')}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />

        <View style={styles.btnWrap}>
          <Buttonyellow
            title={updatingPassword ? t('Updating...') : t('Update Password')}
            onPress={onUpdatePassword}
            disabled={updatingPassword}
          />
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

export default Account;

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
    paddingBottom: hp(4),
  },
  subTitle: {
    fontSize: fp(1.3),
    fontWeight: '700',
    color: '#111118',
    marginBottom: hp(1.6),
  },
  avatarWrap: {
    marginBottom: hp(1.2),
  },
  avatarCircle: {
    width: wp(22),
    height: wp(22),
    borderRadius: wp(11),
    backgroundColor: '#F3F4F8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#E9E8FF',
  },
  avatarClip: {
    width: '100%',
    height: '100%',
    borderRadius: wp(11),
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  avatarOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhotoText: {
    marginTop: hp(0.8),
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#3F2E93',
  },
  avatarIcon: {
    width: wp(9),
    height: wp(9),
    resizeMode: 'contain',
    tintColor: '#111118',
  },
  editBadge: {
    position: 'absolute',
    right: -wp(1),
    top: -wp(1),
    width: wp(6.5),
    height: wp(6.5),
    borderRadius: wp(3.25),
    backgroundColor: '#2C5BFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  editText: {
    color: '#FFFFFF',
    fontSize: fp(1.5),
    fontWeight: '900',
    marginTop: -hp(0.2),
  },
  btnWrap: {
    marginTop: hp(2.2),
  },
  divider: {
    height: 1,
    backgroundColor: '#E6E8F0',
    marginVertical: hp(2.2),
  },
  sectionTitle: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111118',
  },
  sectionDesc: {
    marginTop: hp(0.7),
    fontSize: fp(1.2),
    fontWeight: '500',
    color: '#6C6C7A',
  },
  pressed: {
    opacity: 0.8,
  },
});
