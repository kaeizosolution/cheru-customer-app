import {useState} from 'react';
import {Alert, Platform, ToastAndroid} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {useTranslation} from 'react-i18next';
import {APIURL} from './Constants';
import {getAccessToken} from './Auth';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const showToast = msg => {
  if (Platform.OS === 'android') {
    ToastAndroid.show(msg, ToastAndroid.SHORT);
  } else {
    Alert.alert(msg);
  }
};

/**
 * Pick (camera / gallery) and upload the customer's profile photo.
 * Backend: POST /api/v1/profile/update, multipart field "uploadPhoto" (jpg/jpeg/png/webp),
 * responds with data.customer (user_img is the new full URL).
 *
 * onUpdated(customer | null) runs after a successful upload; null means the
 * response had no customer, so the caller should reload the profile.
 * onAuthMissing() runs when there is no access token.
 */
export const useProfilePhoto = ({onUpdated, onAuthMissing} = {}) => {
  const {t} = useTranslation();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const uploadPhoto = async asset => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      onAuthMissing?.();
      return;
    }
    if (asset?.fileSize && asset.fileSize > MAX_PHOTO_BYTES) {
      showToast(t('Photo is too large. Please choose a smaller one'));
      return;
    }

    const type = String(asset?.type || 'image/jpeg').toLowerCase();
    const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg';
    const body = new FormData();
    body.append('uploadPhoto', {
      uri: asset.uri,
      name: asset.fileName || `profile_${Date.now()}.${ext}`,
      type,
    });

    try {
      setUploadingPhoto(true);
      // No Content-Type header: fetch sets multipart/form-data with the boundary itself
      const res = await fetch(`${APIURL}/api/v1/profile/update`, {
        method: 'POST',
        headers: {Accept: 'application/json', Authorization: `Bearer ${token}`},
        body,
      });
      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const errors = json?.errors;
        const msg =
          (Array.isArray(errors) && errors.length ? String(errors[0]) : '') ||
          t('Failed to update profile photo');
        showToast(msg);
        return;
      }
      onUpdated?.(json?.data?.customer || null);
      showToast(t('Profile photo updated'));
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const pickPhoto = async fromCamera => {
    const options = {
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 800, // plenty for an avatar and keeps the upload small
      maxHeight: 800,
      selectionLimit: 1,
      saveToPhotos: false,
    };
    try {
      const result = fromCamera ? await launchCamera(options) : await launchImageLibrary(options);
      if (result?.didCancel) {
        return;
      }
      if (result?.errorCode) {
        showToast(
          result.errorCode === 'camera_unavailable'
            ? t('Camera is not available on this device')
            : result.errorMessage || t('Failed to pick image'),
        );
        return;
      }
      const asset = result?.assets?.[0];
      if (asset?.uri) {
        uploadPhoto(asset);
      }
    } catch (e) {
      showToast(t('Failed to pick image'));
    }
  };

  const choosePhoto = () => {
    if (uploadingPhoto) {
      return;
    }
    Alert.alert(t('Profile Photo'), t('Change your profile photo'), [
      {text: t('Take Photo'), onPress: () => pickPhoto(true)},
      {text: t('Choose from Gallery'), onPress: () => pickPhoto(false)},
      {text: t('Cancel'), style: 'cancel'},
    ]);
  };

  return {uploadingPhoto, choosePhoto};
};

export default useProfilePhoto;
