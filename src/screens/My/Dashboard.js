import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import {useCurrency} from '../../context/CurrencyContext';
import {translateStatus} from '../../helpers/Status';

const Dashboard = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const {formatPrice} = useCurrency();
  const [loading, setLoading] = useState(false);
  const [apiStats, setApiStats] = useState(null);
  const [apiOrders, setApiOrders] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailOrderId, setDetailOrderId] = useState(null);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const formatMoney = v => {
    if (v == null || v === '') {
      return '-';
    }
    return formatPrice(v, {fallback: String(v)});
  };

  const openOrderDetail = async orderId => {
    const normalizedId = String(orderId ?? '').trim();
    const numericId = Number(normalizedId);
    if (!normalizedId || !Number.isFinite(numericId) || numericId <= 0) {
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;

    setDetailOrderId(String(numericId));
    setDetailVisible(true);
    setDetailLoading(true);
    setDetailData(null);

    try {
      const body = new FormData();
      body.append('order_id', String(numericId));

      const res = await fetch(`${APIURL}/api/v1/Orders/detail`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: authValue,
          token: String(token),
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok =
        res.ok &&
        json &&
        (Number(json.status) === 1 || json.status === true || json.success === true);

      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load order detail');
        showToast(msg);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      setDetailData(data || null);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetailVisible(false);
    setDetailData(null);
    setDetailOrderId(null);
    setDetailLoading(false);
  };

  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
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
      setLoading(true);
      const res = await fetch(`${APIURL}/api/v1/profile`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok =
        res.ok &&
        json &&
        (Number(json.status) === 1 || json.status === true || json.success === true);

      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load dashboard');
        showToast(msg);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const statsPayload = data?.stats ?? json?.data?.stats ?? json?.data?.data?.stats;
      const recentOrdersPayload = data?.recent_orders ?? json?.data?.recent_orders ?? json?.data?.data?.recent_orders;
      setApiStats(statsPayload || null);
      setApiOrders(Array.isArray(recentOrdersPayload) ? recentOrdersPayload : []);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  const stats = useMemo(() => {
    return [
      {key: 'TotalOrders', label: t('Total Orders'), value: String(apiStats?.total_orders ?? 0)},
      {key: 'InProgress', label: t('In Progress'), value: String(apiStats?.orders_in_progress ?? 0)},
      {key: 'Delivered', label: t('Delivered'), value: String(apiStats?.orders_delivered ?? 0)},
      {key: 'Wishlist', label: t('Wishlist Items'), value: String(apiStats?.total_wishlist ?? 0)},
    ];
  }, [apiStats, t]);

  const orders = useMemo(() => {
    if (!Array.isArray(apiOrders)) {
      return [];
    }

    return apiOrders.map((o, idx) => {
      const orderId = o?.order_id ?? o?.id;
      const code = o?.order_no || o?.code || (o?.id ? t('Order Number', {id: o.id}) : t('Order Number', {id: idx + 1}));
      const date = o?.order_date || o?.date || o?.created_at || '-';
      const items = o?.items ? t('Items Count', {n: o.items}) : o?.items_count ? t('Items Count', {n: o.items_count}) : '-';
      const total =
        o?.final_amount != null
          ? formatPrice(o.final_amount, {fallback: String(o.final_amount)})
          : o?.total != null
            ? formatPrice(o.total, {fallback: String(o.total)})
            : o?.amount != null
              ? formatPrice(o.amount, {fallback: String(o.amount)})
              : '-';
      const status = o?.order_status || o?.status || 'Confirmed';
      return {
        id: orderId != null ? String(orderId) : String(idx),
        code,
        date,
        items,
        total,
        status,
        statusLabel: translateStatus(t, status),
      };
    });
  }, [apiOrders, t, formatPrice]);

  const statusStyles = status => {
    switch (status) {
      case 'Confirmed':
        return {bg: '#E7F7EF', fg: '#1E7A49'};
      case 'Shipped':
        return {bg: '#E9E8FF', fg: '#443297'};
      case 'Delivered':
        return {bg: '#E9EDF2', fg: '#111118'};
      default:
        return {bg: '#F3F4F8', fg: '#111118'};
    }
  };

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#3F2E93" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={t('My Dashboard')} onBack={onBack} />

      <Modal
        visible={detailVisible}
        transparent
        animationType="slide"
        onRequestClose={closeDetail}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('Order Details')}</Text>
              <Pressable onPress={closeDetail} hitSlop={10} style={({pressed}) => [styles.modalClose, pressed && styles.pressed]}>
                <Text style={styles.modalCloseTxt}>×</Text>
              </Pressable>
            </View>

            {detailLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="small" color="#3F2E93" />
                <Text style={styles.modalLoadingTxt}>{t('Loading...')}</Text>
              </View>
            ) : detailData ? (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalBody}>
                <View style={styles.blockCard}>
                  <View style={styles.blockRow}>
                    <View style={styles.blockCol}>
                      <Text style={styles.blockLabel}>{t('Order ID').toUpperCase()}</Text>
                      <Text style={styles.blockValue}>{String(detailData?.order?.order_number ?? detailData?.order?.order_id ?? detailOrderId ?? '-')}</Text>
                    </View>
                    <View style={[styles.blockCol, styles.blockColRight]}>
                      <Text style={styles.blockLabel}>{t('Order Date').toUpperCase()}</Text>
                      <Text style={styles.blockValue}>{String(detailData?.order?.order_date ?? '-')}</Text>
                    </View>
                  </View>

                  <View style={[styles.blockRow, {marginTop: hp(1.6)}]}>
                    <View style={styles.blockCol}>
                      <Text style={styles.blockLabel}>{t('Order Amount').toUpperCase()}</Text>
                      <Text style={styles.blockValue}>{formatMoney(detailData?.order?.final_amount ?? detailData?.order?.total_amount)}</Text>
                    </View>
                    <View style={[styles.blockCol, styles.blockColRight]}>
                      <Text style={styles.blockLabel}>{t('Payment Method').toUpperCase()}</Text>
                      <Text style={styles.blockValue}>{String(detailData?.order?.payment_method ?? '-')}</Text>
                    </View>
                  </View>

                  <View style={[styles.blockRow, {marginTop: hp(1.6)}]}>
                    <View style={styles.blockCol}>
                      <Text style={styles.blockLabel}>{t('Payment Status').toUpperCase()}</Text>
                      <Text style={styles.blockValue}>{(translateStatus(t, detailData?.order?.payment_status) || '-').toUpperCase()}</Text>
                    </View>
                    <View style={[styles.blockCol, styles.blockColRight]}>
                      <Text style={styles.blockLabel}>{t('Order Status').toUpperCase()}</Text>
                      <Text
                        style={[
                          styles.blockValue,
                          String(detailData?.order?.order_status ?? '')
                            .trim()
                            .toLowerCase()
                            .includes('pen')
                            ? styles.blockValueRed
                            : null,
                        ]}>
                        {(translateStatus(t, detailData?.order?.order_status) || '-').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.blockCard}>
                  <Text style={styles.blockSectionTitle}>{t('Order Items')}</Text>
                  {(Array.isArray(detailData?.items) ? detailData.items : []).length ? (
                    (detailData.items || []).map((it, idx) => (
                      <View key={String(it?.order_item_id ?? idx)} style={[styles.itemRow, idx === 0 ? {marginTop: hp(1.2)} : null]}>
                        <View style={styles.itemLeft}>
                          <Text style={styles.itemName} numberOfLines={2}>{String(it?.name ?? '-')}</Text>
                          <Text style={styles.itemMeta}>{t('Qty Price', {qty: it?.quantity ?? '-', price: formatMoney(it?.price)})}</Text>
                        </View>
                        <Text style={styles.itemSubtotal}>{formatMoney(it?.subtotal)}</Text>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.emptyBlockText}>{t('No items')}</Text>
                  )}
                </View>

                <View style={styles.blockCard}>
                  <Text style={styles.blockSectionTitle}>{t('Shipping Address')}</Text>
                  {detailData?.shipping_address ? (
                    <View style={{marginTop: hp(1.2)}}>
                      <Text style={styles.addrName}>{String(detailData?.shipping_address?.fullname ?? '-')}</Text>
                      <Text style={styles.addrLine}>{String(detailData?.shipping_address?.mobile ?? '')}</Text>
                      <Text style={styles.addrLine}>{String(detailData?.shipping_address?.address_1 ?? '')}</Text>
                      {detailData?.shipping_address?.address_2 ? (
                        <Text style={styles.addrLine}>{String(detailData?.shipping_address?.address_2)}</Text>
                      ) : null}
                      <Text style={styles.addrLine}>{`${String(detailData?.shipping_address?.city ?? '')}${detailData?.shipping_address?.state ? `, ${String(detailData?.shipping_address?.state)}` : ''}${detailData?.shipping_address?.pincode ? ` - ${String(detailData?.shipping_address?.pincode)}` : ''}`}</Text>
                    </View>
                  ) : (
                    <Text style={styles.emptyBlockText}>{t('No shipping address')}</Text>
                  )}
                </View>
              </ScrollView>
            ) : (
              <View style={styles.modalLoading}>
                <Text style={styles.modalLoadingTxt}>{t('No details found')}</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <View style={styles.content}>
        <Text style={styles.desc}>
          {t('Dashboard Desc')}
        </Text>

        <View style={styles.statsGrid}>
          {stats.map(s => (
            <View key={s.key} style={styles.statCard}>
              <Text style={styles.statLabel}>{s.label}</Text>
              <Text style={styles.statValue}>{s.value}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{loading ? t('Loading...') : t('Recent Orders')}</Text>

        <ScrollView
          style={styles.ordersScroll}
          contentContainerStyle={styles.ordersContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.ordersWrap}>
            {orders.length ? (
              orders.map(o => {
                const st = statusStyles(o.status);
                return (
                  <View key={o.id} style={styles.orderRow}>
                    <View style={styles.orderLeft}>
                      <Text style={styles.orderCode}>{o.code}</Text>
                      <Text style={styles.orderMeta}>{t('Placed On', {date: o.date})}</Text>
                      <Text style={styles.orderMeta}>
                        {o.items}  |  {o.total}
                      </Text>

                      <View style={styles.statusRow}>
                        <Text style={styles.statusLabel}>{t('Status')}</Text>
                        <View style={[styles.statusPill, {backgroundColor: st.bg}]}>
                          <Text style={[styles.statusText, {color: st.fg}]}>{o.statusLabel}</Text>
                        </View>
                      </View>
                    </View>

                    <Pressable
                      onPress={() => openOrderDetail(o.id)}
                      style={({pressed}) => [
                        styles.detailsBtn,
                        pressed && styles.pressed,
                      ]}>
                      <Text style={styles.detailsText}>{t('View Details')}</Text>
                    </Pressable>
                  </View>
                );
              })
            ) : (
              <Text style={styles.emptyText}>{loading ? '' : t('No recent orders')}</Text>
            )}
          </View>
        </ScrollView>
      </View>

      <Pressable
        onPress={() => navigation?.navigate?.('Order')}
        style={({pressed}) => [styles.bottomBtn, pressed && styles.pressedBottom]}>
        <Text style={styles.bottomBtnText}>{t('View All Orders')}</Text>
      </Pressable>
    </ScreenWrapper>
  );
};

export default Dashboard;

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: wp(6),
    borderTopRightRadius: wp(6),
    paddingTop: hp(1.4),
    paddingBottom: hp(2),
    maxHeight: hp(80),
  },
  modalHeader: {
    paddingHorizontal: wp(6),
    paddingBottom: hp(1.2),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  modalTitle: {
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#111118',
  },
  modalClose: {
    width: hp(4),
    height: hp(4),
    borderRadius: hp(2),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F8',
  },
  modalCloseTxt: {
    fontSize: fp(2.6),
    fontWeight: '700',
    color: '#111118',
    marginTop: -2,
  },
  modalBody: {
    paddingHorizontal: wp(6),
    paddingTop: hp(1.6),
    paddingBottom: hp(2),
    rowGap: hp(1.6),
  },
  modalLoading: {
    paddingHorizontal: wp(6),
    paddingVertical: hp(3),
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: hp(1.2),
  },
  modalLoadingTxt: {
    fontSize: fp(1.45),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  blockCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(4),
    padding: wp(4),
    borderWidth: 1,
    borderColor: '#E6E8F0',
  },
  blockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  blockCol: {
    width: '48%',
  },
  blockColRight: {
    alignItems: 'flex-end',
  },
  blockLabel: {
    fontSize: fp(1.15),
    fontWeight: '800',
    color: '#9B9BAB',
  },
  blockValue: {
    marginTop: hp(0.6),
    fontSize: fp(1.7),
    fontWeight: '900',
    color: '#111118',
  },
  blockValueGreen: {
    color: '#1E7A49',
  },
  blockValueOrange: {
    color: '#D47A1C',
  },
  blockValueRed: {
    color: '#D93025',
  },
  blockSectionTitle: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
  },
  emptyBlockText: {
    marginTop: hp(1),
    fontSize: fp(1.35),
    color: '#6C6C7A',
    fontWeight: '600',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: hp(1.1),
    borderTopWidth: 1,
    borderTopColor: '#E6E8F0',
  },
  itemLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  itemName: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#111118',
  },
  itemMeta: {
    marginTop: hp(0.5),
    fontSize: fp(1.2),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  itemSubtotal: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111118',
  },
  addrName: {
    fontSize: fp(1.4),
    fontWeight: '900',
    color: '#111118',
  },
  addrLine: {
    marginTop: hp(0.5),
    fontSize: fp(1.3),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  content: {
    flex: 1,
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
  },
  ordersScroll: {
    flex: 1,
  },
  ordersContent: {
    paddingBottom: hp(2),
  },
  desc: {
    fontSize: fp(1.55),
    color: '#6C6C7A',
    fontWeight: '500',
    lineHeight: fp(2.3),
    marginBottom: hp(2),
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: hp(1.4),
    marginBottom: hp(2.5),
  },
  statCard: {
    width: '48%',
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(3),
    paddingVertical: hp(1.6),
    paddingHorizontal: wp(4),
    backgroundColor: '#FFFFFF',
  },
  statLabel: {
    fontSize: fp(1.45),
    fontWeight: '600',
    color: '#111118',
  },
  statValue: {
    marginTop: hp(0.8),
    fontSize: fp(1.9),
    fontWeight: '900',
    color: '#111118',
  },
  sectionTitle: {
    fontSize: fp(1.75),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(1.5),
  },
  ordersWrap: {
    borderTopWidth: 1,
    borderTopColor: '#E6E8F0',
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: hp(1.6),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  orderLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  orderCode: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
  },
  orderMeta: {
    marginTop: hp(0.4),
    fontSize: fp(1.35),
    fontWeight: '500',
    color: '#6C6C7A',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp(0.8),
  },
  statusLabel: {
    fontSize: fp(1.25),
    color: '#6C6C7A',
    fontWeight: '600',
    marginRight: wp(2),
  },
  statusPill: {
    borderRadius: wp(4),
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.4),
  },
  statusText: {
    fontSize: fp(1.2),
    fontWeight: '700',
  },
  detailsBtn: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(4),
    paddingHorizontal: wp(3.5),
    paddingVertical: hp(0.7),
  },
  detailsText: {
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#443297',
  },
  pressed: {
    opacity: 0.8,
  },
  bottomBtn: {
    height: hp(6),
    backgroundColor: '#3F2E93',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressedBottom: {
    opacity: 0.92,
  },
  bottomBtnText: {
    color: '#FFFFFF',
    fontSize: fp(1.7),
    fontWeight: '800',
  },
  emptyText: {
    paddingVertical: hp(2),
    fontSize: fp(1.35),
    fontWeight: '700',
    color: '#6C6C7A',
    textAlign: 'center',
  },
});
