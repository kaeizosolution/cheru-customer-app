import AsyncStorage from '@react-native-async-storage/async-storage';

let accessToken = '';

const TOKEN_KEY = 'access_token';

export const setAccessToken = async token => {
  accessToken = token || '';
  try {
    if (token) {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch (e) {
    console.error('Error saving token to AsyncStorage:', e);
  }
};

export const getAccessToken = async () => {
  if (accessToken) {
    return accessToken;
  }
  try {
    const savedToken = await AsyncStorage.getItem(TOKEN_KEY);
    if (savedToken) {
      accessToken = savedToken;
      return savedToken;
    }
  } catch (e) {
    console.error('Error reading token from AsyncStorage:', e);
  }
  return accessToken;
};

export const clearAccessToken = async () => {
  accessToken = '';
  try {
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch (e) {
    console.error('Error clearing token from AsyncStorage:', e);
  }
};
