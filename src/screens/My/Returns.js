import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';
import {translateStatus} from '../../helpers/Status';

const Returns = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const [loading, setLoading] = useState(false);
  const [apiReturns, setApiReturns] = useState([]);
  const [visibleCount, setVisibleCount] = useState(15);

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

  const loadReturns = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${APIURL}/api/v1/Returns`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json;
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load returns');
        showToast(msg);
        return;
      }

      let list = [];
      if (Array.isArray(json)) {
        list = json;
      } else if (json && typeof json === 'object') {
        const d = json.data;
        if (Array.isArray(d)) {
          list = d;
        } else if (d && typeof d === 'object') {
          if (Array.isArray(d.returns)) {
            list = d.returns;
          } else if (Array.isArray(d.data)) {
            list = d.data;
          } else if (Array.isArray(d.list)) {
            list = d.list;
          } else {
            // Find any array inside d
            const foundArrayKey = Object.keys(d).find(k => Array.isArray(d[k]));
            if (foundArrayKey) {
              list = d[foundArrayKey];
            }
          }
        } else if (Array.isArray(json.returns)) {
          list = json.returns;
        } else {
          // Find any array inside root json
          const foundArrayKey = Object.keys(json).find(k => Array.isArray(json[k]));
          if (foundArrayKey) {
            list = json[foundArrayKey];
          }
        }
      }

      setApiReturns(Array.isArray(list) ? list : []);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReturns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  const statusStyles = status => {
    const s = String(status || '').trim().toLowerCase();
    if (!s || s === 'pending') {
      return {bg: '#FFF3E0', fg: '#E67E22', label: t('Status pending')};
    }
    if (s === 'approved' || s === 'completed' || s === 'success') {
      return {bg: '#E7F7EF', fg: '#1E7A49', label: t('Status approved')};
    }
    if (s === 'rejected' || s === 'declined') {
      return {bg: '#FFE8E8', fg: '#D93025', label: t('Status rejected')};
    }
    return {bg: '#E6F0FF', fg: '#2D6CDF', label: (translateStatus(t, status) || '').toUpperCase()};
  };

  const visibleReturns = useMemo(() => {
    return apiReturns.slice(0, Math.max(0, Number(visibleCount) || 0));
  }, [apiReturns, visibleCount]);

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={t('My Returns')} onBack={onBack} />

      <View style={styles.content}>
        <Text style={styles.desc}>{t('Returns Desc')}</Text>

        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {loading && apiReturns.length === 0 ? (
            <ActivityIndicator size="small" color="#3F2E93" style={styles.loader} />
          ) : visibleReturns.length ? (
            visibleReturns.map((item, idx) => {
              const returnId = item?.return_id ?? idx;
              const orderId = item?.order_id ?? '-';
              const date = item?.created_at ?? '-';
              const reason = item?.reason ?? '-';
              const productName = item?.product?.name ?? t('Unknown Product');
              const statusInfo = statusStyles(item?.status || item?.refund_status);

              return (
                <View key={String(returnId)} style={styles.returnRow}>
                  <View style={styles.left}>
                    <Text style={styles.returnCode}>{t('Return Number', {id: returnId})}</Text>

                    <Text style={styles.meta}>
                      {t('Order ID')} <Text style={styles.metaBold}>{`#${orderId}`}</Text>
                    </Text>

                    <Text style={styles.meta} numberOfLines={2}>
                      {t('Product')} <Text style={styles.metaBold}>{productName}</Text>
                    </Text>

                    <Text style={styles.meta}>
                      {t('Reason')} <Text style={styles.metaBold}>{reason}</Text>
                    </Text>

                    <Text style={styles.meta}>
                      {t('Date')} <Text style={styles.metaBold}>{date}</Text>
                    </Text>

                    <View style={styles.statusRow}>
                      <Text style={styles.statusLabel}>{t('Status')}</Text>
                      <View style={[styles.statusPill, {backgroundColor: statusInfo.bg}]}>
                        <Text style={[styles.statusText, {color: statusInfo.fg}]}>{statusInfo.label}</Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyText}>{t('No returns found')}</Text>
          )}

          {apiReturns.length > visibleCount ? (
            <View style={styles.loadMoreWrap}>
              <Pressable
                disabled={loading}
                onPress={() => setVisibleCount(v => Number(v || 0) + 15)}
                style={({pressed}) => [styles.loadMoreBtn, pressed && styles.pressedBtn, loading && styles.disabled]}>
                <Text style={styles.loadMoreText}>{t('Load More')}</Text>
                <Text style={styles.loadMoreArrow}>→</Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </View>
    </ScreenWrapper>
  );
};

export default Returns;

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: wp(6),
    paddingTop: hp(1.8),
  },
  desc: {
    fontSize: fp(1.35),
    fontWeight: '600',
    color: '#111118',
    marginBottom: hp(1.6),
  },
  list: {
    flex: 1,
    paddingTop: hp(1.2),
  },
  returnRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: hp(1.6),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  left: {
    flex: 1,
  },
  returnCode: {
    fontSize: fp(1.4),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.6),
  },
  meta: {
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#6C6C7A',
    marginBottom: hp(0.3),
  },
  metaBold: {
    color: '#111118',
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp(0.6),
  },
  statusLabel: {
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#6C6C7A',
    marginRight: wp(2),
  },
  statusPill: {
    borderRadius: wp(4),
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.3),
  },
  statusText: {
    fontSize: fp(1.0),
    fontWeight: '800',
  },
  pressedBtn: {
    opacity: 0.9,
  },
  loadMoreWrap: {
    alignItems: 'center',
    paddingTop: hp(2.2),
    paddingBottom: hp(2),
  },
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(5),
    paddingVertical: hp(1),
    width: wp(62),
  },
  loadMoreText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#443297',
  },
  loadMoreArrow: {
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#443297',
    marginTop: -hp(0.2),
  },
  emptyText: {
    paddingVertical: hp(2.2),
    textAlign: 'center',
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  loader: {
    paddingVertical: hp(4),
  },
  disabled: {
    opacity: 0.5,
  },
});