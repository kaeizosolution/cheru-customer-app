import React, {useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, View, Platform} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {BANNERSMALL, CARTBLACKICON} from '../../assets/Icon';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';

const Cart = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const {formatPrice} = useCurrency();
  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const [cartItems, setCartItems] = useState([]);
  const [qtyById, setQtyById] = useState({});
  // Starts true so the empty-cart message doesn't flash before the first load finishes
  const [loading, setLoading] = useState(true);
  const [busyById, setBusyById] = useState({});
  const [cartTotals, setCartTotals] = useState({subtotal: 0, shipping: 0, finalTotal: 0, couponDiscount: 0});
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const setBusy = (productId, busy) => {
    setBusyById(prev => ({...prev, [String(productId)]: !!busy}));
  };

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const loadCart = async () => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setLoading(true);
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
        setQtyById({});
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

      const nextTotals = {
        subtotal: parseMoney(payload?.subtotal ?? payload?.sub_total ?? payload?.cart_subtotal ?? 0),
        shipping: parseMoney(payload?.shipping ?? payload?.shipping_amount ?? 0),
        finalTotal: parseMoney(
          payload?.final_total ??
            payload?.grand_total ??
            payload?.total ??
            payload?.cart_total ??
            0,
        ),
        couponDiscount: parseMoney(payload?.coupon?.discount ?? payload?.coupon_discount ?? payload?.discount ?? 0),
      };

      const couponData = payload?.coupon ?? payload?.applied_coupon ?? null;
      console.log("PAYLOAD: " + payload);
      console.log('My Object data: ', JSON.stringify(payload, null, 2));
      console.log("COUPON: " + couponData);
      setAppliedCoupon(
        couponData && (couponData?.code || couponData?.coupon_code) && nextTotals.couponDiscount > 0
          ? couponData
          : null,
      );

      const list = Array.isArray(itemsPayload) ? itemsPayload : [];
      const nextQty = {};
      list.forEach(ci => {
        const productId = ci?.product_id ?? ci?.productId ?? ci?.product?.id ?? ci?.id;
        const qty = ci?.quantity ?? ci?.qty ?? ci?.count ?? 0;
        if (productId != null) {
          nextQty[String(productId)] = Number(qty) || 0;
        }
      });

      setCartItems(list);
      setQtyById(nextQty);
      setCartTotals(nextTotals);
    } catch (e) {
      setCartItems([]);
      setQtyById({});
      setCartTotals({subtotal: 0, shipping: 0, finalTotal: 0});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      loadCart();
    });
    return () => {
      if (typeof unsub === 'function') {
        unsub();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  const updateCartQuantity = async ({productId, quantity}) => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setBusy(productId, true);
      const body = new FormData();
      body.append('product_id', String(productId));
      body.append('quantity', String(quantity));

      const res = await fetch(`${APIURL}/api/v1/cart/update`, {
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
        const msg = (json && (json.message || json.error)) || t('Unable to update cart');
        if (String(msg).toLowerCase().includes('unauthor') || res.status === 401) {
          Alert.alert(t('Login'), msg);
          navigation?.navigate?.('Login');
          return {ok: false};
        }
        Alert.alert(t('Cart'), msg);
        return {ok: false};
      }

      return {ok: true, json};
    } catch (e) {
      Alert.alert(t('Cart'), t('Network error. Please try again'));
      return {ok: false};
    } finally {
      if (productId != null) {
        setBusy(productId, false);
      }
    }
  };

  const removeCartItem = async ({productId, cartItemId}) => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    if (cartItemId == null || !String(cartItemId).length) {
      Alert.alert(t('Cart'), t('Unable to remove from cart'));
      return {ok: false};
    }

    try {
      if (productId != null) {
        setBusy(productId, true);
      }
      const body = new FormData();
      body.append('cart_item_id', String(cartItemId));

      const res = await fetch(`${APIURL}/api/v1/cart/remove`, {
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
        const msg = (json && (json.message || json.error)) || t('Unable to remove from cart');
        if (String(msg).toLowerCase().includes('unauthor') || res.status === 401) {
          Alert.alert(t('Login'), msg);
          navigation?.navigate?.('Login');
          return {ok: false};
        }
        Alert.alert(t('Cart'), msg);
        return {ok: false};
      }

      return {ok: true, json};
    } catch (e) {
      Alert.alert(t('Cart'), t('Network error. Please try again'));
      return {ok: false};
    } finally {
      setBusy(productId, false);
    }
  };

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

  const applyCoupon = async () => {
    const code = String(couponCode || '').trim();
    if (!code) {
      showToast(t('Please enter coupon code'));
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setApplyingCoupon(true);
      const body = new FormData();
      body.append('coupon_code', code);

      const res = await fetch(`${APIURL}/api/v1/cart/apply-coupon`, {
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
        const msg = (json && (json.message || json.error)) || t('Invalid or expired coupon code');
        showToast(msg);
        setCouponCode('');
        return;
      }

      showToast(t('Coupon Applied Successfully'));
      await loadCart();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setApplyingCoupon(false);
    }
  };

  const removeCoupon = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setApplyingCoupon(true);
      const res = await fetch(`${APIURL}/api/v1/cart/remove-coupon`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(authValue ? {Authorization: authValue} : null),
          ...(token ? {token: String(token)} : null),
        },
      });

      console.log("COUPON RES: " + res);
      console.log('My Object Coupon: ', JSON.stringify(res, null, 2));
      const json = await res.json().catch(() => null);
      console.log("COUPON JSON: "+ json);
      console.log('My Object Coupon JSON: ', JSON.stringify(json, null, 2));
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to remove coupon');
        showToast(msg);
        return;
      }

      setAppliedCoupon(null);
      setCouponCode('');
      await loadCart();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setApplyingCoupon(false);
    }
  };

  const productSubtotal = useMemo(() => {
    return (Array.isArray(cartItems) ? cartItems : []).reduce((sum, ci) => {
      const sub =
        ci?.subtotal ??
        ci?.sub_total ??
        ci?.line_subtotal ??
        ci?.lineSubtotal ??
        ci?.sub_total_amount ??
        ci?.subtotal_amount ??
        0;
      return sum + parseMoney(sub);
    }, 0);
  }, [cartItems]);

  const subtotalToShow = Number(cartTotals?.subtotal ?? 0) || productSubtotal;
  const shippingToShow = Number(cartTotals?.shipping ?? 0) || 0;
  const totalToShow = Number(cartTotals?.finalTotal ?? 0) || subtotalToShow + shippingToShow;

  const updateQty = async (it, delta) => {
    const productId = it?.product_id ?? it?.productId ?? it?.product?.id ?? null;
    const cartItemId = it?.cart_item_id ?? it?.cartItemId ?? null;
    if (!cartItemId && !productId) {
      return;
    }

    const key = productId != null ? String(productId) : '';
    const current = Number((key ? qtyById?.[key] : null) ?? it?.quantity ?? it?.qty ?? 0);
    const next = Math.max(0, current + delta);

    const res = next === 0
      ? await removeCartItem({productId, cartItemId})
      : await updateCartQuantity({productId, quantity: next});

    if (!res?.ok) {
      return;
    }

    await loadCart();
  };

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#3F2E93" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={t('Shopping cart')} onBack={onBack} />

      <View style={styles.content}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {Array.isArray(cartItems) && cartItems.length ? (
            <View style={styles.list}>
              {cartItems.map(it => {
                const productId = it?.product_id ?? it?.productId ?? it?.product?.id ?? it?.id;
                const key = String(productId ?? '');
                const qty = Number(qtyById?.[key] ?? it?.quantity ?? it?.qty ?? 0);
                const busy = !!busyById?.[key];
                const cartItemId = it?.cart_item_id ?? it?.cartItemId ?? it?.id;

                const name = it?.product_name ?? it?.name ?? it?.product?.name ?? '';
                const price =
                  it?.subtotal ??
                  it?.sub_total ??
                  it?.line_subtotal ??
                  it?.lineSubtotal ??
                  it?.sub_total_amount ??
                  it?.subtotal_amount ??
                  it?.price ??
                  it?.sale_price ??
                  it?.sales_price ??
                  it?.regular_price ??
                  it?.unit_price ??
                  it?.product?.price ??
                  0;
                const imgUrl = it?.image_url ?? it?.product?.image_url ?? '';
                const imageUri = (() => {
                  const u = String(imgUrl || '').trim();
                  if (!u) {
                    return '';
                  }
                  if (/^https?:\/\//i.test(u)) {
                    return u;
                  }
                  const prefix = String(APIURL || '').replace(/\/$/, '');
                  const path = u.startsWith('/') ? u : `/${u}`;
                  return `${prefix}${path}`;
                })();
                const imageSource = imageUri ? {uri: imageUri} : BANNERSMALL;

                return (
                  <View key={key} style={styles.itemCard}>
                    <Image source={imageSource} style={styles.itemImg} />

                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {String(name)}
                      </Text>

                      <Text style={styles.itemMeta}>
                        {formatPrice(parseMoney(price))}
                      </Text>

                      <View style={styles.itemBottom}>
                        <View style={styles.qtyRow}>
                          <Pressable
                            disabled={busy}
                            onPress={() => updateQty(it, -1)}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel={t('Decrease quantity')}
                            style={({pressed}) => [styles.qtyBtn, pressed && styles.pressed]}>
                            <Text style={styles.qtyIcon}>{'\u2212'}</Text>
                          </Pressable>

                          <Text style={styles.qtyText}>{qty || 0}</Text>

                          <Pressable
                            disabled={busy}
                            onPress={() => updateQty(it, 1)}
                            hitSlop={10}
                            accessibilityRole="button"
                            accessibilityLabel={t('Increase quantity')}
                            style={({pressed}) => [styles.qtyBtn, pressed && styles.pressed]}>
                            <Text style={styles.qtyIcon}>+</Text>
                          </Pressable>
                        </View>

                        <Pressable
                          disabled={busy}
                          onPress={() => {
                            if (!productId) {
                              return;
                            }
                            Alert.alert(t('Remove'), String(name || ''), [
                              {text: t('Cancel'), style: 'cancel'},
                              {
                                text: t('Remove'),
                                style: 'destructive',
                                onPress: async () => {
                                  const res = await removeCartItem({productId, cartItemId});
                                  if (res?.ok) {
                                    loadCart();
                                  }
                                },
                              },
                            ]);
                          }}
                          hitSlop={10}
                          style={({pressed}) => [styles.trashBtn, pressed && styles.pressed]}>
                          <Text style={styles.trashIcon}>🗑</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color="#443297" />
            </View>
          ) : (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIconCircle}>
                <Image source={CARTBLACKICON} style={styles.emptyIcon} />
              </View>
              <Text style={styles.emptyTitle}>{t('Your cart is empty')}</Text>
              <Text style={styles.emptyDesc}>{t('Empty Cart Desc')}</Text>
              <Pressable
                onPress={() => navigation?.navigate?.('Home')}
                style={({pressed}) => [styles.startShoppingBtn, pressed && styles.pressedCheckout]}>
                <Text style={styles.startShoppingText}>{t('Start Shopping')}</Text>
              </Pressable>
            </View>
          )}

          {Array.isArray(cartItems) && cartItems.length && appliedCoupon ? (
            <View style={styles.couponRow}>
              <View style={styles.appliedCouponContainer}>
                <Text style={styles.appliedCouponCode}>{appliedCoupon?.code || appliedCoupon?.coupon_code || t('Coupon Applied')}</Text>
              </View>
              <Pressable
                onPress={removeCoupon}
                disabled={applyingCoupon}
                style={({pressed}) => [styles.removeCouponBtn, pressed && styles.pressed]}>
                <Text style={styles.removeCouponText}>{applyingCoupon ? t('Removing...') : t('Remove Coupon')}</Text>
              </Pressable>
            </View>
          ) : Array.isArray(cartItems) && cartItems.length ? (
            <View style={styles.couponRow}>
              <TextInput
                style={styles.couponInput}
                placeholder={t('Enter coupon code')}
                placeholderTextColor="#9B9BAB"
                value={couponCode}
                onChangeText={setCouponCode}
              />
              <Pressable
                onPress={applyCoupon}
                disabled={applyingCoupon}
                style={({pressed}) => [styles.applyCouponBtn, pressed && styles.pressed]}>
                <Text style={styles.applyCouponText}>{applyingCoupon ? t('Applying...') : t('Apply Coupon')}</Text>
              </Pressable>
            </View>
          ) : null}

          {Array.isArray(cartItems) && cartItems.length ? (
            <Pressable
              onPress={() => navigation?.navigate?.('Home')}
              style={({pressed}) => [styles.continueBtn, pressed && styles.pressedBtn]}>
              <Text style={styles.continueText}>{t('Continue Shopping')}</Text>
            </Pressable>
          ) : null}

          {Array.isArray(cartItems) && cartItems.length ? (
            <>
              <Text style={styles.orderInfoTitle}>{t('Order Detail')}</Text>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{t('Product Subtotal')}</Text>
                <Text style={styles.infoValue}>{formatPrice(subtotalToShow || 0)}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{t('Shipping')}</Text>
                <Text style={styles.infoValue}>{formatPrice(shippingToShow || 0)}</Text>
              </View>
              {cartTotals?.couponDiscount > 0 ? (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>{t('Coupon Discount')}</Text>
                  <Text style={[styles.infoValue, styles.discountValue]}>{`-${formatPrice(cartTotals.couponDiscount || 0)}`}</Text>
                </View>
              ) : null}

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>{t('Total')}</Text>
                <Text style={styles.totalValue}>{formatPrice(totalToShow || 0)}</Text>
              </View>
            </>
          ) : null}
        </ScrollView>
      </View>

      {Array.isArray(cartItems) && cartItems.length ? (
        <Pressable
          onPress={() => navigation?.navigate?.('Deliveryaddress')}
          style={({pressed}) => [styles.checkoutBtn, pressed && styles.pressedCheckout]}>
          <Text style={styles.checkoutText}>{t('Checkout')}</Text>
        </Pressable>
      ) : null}
    </ScreenWrapper>
  );
};

export default Cart;

const styles = StyleSheet.create({
  content: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
    paddingBottom: hp(3),
  },
  list: {
    gap: hp(1.4),
    marginBottom: hp(2.2),
  },
  itemCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    padding: wp(3),
  },
  itemImg: {
    width: wp(20),
    height: wp(20),
    borderRadius: wp(2.5),
    resizeMode: 'cover',
    backgroundColor: '#F3F4F8',
  },
  itemInfo: {
    flex: 1,
    marginLeft: wp(3),
  },
  itemName: {
    fontSize: fp(1.5),
    fontWeight: '800',
    color: '#111118',
    lineHeight: fp(1.95),
  },
  itemMeta: {
    marginTop: hp(0.7),
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  itemBottom: {
    marginTop: hp(1.2),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  qtyBtn: {
    width: wp(8),
    height: wp(8),
    borderRadius: wp(4),
    borderWidth: 1,
    borderColor: '#D9DCE8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  qtyIcon: {
    fontSize: fp(2),
    lineHeight: fp(2.4),
    fontWeight: '700',
    color: '#443297',
    textAlign: 'center',
    includeFontPadding: false,
  },
  qtyText: {
    marginHorizontal: wp(3),
    fontSize: fp(1.45),
    fontWeight: '900',
    color: '#111118',
  },
  trashBtn: {
    width: wp(8),
    height: wp(8),
    borderRadius: wp(4),
    borderWidth: 1,
    borderColor: '#D9DCE8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  trashIcon: {
    fontSize: fp(1.7),
    marginTop: -hp(0.1),
  },

  sectionRow: {
    marginTop: hp(1.2),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: fp(1.7),
    fontWeight: '900',
    color: '#111118',
  },
  chevron: {
    fontSize: fp(2.2),
    fontWeight: '800',
    color: '#6C6C7A',
    marginTop: -hp(0.2),
  },

  detailCard: {
    marginTop: hp(1.2),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
    paddingBottom: hp(1.2),
  },
  detailLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: wp(3),
  },
  mapCircle: {
    width: wp(12),
    height: wp(12),
    borderRadius: wp(6),
    backgroundColor: '#F3F4F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  mapPin: {
    fontSize: fp(2.1),
    color: '#FF7A3D',
    fontWeight: '900',
  },
  visaIcon: {
    width: wp(12),
    height: wp(12),
    borderRadius: wp(2.5),
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  visaText: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#2C5BFF',
  },
  detailTextWrap: {
    flex: 1,
  },
  detailTitle: {
    fontSize: fp(1.5),
    fontWeight: '800',
    color: '#111118',
  },
  detailSub: {
    marginTop: hp(0.2),
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  checkCircle: {
    width: wp(6),
    height: wp(6),
    borderRadius: wp(3),
    backgroundColor: '#4CC76A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: fp(1.3),
    marginTop: -hp(0.1),
  },

  couponRow: {
    width: wp(85),
    alignSelf: "center",
    marginTop: hp(1.8),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    //paddingHorizontal: wp(6),
    paddingBottom: hp(2),
    //borderWidth: 1
  },
  couponInput: {
    flex: 1,
    height: hp(4.5),
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    fontSize: fp(1.2),
    color: '#111118',
    marginRight: wp(3),
  },
  applyCouponBtn: {
    height: hp(4.5),
    paddingHorizontal: wp(4),
    borderRadius: wp(2.5),
    backgroundColor: '#3F2E93',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyCouponText: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  appliedCouponContainer: {
    flex: 1,
    height: hp(4.5),
    borderWidth: 1,
    borderColor: '#4CC76A',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(4),
    backgroundColor: '#E8F8ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  appliedCouponCode: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#4CC76A',
  },
  removeCouponBtn: {
    height: hp(4.5),
    paddingHorizontal: wp(4),
    borderRadius: wp(2.5),
    backgroundColor: '#FF4757',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeCouponText: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  discountValue: {
    color: '#4CC76A',
  },

  continueBtn: {
    marginTop: hp(1.2),
    height: hp(5.6),
    borderRadius: wp(2.5),
    borderWidth: 1,
    borderColor: '#443297',
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueText: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#443297',
  },

  loadingWrap: {
    paddingVertical: hp(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    paddingTop: hp(8),
    paddingBottom: hp(4),
    paddingHorizontal: wp(6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: {
    width: wp(34),
    height: wp(34),
    borderRadius: wp(17),
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp(3),
  },
  emptyIcon: {
    width: wp(15),
    height: wp(15),
    resizeMode: 'contain',
    tintColor: '#443297',
  },
  emptyTitle: {
    fontSize: fp(2.2),
    fontWeight: '900',
    color: '#111118',
    textAlign: 'center',
  },
  emptyDesc: {
    marginTop: hp(1),
    fontSize: fp(1.45),
    fontWeight: '500',
    lineHeight: fp(2.2),
    color: '#6C6C7A',
    textAlign: 'center',
  },
  startShoppingBtn: {
    marginTop: hp(3.5),
    height: hp(5.6),
    paddingHorizontal: wp(12),
    borderRadius: wp(2.5),
    backgroundColor: '#443297',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startShoppingText: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#FFFFFF',
  },

  orderInfoTitle: {
    marginTop: hp(2),
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(1),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(0.7),
  },
  infoLabel: {
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#9B9BAB',
  },
  infoValue: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
  },
  totalRow: {
    marginTop: hp(0.8),
    paddingTop: hp(1),
    borderTopWidth: 1,
    borderTopColor: '#E6E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#6C6C7A',
  },
  totalValue: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111118',
  },

  checkoutBtn: {
    height: hp(6.2),
    backgroundColor: '#3F2E93',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutText: {
    color: '#FFFFFF',
    fontSize: fp(1.85),
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.75,
  },
  pressedBtn: {
    opacity: 0.9,
  },
  pressedCheckout: {
    opacity: 0.92,
  },
});
