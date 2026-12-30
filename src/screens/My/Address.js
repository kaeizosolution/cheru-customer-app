import React, {useEffect, useMemo, useState} from 'react';
import {Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, ToastAndroid, View} from 'react-native';
import Header from '../../components/Header';
import Buttonyellow from '../../components/Buttonyellow';
import ScreenWrapper from '../../components/ScreenWrapper';
import Textbox from '../../components/Textbox';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {MOBILE_MAX_LENGTH, sanitizeMobile} from '../../helpers/Mobile';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';

const Address = ({navigation}) => {
  const {t} = useTranslation();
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
  const [saving, setSaving] = useState(false);

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(msg, ToastAndroid.SHORT);
    } else {
      Alert.alert(msg);
    }
  };

  const setDefault = async addr => {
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
        const msg = (json && (json.message || json.error)) || t('Failed to set default address');
        showToast(msg);
        return;
      }

      showToast(t('Default address updated'));
      loadAddresses();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    }
  };

  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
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
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const listPayload = data?.addresses ?? data ?? [];
      setApiAddresses(Array.isArray(listPayload) ? listPayload : []);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const openEdit = addr => {
    setEditId(addr?.id ?? null);
    setAddressType(addr?.address_type || '');
    setFullName(addr?.name || '');
    setStreet(addr?.line1 || '');

    const cityState = String(addr?.line2 || '');
    const parts = cityState.split('-');
    const left = String(parts[0] || '').trim();
    const pin = String(parts[1] || '').trim();
    const leftParts = left.split(',').map(s => s.trim()).filter(Boolean);
    setCity(leftParts[0] || '');
    setState(leftParts[1] || '');
    setPincode(pin || '');

    setMobile(addr?.phone || '');
    setDefaultAddress(addr?.isDefault ? 1 : 0);
    setAddOpen(true);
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
      const endpoint = isEdit
        ? `${APIURL}/api/v1/addresses/update`
        : `${APIURL}/api/v1/addresses/add`;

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

  const addresses = useMemo(() => {
    return apiAddresses.map((a, idx) => {
      const isDefault = String(a?.default_address) === '1' || a?.default_address === 1;
      const line1Parts = [a?.address_1, a?.address_2].filter(Boolean);
      const line2Parts = [a?.city, a?.state].filter(Boolean);
      const postcode = a?.postcode ? ` - ${a.postcode}` : '';
      const line2 = line2Parts.length ? `${line2Parts.join(', ')}${postcode}` : postcode ? postcode.replace(' - ', '') : '-';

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
    <ScreenWrapper
      topColor="#3F2E93"
      bottomColor="#FFFFFF"
      barStyle="light-content"
      backgroundColor="#FFFFFF">
      <Header title={t('Address')} onBack={onBack} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.addRow}>
          <Pressable
            onPress={openAdd}
            style={({pressed}) => [styles.addBtn, pressed && styles.pressed]}>
            <Text style={styles.addPlus}>+</Text>
            <Text style={styles.addBtnText}>{t('Add New Address')}</Text>
          </Pressable>
        </View>

        <Text style={styles.desc}>
          {t('Address Desc')}
        </Text>

        <View style={styles.list}>
          {!addresses.length ? (
            <Text style={styles.emptyText}>{loading ? t('Loading...') : t('No address found')}</Text>
          ) : null}
          {addresses.map(addr => (
            <View
              key={addr.id}
              style={[styles.card, addr.highlight && styles.cardHighlight]}>
              <View style={styles.cardTop}>
                <View style={styles.tagRow}>
                  <View style={[styles.radioOuter, addr.selected && styles.radioOuterSelected]}>
                    {addr.selected ? <View style={styles.radioInner} /> : null}
                  </View>
                  <Text style={styles.tagText}>{addr.tag}</Text>
                </View>

                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{addr.badge}</Text>
                </View>
              </View>

              <View style={styles.body}>
                <Text style={styles.addressTypeText}>{addr.address_type || '-'}</Text>
                <Text style={styles.personName}>{addr.name}</Text>
                <Text style={styles.addrLine}>{addr.line1}</Text>
                <Text style={styles.addrLine}>{addr.line2}</Text>
                <Text style={styles.addrLine}>{t('Phone Label', {phone: addr.phone})}</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.actionsRow}>
                <Pressable
                  onPress={() => openEdit(addr)}
                  style={({pressed}) => [pressed && styles.pressedLink]}>
                  <Text style={styles.actionLink}>{t('Edit Address')}</Text>
                </Pressable>

                {!addr.isDefault ? (
                  <Pressable
                    onPress={() =>
                      Alert.alert(t('Set Default'), t('Set Default Confirm'), [
                        {text: t('Cancel'), style: 'cancel'},
                        {text: t('Yes'), onPress: () => setDefault(addr)},
                      ])
                    }
                    style={({pressed}) => [pressed && styles.pressedLink]}>
                    <Text style={[styles.actionLink, styles.actionCenter]}>{t('Set Default')}</Text>
                  </Pressable>
                ) : (
                  <View style={styles.actionSpacer} />
                )}

                <Pressable
                  onPress={() =>
                    Alert.alert(t('Delete Address'), t('Delete Address Confirm'), [
                      {text: t('Cancel'), style: 'cancel'},
                      {text: t('Delete'), style: 'destructive', onPress: () => deleteAddress(addr)},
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
            <Text style={styles.modalTitle}>{editId ? t('Edit Address') : t('Add New Address')}</Text>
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

export default Address;

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.75,
  },
  content: {
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
    paddingBottom: hp(3),
  },
  addRow: {
    alignItems: 'flex-end',
    marginTop: hp(0.8),
    marginBottom: hp(1.5),
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5C34B',
    borderRadius: wp(10),
    paddingHorizontal: wp(5),
    paddingVertical: hp(0.8),
  },
  addPlus: {
    fontSize: fp(2.1),
    fontWeight: '900',
    color: '#111118',
    marginRight: wp(1.6),
    marginTop: -hp(0.1),
  },
  addBtnText: {
    fontSize: fp(1.45),
    fontWeight: '800',
    color: '#111118',
  },
  desc: {
    fontSize: fp(1.5),
    fontWeight: '500',
    color: '#6C6C7A',
    lineHeight: fp(2.25),
    marginBottom: hp(2),
  },
  list: {
    paddingBottom: hp(2),
  },
  card: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(3),
    backgroundColor: '#FFFFFF',
    marginBottom: hp(2),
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
    paddingTop: hp(1.6),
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
    fontSize: fp(1.6),
    fontWeight: '800',
    color: '#111118',
  },
  badge: {
    borderWidth: 1,
    borderColor: '#B9B9C8',
    borderRadius: wp(4),
    paddingHorizontal: wp(3),
    paddingVertical: hp(0.35),
    backgroundColor: '#F3F4F8',
  },
  badgeText: {
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  body: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.4),
    paddingBottom: hp(1.6),
  },
  personName: {
    fontSize: fp(1.65),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.6),
  },
  addressTypeText: {
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#6C6C7A',
    marginBottom: hp(0.5),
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.2),
  },
  actionLink: {
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#443297',
    textDecorationLine: 'underline',
  },
  actionCenter: {
    textAlign: 'center',
  },
  deleteLink: {
    color: '#E53935',
  },
  pressedLink: {
    opacity: 0.7,
  },
  modalScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeader: {
    height: hp(7),
    backgroundColor: '#3F2E93',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp(4),
  },
  modalBack: {
    width: wp(10),
    height: hp(5),
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  modalBackText: {
    color: '#FFFFFF',
    fontSize: fp(2.4),
    fontWeight: '900',
  },
  modalTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: fp(1.8),
    fontWeight: '900',
  },
  modalRightSpace: {
    width: wp(10),
  },
  modalScroll: {
    flex: 1,
  },
  modalContent: {
    paddingHorizontal: wp(6),
    paddingTop: hp(1.2),
    paddingBottom: hp(3),
    flexGrow: 1,
  },
  saveBtn: {
    marginTop: hp(2.8),
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp(1.8),
  },
  checkBox: {
    width: wp(5),
    height: wp(5),
    borderRadius: wp(1),
    borderWidth: 1.6,
    borderColor: '#111118',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(3),
    backgroundColor: '#FFFFFF',
  },
  checkBoxChecked: {
    backgroundColor: '#111118',
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: fp(1.4),
    fontWeight: '900',
    marginTop: -hp(0.2),
  },
  checkLabel: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#111118',
  },
  emptyText: {
    paddingVertical: hp(2.2),
    textAlign: 'center',
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  actionSpacer: {
    minWidth: wp(20),
  },
});
