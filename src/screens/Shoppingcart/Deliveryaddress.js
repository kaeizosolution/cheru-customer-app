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
import Buttonyellow from '../../components/Buttonyellow';
import ScreenWrapper from '../../components/ScreenWrapper';
import Textbox from '../../components/Textbox';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {MOBILE_MAX_LENGTH, sanitizeMobile} from '../../helpers/Mobile';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';

const Deliveryaddress = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const {formatPrice} = useCurrency();
  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
    } else {
      Alert.alert(String(msg));
    }
  };

  const steps = useMemo(() => ['Address', 'Payment', 'Order Complete'], []);
  const [activeStep] = useState('Address');

  const [loading, setLoading] = useState(false);
  const [apiAddresses, setApiAddresses] = useState([]);

  const [addOpen, setAddOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [addressType, setAddressType] = useState('');
  const [fullName, setFullName] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [mobile, setMobile] = useState('');
  const [defaultAddress, setDefaultAddress] = useState(0);
  const [settingDefaultId, setSettingDefaultId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [cartLoading, setCartLoading] = useState(false);
  const [cartItems, setCartItems] = useState([]);
  const [cartTotals, setCartTotals] = useState({subtotal: 0, shipping: 0, additionalCharges: 0, finalTotal: 0});

  const resetAddForm = () => {
    setEditId(null);
    setAddressType('');
    setFullName('');
    setStreet('');
    setCity('');
    setState('');
    setPincode('');
    setMobile('');
    setDefaultAddress(0);
  };

  const openAdd = () => {
    resetAddForm();
    setAddOpen(true);
  };

  const openEdit = addr => {
    setEditId(addr?.id ?? null);
    setAddressType(addr?.address_type || '');
    setFullName(addr?.name || '');
    setStreet(addr?.line1 || '');

    const cityState = String(addr?.line2 || '');
    const parts = cityState.split('-');
    const left = String(parts[0] || '').trim();
    const pin = String(parts[1] || '').trim();
    const leftParts = left
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    setCity(leftParts[0] || '');
    setState(leftParts[1] || '');
    setPincode(pin || '');

    setMobile(addr?.phone || '');
    setDefaultAddress(addr?.isDefault ? 1 : 0);
    setAddOpen(true);
  };

  const loadAddresses = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${APIURL}/api/v1/addresses`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load addresses');
        showToast(msg);
        setApiAddresses([]);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const listPayload = data?.addresses ?? data ?? [];
      setApiAddresses(Array.isArray(listPayload) ? listPayload : []);
    } catch (e) {
      showToast(t('Network error. Please try again'));
      setApiAddresses([]);
    } finally {
      setLoading(false);
    }
  };

  // Radio tap: make this address the default (delivery) address right away.
  const setDefault = async addr => {
    if (!addr || addr.isDefault || settingDefaultId) {
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const id = addr?.id;
    if (!id) {
      showToast(t('Invalid address'));
      return;
    }

    // Optimistic: move the selection now, restore the previous list if the server refuses
    const previous = apiAddresses;
    setApiAddresses(list =>
      (Array.isArray(list) ? list : []).map((a, idx) => ({
        ...a,
        default_address: String(a?.shipping_address_id ?? a?.id ?? idx) === String(id) ? 1 : 0,
      })),
    );
    setSettingDefaultId(String(id));

    try {
      const body = new FormData();
      body.append('shipping_address_id', String(id));

      const res = await fetch(`${APIURL}/api/v1/addresses/default`, {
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
        const msg =
          (json && ((Array.isArray(json.errors) && json.errors[0]) || json.error || json.message)) ||
          t('Failed to set default address');
        setApiAddresses(previous);
        showToast(msg);
        return;
      }

      showToast(t('Default address updated'));
      loadAddresses();
    } catch (e) {
      setApiAddresses(previous);
      showToast(t('Network error. Please try again'));
    } finally {
      setSettingDefaultId(null);
    }
  };

  const deleteAddress = async addr => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const id = addr?.id;
    if (!id) {
      showToast(t('Invalid address'));
      return;
    }

    try {
      const res = await fetch(`${APIURL}/api/v1/addresses/delete/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to delete address');
        showToast(msg);
        return;
      }

      showToast(t('Address deleted'));
      loadAddresses();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    }
  };

  const saveAddress = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      setAddOpen(false);
      navigation?.navigate?.('Login');
      return;
    }

    if (!addressType.trim()) {
      showToast(t('Address type is required'));
      return;
    }
    if (!fullName.trim()) {
      showToast(t('Full name is required'));
      return;
    }
    if (!street.trim()) {
      showToast(t('Street address is required'));
      return;
    }
    if (!city.trim()) {
      showToast(t('City is required'));
      return;
    }
    if (!state.trim()) {
      showToast(t('State is required'));
      return;
    }
    if (!pincode.trim()) {
      showToast(t('Zip/Pincode is required'));
      return;
    }
    if (!mobile.trim()) {
      showToast(t('Mobile no. is required'));
      return;
    }

    try {
      setSaving(true);
      const isEdit = !!editId;
      const endpoint = isEdit ? `${APIURL}/api/v1/addresses/update` : `${APIURL}/api/v1/addresses/add`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...(isEdit ? {shipping_address_id: editId} : {}),
          address_type: addressType,
          fullname: fullName,
          mobile,
          address_1: street,
          address_2: '',
          city,
          state,
          postcode: pincode,
          default_address: defaultAddress,
        }),
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to save address');
        showToast(msg);
        return;
      }

      showToast(isEdit ? t('Address updated') : t('Address saved'));
      setAddOpen(false);
      resetAddForm();
      loadAddresses();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setSaving(false);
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

      const nextTotals = {
        subtotal: parseMoney(
          payload?.subtotal_cart ?? payload?.subtotal ?? payload?.sub_total ?? payload?.cart_subtotal ?? 0,
        ),
        shipping: parseMoney(payload?.shipping ?? payload?.shipping_amount ?? 0),
        additionalCharges: parseMoney(
          payload?.additional_charges ?? payload?.additionalCharges ?? payload?.additional_charge ?? 0,
        ),
        finalTotal: parseMoney(payload?.final_total ?? payload?.grand_total ?? payload?.total ?? payload?.cart_total ?? 0),
      };

      setCartItems(Array.isArray(itemsPayload) ? itemsPayload : []);
      setCartTotals(nextTotals);
    } catch (e) {
      setCartItems([]);
      setCartTotals({subtotal: 0, shipping: 0, additionalCharges: 0, finalTotal: 0});
    } finally {
      setCartLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      loadAddresses();
      loadCart();
    });
    return () => {
      if (typeof unsub === 'function') {
        unsub();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  const addresses = useMemo(() => {
    return (Array.isArray(apiAddresses) ? apiAddresses : []).map((a, idx) => {
      const isDefault = String(a?.default_address) === '1' || a?.default_address === 1;
      const line1Parts = [a?.address_1, a?.address_2].filter(Boolean);
      const line2Parts = [a?.city, a?.state].filter(Boolean);
      const postcode = a?.postcode ? ` - ${a.postcode}` : '';
      const line2 = line2Parts.length
        ? `${line2Parts.join(', ')}${postcode}`
        : postcode
          ? postcode.replace(' - ', '')
          : '-';

      return {
        id: String(a?.shipping_address_id ?? a?.id ?? idx),
        address_type: a?.address_type || '',
        tag: isDefault ? t('Delivery Address') : a?.address_type || t('Saved Address'),
        badge: isDefault ? t('Default') : t('Saved'),
        selected: isDefault,
        highlight: isDefault,
        name: a?.fullname || '-',
        line1: line1Parts.length ? line1Parts.join(', ') : '-',
        line2,
        phone: a?.mobile || '-',
        isDefault,
      };
    });
  }, [apiAddresses, t]);

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={t('Shopping cart')} onBack={onBack} />

      <View style={styles.content}>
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

        <Text style={styles.helper}>{t('Choose Address Desc')}</Text>

        <View style={styles.savedRow}>
          <Text style={styles.savedTitle}>{t('Saved Address')}</Text>
          <Pressable
            onPress={openAdd}
            style={({pressed}) => [styles.addBtn, pressed && styles.pressed]}>
            <Text style={styles.addPlus}>+</Text>
            <Text style={styles.addText}>{t('Add Address')}</Text>
          </Pressable>
        </View>

        <View style={styles.addrScrollWrap}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.addrList}>
              {!addresses.length ? (
                <Text style={styles.emptyText}>{loading ? t('Loading...') : t('No address found')}</Text>
              ) : null}

              {addresses.map(a => (
                <View key={a.id} style={[styles.card, a.highlight && styles.cardHighlight]}>
                  <View style={styles.cardTop}>
                    <Pressable
                      onPress={() => setDefault(a)}
                      disabled={a.selected || !!settingDefaultId}
                      hitSlop={8}
                      accessibilityRole="radio"
                      accessibilityState={{checked: a.selected, disabled: !!settingDefaultId}}
                      accessibilityLabel={`${a.tag}, ${a.name}`}
                      style={({pressed}) => [styles.tagRow, pressed && styles.pressedLink]}>
                      <View style={[styles.radioOuter, a.selected && styles.radioOuterSelected]}>
                        {settingDefaultId === a.id ? (
                          <ActivityIndicator size="small" color="#443297" style={styles.radioSpinner} />
                        ) : a.selected ? (
                          <View style={styles.radioInner} />
                        ) : null}
                      </View>
                      <Text style={styles.tagText}>{a.tag}</Text>
                    </Pressable>

                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{a.badge}</Text>
                    </View>
                  </View>

                  <View style={styles.body}>
                    <Text style={styles.addressTypeText}>{a.address_type || '-'}</Text>
                    <Text style={styles.personName}>{a.name}</Text>
                    <Text style={styles.addrLine}>{a.line1}</Text>
                    <Text style={styles.addrLine}>{a.line2}</Text>
                    <Text style={styles.addrLine}>{t('Phone Label', {phone: a.phone})}</Text>
                  </View>

                  <View style={styles.divider} />

                  <View style={styles.actionsRow}>
                    <Pressable onPress={() => openEdit(a)} style={({pressed}) => [pressed && styles.pressedLink]}>
                      <Text style={styles.actionLink}>{t('Edit Address')}</Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        Alert.alert(t('Delete Address'), t('Delete Address Confirm'), [
                          {text: t('Cancel'), style: 'cancel'},
                          {text: t('Delete'), style: 'destructive', onPress: () => deleteAddress(a)},
                        ])
                      }
                      style={({pressed}) => [pressed && styles.pressedLink]}>
                      <Text style={[styles.actionLink, styles.deleteLink]}>{t('Delete')}</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>{t('Order Summary')}</Text>

          {!cartItems.length ? (
            <Text style={styles.summaryEmptyText}>{cartLoading ? t('Loading...') : t('Cart is Empty')}</Text>
          ) : null}

          {cartItems.map((it, idx) => {
            const name =
              it?.product_name ??
              it?.name ??
              it?.product?.name ??
              it?.title ??
              '-';
            const qty = Number(it?.quantity ?? it?.qty ?? it?.count ?? 0) || 0;
            const subtotal = it?.subtotal ?? it?.line_subtotal ?? it?.line_total ?? it?.total ?? '';
            return (
              <View key={String(it?.id ?? it?.product_id ?? idx)} style={styles.cartTextRow}>
                <Text style={styles.cartTextLeft} numberOfLines={1}>
                  {String(name)}{qty ? ` x ${qty}` : ''}
                </Text>
                <Text style={styles.cartTextRight}>{formatPrice(subtotal, {fallback: '-'})}</Text>
              </View>
            );
          })}

          <View style={styles.summaryDivider} />

          <View style={styles.totalLine}>
            <Text style={styles.totalLabelMuted}>{t('Product Subtotal')}</Text>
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

        <View style={styles.bottomRow}>
          <Pressable
            onPress={() => navigation?.navigate?.('Cart')}
            style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
            <Text style={styles.outlineArrow}>←</Text>
            <Text style={styles.outlineText}>{t('Back to cart')}</Text>
          </Pressable>

          <Pressable
            onPress={() => navigation?.navigate?.('Payment')}
            style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
            <Text style={styles.outlineText}>{t('Continue to Payment')}</Text>
            <Text style={styles.outlineArrow}>→</Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={addOpen}
        animationType="slide"
        transparent={false}
        onRequestClose={() => {
          setAddOpen(false);
          resetAddForm();
        }}>
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <Pressable
              onPress={() => {
                setAddOpen(false);
                resetAddForm();
              }}
              hitSlop={10}
              style={({pressed}) => [styles.modalBack, pressed && styles.pressed]}>
              <Text style={styles.modalBackText}>←</Text>
            </Pressable>
            <Text style={styles.modalTitle}>{editId ? t('Edit Address') : t('Add Address')}</Text>
            <View style={styles.modalRightSpace} />
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <Textbox
              label={`${t('Address Type')} *`}
              placeholder={t('Address Type')}
              value={addressType}
              onChangeText={setAddressType}
            />
            <Textbox
              label={`${t('Full Name')} *`}
              placeholder={t('Full Name')}
              value={fullName}
              onChangeText={setFullName}
            />
            <Textbox
              label={`${t('Street Address')} *`}
              placeholder={t('Street Address')}
              value={street}
              onChangeText={setStreet}
            />
            <Textbox label={`${t('City')} *`} placeholder={t('City')} value={city} onChangeText={setCity} />
            <Textbox label={`${t('State')} *`} placeholder={t('State')} value={state} onChangeText={setState} />
            <Textbox
              label={`${t('Zip/Pincode')} *`}
              placeholder={t('Zip/Pincode')}
              value={pincode}
              onChangeText={setPincode}
              keyboardType="number-pad"
            />
            <Textbox
              label={`${t('Mobile No.')} *`}
              placeholder={t('Mobile No.')}
              value={mobile}
              onChangeText={v => setMobile(sanitizeMobile(v))}
              keyboardType="phone-pad"
              maxLength={MOBILE_MAX_LENGTH}
            />

            <Pressable
              onPress={() => setDefaultAddress(v => (Number(v) === 1 ? 0 : 1))}
              style={({pressed}) => [styles.checkRow, pressed && styles.pressed]}>
              <View style={[styles.checkBox, Number(defaultAddress) === 1 && styles.checkBoxChecked]}>
                {Number(defaultAddress) === 1 ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.checkLabel}>{t('Default Address')}</Text>
            </Pressable>

            <Buttonyellow
              title={saving ? t('Saving...') : editId ? t('Update Address') : t('Save Address')}
              disabled={saving}
              onPress={saveAddress}
              style={styles.saveBtn}
            />
          </ScrollView>
        </View>
      </Modal>
    </ScreenWrapper>
  );
};

export default Deliveryaddress;

const styles = StyleSheet.create({
  content: {
    flex: 1,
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

  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.4),
  },
  savedTitle: {
    fontSize: fp(1.5),
    fontWeight: '900',
    color: '#111118',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(2),
    paddingHorizontal: wp(3.2),
    paddingVertical: hp(0.75),
  },
  addPlus: {
    fontSize: fp(1.7),
    fontWeight: '900',
    color: '#443297',
    marginRight: wp(1.6),
    marginTop: -hp(0.1),
  },
  addText: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#443297',
  },

  addrScrollWrap: {
    maxHeight: hp(33),
    marginBottom: hp(2),
  },

  addrList: {
    gap: hp(1.6),
    marginBottom: hp(2),
  },
  emptyText: {
    fontSize: fp(1.35),
    fontWeight: '700',
    color: '#6C6C7A',
    textAlign: 'center',
    paddingVertical: hp(2),
  },
  card: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(3),
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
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
    width: wp(5.6),
    height: wp(5.6),
    borderRadius: wp(2.8),
    borderWidth: 2,
    borderColor: '#9A9AAE',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  radioOuterSelected: {
    borderColor: '#443297',
  },
  radioInner: {
    width: wp(3),
    height: wp(3),
    borderRadius: wp(1.5),
    backgroundColor: '#443297',
  },
  radioSpinner: {
    transform: [{scale: 0.7}],
  },
  tagText: {
    fontSize: fp(1.75),
    fontWeight: '800',
    color: '#111118',
  },
  badge: {
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.35),
    borderRadius: wp(10),
    backgroundColor: '#EDEBFF',
  },
  badgeText: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#443297',
  },
  body: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.5),
  },
  addressTypeText: {
    fontSize: fp(1.2),
    fontWeight: '800',
    color: '#6C6C7A',
    marginBottom: hp(0.4),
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

  divider: {
    height: 1,
    backgroundColor: '#E6E8F0',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.1),
  },
  pressedLink: {
    opacity: 0.7,
  },
  actionLink: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#443297',
  },
  deleteLink: {
    color: '#D11A2A',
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
  cartTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(0.9),
  },
  cartTextLeft: {
    flex: 1,
    paddingRight: wp(3),
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#111118',
  },
  cartTextRight: {
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#111118',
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
    marginTop: 'auto',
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

  modalScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    height: hp(8),
    paddingHorizontal: wp(5),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  modalBack: {
    width: wp(10),
    height: hp(5),
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  modalBackText: {
    fontSize: fp(2.2),
    fontWeight: '900',
    color: '#111118',
  },
  modalTitle: {
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#111118',
  },
  modalRightSpace: {
    width: wp(10),
  },
  modalScroll: {
    flex: 1,
  },
  modalContent: {
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
    paddingBottom: hp(3),
    gap: hp(1.4),
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp(0.8),
  },
  checkBox: {
    width: wp(5),
    height: wp(5),
    borderRadius: wp(1),
    borderWidth: 1.5,
    borderColor: '#111118',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
  },
  checkBoxChecked: {
    backgroundColor: '#111118',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: fp(1.3),
    fontWeight: '900',
  },
  checkLabel: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#111118',
  },
  saveBtn: {
    marginTop: hp(1.4),
  },
});
