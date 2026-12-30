import React, {useEffect, useMemo, useState} from 'react';
import {Alert, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';

const Payment = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const {formatPrice, syncServerCurrency} = useCurrency();
  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const steps = useMemo(() => ['Address', 'Payment', 'Order Complete'], []);
  const [activeStep] = useState('Payment');

  const [loadingAddress, setLoadingAddress] = useState(false);
  const [defaultAddress, setDefaultAddress] = useState(null);

  const [cartLoading, setCartLoading] = useState(false);
  const [cartItems, setCartItems] = useState([]);
  const [cartTotals, setCartTotals] = useState({subtotal: 0, shipping: 0, additionalCharges: 0, finalTotal: 0});

  const [placing, setPlacing] = useState(false);

  const methods = useMemo(
    () => [
      {
        key: 'UPI',
        title: 'UPI',
        desc: t('UPI Desc'),
      },
      {
        key: 'Card',
        title: t('Credit / Debit Card'),
        desc: t('Card Desc'),
      },
      {
        key: 'NetBanking',
        title: t('Net Banking'),
        desc: t('Net Banking Desc'),
      },
      {
        key: 'COD',
        title: t('Cash on Delivery'),
        desc: t('COD Desc'),
      },
      {
        key: 'WALLET',
        title: t('Wallet'),
        desc: t('Wallet Pay Desc'),
      },
    ],
    [t],
  );

  const [selectedMethod, setSelectedMethod] = useState('COD');
  const [agree, setAgree] = useState(false);

  // Wallet balance in base currency (USD), as the cart totals are
  const [walletBalance, setWalletBalance] = useState(null);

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

  const loadDefaultAddress = async () => {
    const token = await getAccessToken();
    if (!token) {
      setDefaultAddress(null);
      return;
    }

    try {
      setLoadingAddress(true);
      const res = await fetch(`${APIURL}/api/v1/addresses`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        setDefaultAddress(null);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const listPayload = data?.addresses ?? data ?? [];
      const list = Array.isArray(listPayload) ? listPayload : [];

      const def =
        list.find(a => String(a?.default_address) === '1' || a?.default_address === 1) ||
        list.find(a => a?.isDefault === true || a?.is_default === true) ||
        null;

      if (!def) {
        setDefaultAddress(null);
        return;
      }

      const line1Parts = [def?.address_1, def?.address_2].filter(Boolean);
      const line2Parts = [def?.city, def?.state].filter(Boolean);
      const postcode = def?.postcode ? ` - ${def.postcode}` : '';
      const line2 = line2Parts.length
        ? `${line2Parts.join(', ')}${postcode}`
        : postcode
          ? postcode.replace(' - ', '')
          : '-';

      setDefaultAddress({
        id: def?.shipping_address_id ?? def?.id ?? null,
        tag: def?.address_type || '',
        name: def?.fullname || '-',
        line1: line1Parts.length ? line1Parts.join(', ') : '-',
        line2,
        phone: def?.mobile || '-',
      });
    } catch (e) {
      setDefaultAddress(null);
    } finally {
      setLoadingAddress(false);
    }
  };

  const loadCart = async () => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setCartLoading(true);
      const res = await fetch(`${APIURL}/api/v1/cart`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(authValue ? {Authorization: authValue} : null),
          ...(token ? {token: String(token)} : null),
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        setCartItems([]);
        setCartTotals({subtotal: 0, shipping: 0, additionalCharges: 0, finalTotal: 0});
        return;
      }

      const payload =
        json?.data?.cart ??
        json?.data?.data?.cart ??
        json?.data?.data ??
        json?.data ??
        json ??
        null;

      const itemsPayload =
        payload?.items ??
        payload?.cart_items ??
        payload?.cartItems ??
        payload?.products ??
        [];

      setCartItems(Array.isArray(itemsPayload) ? itemsPayload : []);
      setCartTotals({
        subtotal: parseMoney(
          payload?.subtotal_cart ?? payload?.subtotal ?? payload?.sub_total ?? payload?.cart_subtotal ?? 0,
        ),
        shipping: parseMoney(payload?.shipping ?? payload?.shipping_amount ?? 0),
        additionalCharges: parseMoney(
          payload?.additional_charges ?? payload?.additionalCharges ?? payload?.additional_charge ?? 0,
        ),
        finalTotal: parseMoney(
          payload?.final_total ?? payload?.grand_total ?? payload?.total ?? payload?.cart_total ?? 0,
        ),
      });
    } catch (e) {
      setCartItems([]);
      setCartTotals({subtotal: 0, shipping: 0, additionalCharges: 0, finalTotal: 0});
    } finally {
      setCartLoading(false);
    }
  };

  const loadWallet = async () => {
    const token = await getAccessToken();
    if (!token) {
      setWalletBalance(null);
      return;
    }
    try {
      const res = await fetch(`${APIURL}/api/v1/checkout/payment-methods`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          token: String(token),
        },
      });
      const json = await res.json().catch(() => null);
      const ok = res.ok && json && Number(json.status) === 1;
      const base = Number(json?.data?.wallet?.balance_base);
      setWalletBalance(ok && Number.isFinite(base) ? base : null);
    } catch (e) {
      setWalletBalance(null);
    }
  };

  // Wallet can pay only when its balance covers the whole order (the server checks again)
  const walletCanPay =
    walletBalance != null &&
    cartTotals.finalTotal > 0 &&
    Math.round(walletBalance * 100) >= Math.round(cartTotals.finalTotal * 100);

  useEffect(() => {
    if (selectedMethod === 'WALLET' && !walletCanPay) {
      setSelectedMethod('COD');
    }
  }, [selectedMethod, walletCanPay]);

  useEffect(() => {
    loadDefaultAddress();
    loadCart();
    loadWallet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      loadDefaultAddress();
      loadCart();
      loadWallet();
    });
    return () => {
      if (typeof unsub === 'function') {
        unsub();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  const onPlaceOrder = async () => {
    if (!agree) {
      Alert.alert(t('Terms'), t('Please agree to the terms & conditions'));
      return;
    }

    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    if (!token) {
      Alert.alert(t('Login'), t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const addressId = defaultAddress?.id;
    if (!addressId) {
      Alert.alert(t('Address'), t('Please add and set a default delivery address'));
      return;
    }

    try {
      setPlacing(true);
      // The server records the order in its session currency: make sure it is the one shown here
      await syncServerCurrency();
      const body = new FormData();
      body.append('address_id', String(addressId));
      body.append('payment_method', String(selectedMethod || 'COD'));
      body.append('terms_accepted', '1');

      const res = await fetch(`${APIURL}/api/v1/place-order`, {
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
        const msg = (json && (json.message || json.error)) || t('Unable to place order');
        Alert.alert(t('Order'), String(msg));
        return;
      }

      const orderId =
        json?.data?.order_id ??
        json?.data?.order?.order_id ??
        json?.data?.order?.id ??
        json?.order_id ??
        json?.order?.order_id ??
        json?.order?.id ??
        null;

      navigation?.navigate?.('Ordercomplete', orderId != null ? {order_id: orderId} : undefined);
    } catch (e) {
      Alert.alert(t('Order'), t('Network error. Please try again'));
    } finally {
      setPlacing(false);
    }
  };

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

        <Text style={styles.helper}>{t('Make payment to process your order')}</Text>

        <View style={styles.deliveryRow}>
          <Text style={styles.deliveryTitle}>{t('Delivery Address')}</Text>
        </View>

        <View style={[styles.card, styles.cardHighlight]}>
          <View style={styles.cardTop}>
            <View style={styles.tagRow}>
              <View style={[styles.radioOuter, styles.radioOuterSelected]}>
                <View style={styles.radioInner} />
              </View>
              <Text style={styles.tagText}>{defaultAddress?.tag || t('Delivery Address')}</Text>
            </View>
          </View>

          <View style={styles.body}>
            {!defaultAddress ? (
              <Text style={styles.addrLine}>
                {loadingAddress ? t('Loading address...') : t('No default delivery address found')}
              </Text>
            ) : (
              <>
                <Text style={styles.personName}>{defaultAddress.name}</Text>
                <Text style={styles.addrLine}>{defaultAddress.line1}</Text>
                <Text style={styles.addrLine}>{defaultAddress.line2}</Text>
                <Text style={styles.addrLine}>{t('Phone Label', {phone: defaultAddress.phone})}</Text>
              </>
            )}
          </View>
        </View>

        <Text style={styles.sectionTitle}>{t('Select payment method')}</Text>

        <View style={styles.methodList}>
          {methods.map(m => {
            const selected = m.key === selectedMethod;
            const isWallet = m.key === 'WALLET';
            const disabled = isWallet && !walletCanPay;
            return (
              <Pressable
                key={m.key}
                onPress={() => setSelectedMethod(m.key)}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityState={{checked: selected, disabled}}
                style={({pressed}) => [
                  styles.methodCard,
                  selected && styles.methodCardSelected,
                  disabled && styles.methodCardDisabled,
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                  {selected ? <View style={styles.radioInner} /> : null}
                </View>

                <View style={styles.methodInfo}>
                  <Text style={styles.methodTitle}>{m.title}</Text>
                  <Text style={styles.methodDesc}>{m.desc}</Text>
                  {isWallet && walletBalance != null ? (
                    <View style={styles.walletBadge}>
                      <Text style={styles.walletBadgeText}>
                        {t('Wallet Available Balance', {amount: formatPrice(walletBalance)})}
                      </Text>
                    </View>
                  ) : null}
                  {disabled && walletBalance != null && cartTotals.finalTotal > 0 ? (
                    <Text style={styles.walletWarn}>{t('Wallet Insufficient Balance')}</Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('Order Summary')}</Text>

          {!cartItems.length ? (
            <Text style={styles.summaryEmptyText}>{cartLoading ? t('Loading...') : t('Cart is Empty')}</Text>
          ) : null}

          {cartItems.map((it, idx) => {
            const name = it?.product_name ?? it?.name ?? it?.product?.name ?? it?.title ?? '-';
            const qty = Number(it?.quantity ?? it?.qty ?? it?.count ?? 0) || 0;
            const subtotal = it?.subtotal ?? it?.line_subtotal ?? it?.line_total ?? it?.total ?? '';
            return (
              <View key={String(it?.id ?? it?.product_id ?? idx)} style={styles.summaryRow}>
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
            <Text style={styles.totalValue}>{formatPrice(cartTotals.subtotal)}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>{t('Shipping')}</Text>
            <Text style={styles.totalValue}>{formatPrice(cartTotals.shipping)}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>{t('Additional Charges')}</Text>
            <Text style={styles.totalValue}>{formatPrice(cartTotals.additionalCharges)}</Text>
          </View>
          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>{t('Total')}</Text>
            <Text style={styles.totalValue}>{formatPrice(cartTotals.finalTotal)}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => setAgree(a => !a)}
          style={({pressed}) => [styles.checkRow, pressed && styles.pressed]}>
          <View style={[styles.checkbox, agree && styles.checkboxChecked]}>
            {agree ? <Text style={styles.checkMark}>✓</Text> : null}
          </View>
          <Text style={styles.checkText}>{t('I agree to the terms & conditions')}</Text>
        </Pressable>

        <View style={styles.bottomRow}>
          <Pressable
            onPress={() => navigation?.navigate?.('Deliveryaddress')}
            style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
            <Text style={styles.outlineArrow}>←</Text>
            <Text style={styles.outlineText}>{t('Back to Address')}</Text>
          </Pressable>

          <Pressable
            onPress={onPlaceOrder}
            style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
            <Text style={styles.outlineText}>{placing ? t('Placing...') : t('Place Order')}</Text>
            <Text style={styles.outlineArrow}>→</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
};

export default Payment;

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: wp(6),
    paddingTop: hp(1.6),
    paddingBottom: hp(2.2),
  },
  pressed: {
    opacity: 0.75,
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

  helper: {
    fontSize: fp(1.35),
    fontWeight: '600',
    color: '#6C6C7A',
    marginBottom: hp(1.4),
  },

  deliveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.2),
  },
  deliveryTitle: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#111118',
  },
  changeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(2),
    paddingHorizontal: wp(3.2),
    paddingVertical: hp(0.75),
  },
  changePlus: {
    fontSize: fp(1.7),
    fontWeight: '900',
    color: '#443297',
    marginRight: wp(1.6),
    marginTop: -hp(0.1),
  },
  changeText: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#443297',
  },

  card: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(3),
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    marginBottom: hp(1.6),
  },
  cardHighlight: {
    backgroundColor: '#FFF4D8',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
    paddingTop: hp(1.4),
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioOuter: {
    width: wp(4.5),
    height: wp(4.5),
    borderRadius: wp(2.25),
    borderWidth: 1.6,
    borderColor: '#111118',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  radioOuterSelected: {
    borderColor: '#111118',
  },
  radioInner: {
    width: wp(2.4),
    height: wp(2.4),
    borderRadius: wp(1.2),
    backgroundColor: '#111118',
  },
  tagText: {
    fontSize: fp(1.75),
    fontWeight: '800',
    color: '#111118',
  },
  body: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.5),
  },
  personName: {
    fontSize: fp(1.75),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.6),
  },
  addrLine: {
    fontSize: fp(1.35),
    fontWeight: '500',
    color: '#111118',
    marginBottom: hp(0.35),
  },

  sectionTitle: {
    marginTop: hp(0.4),
    marginBottom: hp(1.2),
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111118',
  },
  methodList: {
    gap: hp(1.2),
    marginBottom: hp(1.6),
  },
  methodCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.2),
    backgroundColor: '#FFFFFF',
  },
  methodCardSelected: {
    borderColor: '#443297',
  },
  methodCardDisabled: {
    opacity: 0.55,
  },
  methodInfo: {
    flex: 1,
  },
  walletBadge: {
    alignSelf: 'flex-start',
    marginTop: hp(0.7),
    borderWidth: 1,
    borderColor: '#D9D9E3',
    borderRadius: wp(1.5),
    paddingHorizontal: wp(2.2),
    paddingVertical: hp(0.35),
    backgroundColor: '#F7F7FB',
  },
  walletBadgeText: {
    fontSize: fp(1.2),
    fontWeight: '800',
    color: '#111118',
  },
  walletWarn: {
    marginTop: hp(0.5),
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#D32F2F',
  },
  methodTitle: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111118',
  },
  methodDesc: {
    marginTop: hp(0.4),
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#6C6C7A',
    lineHeight: fp(1.55),
  },

  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp(1.6),
  },
  checkbox: {
    width: wp(4.5),
    height: wp(4.5),
    borderRadius: wp(1),
    borderWidth: 1.5,
    borderColor: '#111118',
    marginRight: wp(3),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: {
    backgroundColor: '#111118',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: fp(1.15),
    fontWeight: '900',
    marginTop: -hp(0.1),
  },
  checkText: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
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
    gap: wp(3),
    marginTop: hp(1),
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
    fontSize: fp(1.25),
    fontWeight: '900',
    color: '#443297',
  },
  outlineArrow: {
    fontSize: fp(1.75),
    fontWeight: '900',
    color: '#443297',
    marginHorizontal: wp(2.2),
    marginTop: -hp(0.1),
  },
});
