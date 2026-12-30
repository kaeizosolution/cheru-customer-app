import React, {useEffect, useMemo, useState} from 'react';
import {Alert, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';
import {translateStatus} from '../../helpers/Status';

const Ordercomplete = ({navigation, route}) => {
  const {t, i18n} = useTranslation();
  const {formatPrice} = useCurrency();
  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const steps = useMemo(() => ['Address', 'Payment', 'Order Complete'], []);
  const [activeStep] = useState('Order Complete');

  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [shippingAddress, setShippingAddress] = useState(null);
  const [items, setItems] = useState([]);

  const parseMoney = v => {
    if (v == null) {
      return 0;
    }
    if (typeof v === 'number') {
      return Number.isFinite(v) ? v : 0;
    }
    const s = String(v);
    const cleaned = s.replace(/[^0-9.\-]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  };

  const orderIdParam = route?.params?.order_id ?? route?.params?.orderId;

  const loadOrderDetail = async () => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    if (!token) {
      setOrder(null);
      setShippingAddress(null);
      setItems([]);
      return;
    }

    try {
      setLoading(true);
      const body = new FormData();
      if (orderIdParam != null) {
        body.append('order_id', String(orderIdParam));
      }
      const res = await fetch(`${APIURL}/api/v1/Orders/detail`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(authValue ? {Authorization: authValue} : null),
          ...(token ? {token: String(token)} : null),
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load order details');
        Alert.alert(t('Order'), String(msg));
        setOrder(null);
        setShippingAddress(null);
        setItems([]);
        return;
      }

      const payload = json?.data ?? json ?? null;
      const orderPayload = payload?.order ?? payload?.orders ?? null;
      const resolvedOrder = Array.isArray(orderPayload) ? orderPayload[0] : orderPayload;
      setOrder(resolvedOrder || null);

      const customerPayload = payload?.customer ?? payload?.customer_detail ?? payload?.user ?? null;
      setCustomer(customerPayload || null);

      const shippingPayload = payload?.shipping_address ?? payload?.shippingAddress ?? payload?.shipping_addresses;
      setShippingAddress(shippingPayload || null);

      const itemsPayload = payload?.items ?? payload?.order_items ?? payload?.orderItems ?? [];
      setItems(Array.isArray(itemsPayload) ? itemsPayload : []);
    } catch (e) {
      setOrder(null);
      setShippingAddress(null);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrderDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderIdParam, i18n.language]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      loadOrderDetail();
    });
    return () => {
      if (typeof unsub === 'function') {
        unsub();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  const ui = useMemo(() => {
    const idRaw = order?.order_number ?? order?.order_id ?? order?.id;
    const orderIdText = idRaw != null ? `#${String(idRaw)}` : '-';
    const orderDateText = order?.order_date ?? order?.created_at ?? order?.date ?? '-';

    const paymentMethodText = order?.payment_method ? t('Paid Via', {method: String(order.payment_method)}) : '-';
    const paymentStatusText = translateStatus(t, order?.payment_status ?? order?.paymentMethod) || '-';

    const email = customer?.email ?? '';
    const mobile = customer?.mobile ?? '';
    const contactValue = [email, mobile].filter(Boolean).join('\n') || '-';

    const fullName = shippingAddress?.fullname ?? shippingAddress?.name ?? '-';
    const addr1 = [shippingAddress?.address, shippingAddress?.address_1, shippingAddress?.address_2]
      .filter(Boolean)
      .join(', ');
    const addr2Parts = [shippingAddress?.city, shippingAddress?.state].filter(Boolean);
    const postcode = shippingAddress?.postcode ? ` - ${shippingAddress.postcode}` : '';
    const addr2 = addr2Parts.length ? `${addr2Parts.join(', ')}${postcode}` : postcode ? postcode.replace(' - ', '') : '-';
    const phoneText = t('Phone Label', {phone: shippingAddress?.mobile || mobile || '-'});
    const addrTag = shippingAddress?.address_type ?? t('Delivery Address');

    return {
      orderIdText,
      orderDateText,
      paymentMethodText,
      paymentStatusText,
      contactValue,
      addrTag,
      fullName,
      addr1: addr1 || '-',
      addr2,
      phoneText,
      subtotal: parseMoney(order?.total_amount ?? 0),
      shipping: parseMoney(order?.shipping_amount ?? 0),
      finalTotal: parseMoney(order?.final_amount ?? 0),
    };
  }, [order, shippingAddress, customer, t]);

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={t('Payment')} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.stepper}>
          {steps.map((s, idx) => {
            const isActive = s === activeStep;
            return (
              <View key={s} style={styles.stepWrap}>
                <Text style={[styles.stepText, isActive && styles.stepTextActive]}>{t(s)}</Text>
                {idx < steps.length - 1 ? <Text style={styles.stepSep}>›</Text> : null}
              </View>
            );
          })}
        </View>

        <View style={styles.badgeWrap}>
          <View style={styles.badgeOuter}>
            <View style={styles.badgeInner}>
              <Text style={styles.badgeTick}>✓</Text>
            </View>
          </View>
        </View>

        <Text style={styles.thankTitle}>{t('Thank You Title')}</Text>
        <Text style={styles.thankDesc}>
          {t('Thank You Desc')}
        </Text>

        <View style={styles.twoColRow}>
          <View style={styles.smallCard}>
            <Text style={styles.smallLabel}>{t('Order ID')}</Text>
            <Text style={styles.smallValue}>{ui.orderIdText}</Text>
          </View>
          <View style={styles.smallCard}>
            <Text style={styles.smallLabel}>{t('Order Date')}</Text>
            <Text style={styles.smallValue}>{ui.orderDateText}</Text>
          </View>
        </View>

        <View style={styles.twoColRow}>
          <View style={styles.smallCard}>
            <Text style={styles.smallLabel}>{t('Payment Method')}</Text>
            <Text style={styles.smallValue}>{ui.paymentMethodText}</Text>
          </View>
          <View style={styles.smallCard}>
            <Text style={styles.smallLabel}>{t('Payment Status')}</Text>
            <Text style={styles.smallValue}>{ui.paymentStatusText}</Text>
          </View>
        </View>

        <View style={styles.blockCard}>
          <Text style={styles.blockTitle}>{t('Phone & Email')}</Text>
          <Text style={styles.blockValue}>{ui.contactValue}</Text>
        </View>

        <View style={[styles.blockCard, styles.blockHighlight]}>
          <Text style={styles.blockTitle}>{t('Delivery Address')}</Text>

          {!shippingAddress ? (
            <Text style={styles.addrLine}>{loading ? t('Loading address...') : t('Delivery address not found')}</Text>
          ) : (
            <>
              <Text style={styles.addrTag}>{ui.addrTag}</Text>
              <Text style={styles.addrPerson}>{ui.fullName}</Text>
              <Text style={styles.addrLine}>{ui.addr1}</Text>
              <Text style={styles.addrLine}>{ui.addr2}</Text>
              <Text style={styles.addrLine}>{ui.phoneText}</Text>
            </>
          )}
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('Order Summary')}</Text>

          {!items.length ? (
            <Text style={styles.summaryEmptyText}>{loading ? t('Loading...') : t('No items found')}</Text>
          ) : null}

          {items.map((it, idx) => {
            const name = it?.name ?? it?.product_name ?? '-';
            const qty = Number(it?.quantity ?? it?.qty ?? 0) || 0;
            const subtotal = it?.subtotal ?? it?.line_subtotal ?? it?.total ?? '';
            return (
              <View key={String(it?.order_item_id ?? it?.id ?? idx)} style={styles.summaryRow}>
                <Text style={styles.summaryItem} numberOfLines={1}>
                  {String(name)}{qty ? ` x ${qty}` : ''}
                </Text>
                <Text style={styles.summaryPrice}>{formatPrice(subtotal, {fallback: '-'})}</Text>
              </View>
            );
          })}

          <View style={styles.summaryDivider} />

          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>{t('Sub Total')}</Text>
            <Text style={styles.totalValue}>{formatPrice(ui.subtotal)}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>{t('Shipping')}</Text>
            <Text style={styles.totalValue}>{formatPrice(ui.shipping)}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>{t('Total')}</Text>
            <Text style={styles.totalValue}>{formatPrice(ui.finalTotal)}</Text>
          </View>
        </View>

        <View style={styles.bottomRow}>
          <Pressable
            onPress={() => navigation?.navigate?.('Home')}
            style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
            <Text style={styles.outlineText}>{t('Continue Shopping')}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

export default Ordercomplete;

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: wp(6),
    paddingTop: hp(1.6),
    paddingBottom: hp(2.2),
  },
  pressedBtn: {
    opacity: 0.9,
  },

  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp(1.2),
  },
  stepWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepText: {
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#9B9BAB',
  },
  stepTextActive: {
    color: '#443297',
    textDecorationLine: 'underline',
  },
  stepSep: {
    marginHorizontal: wp(3.5),
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#9B9BAB',
    marginTop: -hp(0.1),
  },

  badgeWrap: {
    alignItems: 'center',
    marginTop: hp(1.2),
    marginBottom: hp(1.2),
  },
  badgeOuter: {
    width: wp(18),
    height: wp(18),
    borderRadius: wp(9),
    borderWidth: 2,
    borderColor: '#111118',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  badgeInner: {
    width: wp(11),
    height: wp(11),
    borderRadius: wp(5.5),
    backgroundColor: '#E9F9EF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#39B66A',
  },
  badgeTick: {
    color: '#39B66A',
    fontSize: fp(2.4),
    fontWeight: '900',
    marginTop: -hp(0.2),
  },

  thankTitle: {
    textAlign: 'center',
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
    marginTop: hp(0.2),
  },
  thankDesc: {
    textAlign: 'center',
    fontSize: fp(1.2),
    fontWeight: '600',
    color: '#6C6C7A',
    marginTop: hp(0.8),
    marginBottom: hp(1.4),
    lineHeight: fp(1.55),
    paddingHorizontal: wp(2),
  },

  twoColRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: wp(3),
    marginBottom: hp(1.1),
  },
  smallCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(2.5),
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.2),
  },
  smallLabel: {
    fontSize: fp(1.15),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  smallValue: {
    marginTop: hp(0.4),
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111118',
  },

  blockCard: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(2.5),
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.3),
    marginBottom: hp(1.1),
  },
  blockHighlight: {
    backgroundColor: '#FFF4D8',
  },
  blockTitle: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.8),
  },
  blockValue: {
    fontSize: fp(1.2),
    fontWeight: '600',
    color: '#111118',
    lineHeight: fp(1.55),
  },
  blockDivider: {
    height: 1,
    backgroundColor: '#E6E8F0',
    marginVertical: hp(1.2),
  },

  addrTag: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.4),
  },
  addrPerson: {
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.6),
  },
  addrLine: {
    fontSize: fp(1.2),
    fontWeight: '600',
    color: '#111118',
    marginBottom: hp(0.35),
  },

  summaryCard: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(3),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.8),
    backgroundColor: '#FFFFFF',
    marginBottom: hp(2),
  },
  summaryTitle: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(1.4),
  },
  summaryEmptyText: {
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#6C6C7A',
    paddingBottom: hp(1),
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(0.9),
  },
  summaryItem: {
    flex: 1,
    paddingRight: wp(3),
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#111118',
  },
  summaryPrice: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#E6E8F0',
    marginVertical: hp(1.2),
  },
  totalLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(0.7),
  },
  totalLabelMuted: {
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#9B9BAB',
  },
  totalValue: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
  },

  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: hp(0.4),
    marginBottom: hp(0.5),
  },
  outlineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(2.5),
    paddingVertical: hp(1.1),
    paddingHorizontal: wp(3),
  },
  outlineText: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#443297',
  },
});
