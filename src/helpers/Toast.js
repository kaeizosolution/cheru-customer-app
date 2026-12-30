import {Alert, Platform, ToastAndroid} from 'react-native';

// Short, non-blocking message. Android shows a native toast; iOS has no toast API,
// so it falls back to a plain alert there.
export const showToast = (msg, long = false) => {
  if (msg == null || msg === '') {
    return;
  }
  if (Platform.OS === 'android') {
    ToastAndroid.show(String(msg), long ? ToastAndroid.LONG : ToastAndroid.SHORT);
  } else {
    Alert.alert('', String(msg));
  }
};
