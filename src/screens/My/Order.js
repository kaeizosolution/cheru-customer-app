import React, {useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import {launchImageLibrary} from 'react-native-image-picker';
import {Dropdown} from 'react-native-element-dropdown';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken} from '../../helpers/Auth';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';
import {translateStatus} from '../../helpers/Status';

const Order = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const {formatPrice} = useCurrency();
  const [loading, setLoading] = useState(false);
  const [apiOrders, setApiOrders] = useState([]);
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailOrderId, setDetailOrderId] = useState(null);
  const [visibleCount, setVisibleCount] = useState(15);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewOrderId, setReviewOrderId] = useState(null);
  const [orderProducts, setOrderProducts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedProductName, setSelectedProductName] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelOrderId, setCancelOrderId] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [returnOrderId, setReturnOrderId] = useState(null);
  const [returnOrderItemId, setReturnOrderItemId] = useState(null);
  const [returnProducts, setReturnProducts] = useState([]);
  const [returnReason, setReturnReason] = useState('');
  const [returnComment, setReturnComment] = useState('');
  const [returnImage, setReturnImage] = useState(null);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnedOrderIds, setReturnedOrderIds] = useState(new Set());

  const returnReasons = [
    'Damaged Product',
    'Wrong Item',
    'Not as Described',
    'Defective',
    'Quality Issue',
    'Size/Fit Issue',
    'Color Mismatch',
    'Missing Parts',
    'Other',
  ];

  const toSentenceCase = value => {
    const s = String(value || '')
      .trim()
      .replace(/[_-]+/g, ' ')
      .toLowerCase();
    if (!s) {
      return '';
    }
    return s.charAt(0).toUpperCase() + s.slice(1);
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
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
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

  const openReviewModal = async orderId => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;

    setReviewOrderId(orderId);
    setReviewModalVisible(true);
    setReviewLoading(true);
    setOrderProducts([]);
    setSelectedProductId('');
    setSelectedProductName('');
    setShowProductDropdown(false);
    setRating(5);
    setReviewTitle('');
    setReviewText('');

    try {
      const body = new FormData();
      body.append('order_id', String(orderId));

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
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load order products');
        showToast(msg);
        setReviewModalVisible(false);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const items = Array.isArray(data?.items) ? data.items : [];
      setOrderProducts(items);
      if (items.length > 0) {
        setSelectedProductId(String(items[0].product_id));
        setSelectedProductName(String(items[0].name));
      }
    } catch (e) {
      showToast(t('Network error. Please try again'));
      setReviewModalVisible(false);
    } finally {
      setReviewLoading(false);
    }
  };

  const onSubmitReview = async () => {
    if (!selectedProductId) {
      Alert.alert(t('Review'), t('Please select a product'));
      return;
    }
    const txt = String(reviewText || '').trim();
    if (!txt) {
      Alert.alert(t('Review'), t('Review comment is mandatory'));
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;

    try {
      setSubmittingReview(true);
      const body = new FormData();
      body.append('product_id', String(selectedProductId));
      body.append('rating', String(rating));
      body.append('title', String(reviewTitle || '').trim());
      body.append('review', txt);

      const res = await fetch(`${APIURL}/api/v1/Products/add_review`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: authValue,
          token: String(token),
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || String(json.message).toLowerCase().includes('success'));
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to submit review');
        Alert.alert(t('Review'), msg);
        return;
      }

      showToast(t('Review Successfully Submitted'));
      setReviewModalVisible(false);
    } catch (e) {
      Alert.alert(t('Review'), t('Network error. Please try again'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const openCancelOrderModal = orderId => {
    setCancelOrderId(orderId);
    setCancelReason('');
    setCancelModalVisible(true);
  };

  const onSubmitCancelOrder = async () => {
    const reasonTxt = String(cancelReason || '').trim();
    if (!reasonTxt) {
      Alert.alert(t('Cancel Order'), t('Cancellation reason is mandatory'));
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;

    try {
      setSubmittingCancel(true);
      const body = new FormData();
      body.append('order_id', String(cancelOrderId));
      body.append('reason', reasonTxt);

      const res = await fetch(`${APIURL}/api/v1/Orders/cancel`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: authValue,
          token: String(token),
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || String(json.message).toLowerCase().includes('success'));
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to cancel order');
        Alert.alert(t('Cancel Order'), msg);
        return;
      }

      showToast(t('Order has been cancelled'));
      setCancelModalVisible(false);
      loadOrders(activeTab.toLowerCase());
    } catch (e) {
      Alert.alert(t('Cancel Order'), t('Network error. Please try again'));
    } finally {
      setSubmittingCancel(false);
    }
  };

  const openReturnModal = async orderId => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;

    setReturnOrderId(orderId);
    setReturnOrderItemId(null);
    setReturnProducts([]);
    setReturnReason('');
    setReturnComment('');
    setReturnImage(null);
    setReturnModalVisible(true);
    setSubmittingReturn(true);

    try {
      const body = new FormData();
      body.append('order_id', String(orderId));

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
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load order products');
        showToast(msg);
        setReturnModalVisible(false);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const items = Array.isArray(data?.items) ? data.items : [];
      setReturnProducts(items);
      if (items.length > 0) {
        setReturnOrderItemId(String(items[0].order_item_id ?? items[0].id));
      }
    } catch (e) {
      showToast(t('Network error. Please try again'));
      setReturnModalVisible(false);
    } finally {
      setSubmittingReturn(false);
    }
  };

  const closeReturnModal = () => {
    setReturnModalVisible(false);
    setReturnOrderId(null);
    setReturnOrderItemId(null);
    setReturnProducts([]);
    setReturnReason('');
    setReturnComment('');
    setReturnImage(null);
  };

  const handleImageUpload = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        selectionLimit: 1,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        Alert.alert(t('Error'), result.errorMessage);
        return;
      }

      if (result.assets && result.assets.length > 0) {
        setReturnImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert(t('Error'), t('Failed to pick image'));
    }
  };

  const onSubmitReturn = async () => {
    if (!returnOrderItemId) {
      Alert.alert(t('Return Request'), t('Please select a product'));
      return;
    }
    const reasonTxt = String(returnReason || '').trim();
    if (!reasonTxt) {
      Alert.alert(t('Return Request'), t('Please select a reason'));
      return;
    }
    const commentTxt = String(returnComment || '').trim();
    if (!commentTxt) {
      Alert.alert(t('Return Request'), t('Description is mandatory'));
      return;
    }

    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;

    try {
      setSubmittingReturn(true);
      const body = new FormData();
      body.append('order_id', String(returnOrderId));
      body.append('order_item_id', String(returnOrderItemId));
      body.append('reason', reasonTxt);
      body.append('description', commentTxt);
      if (returnImage) {
        body.append('image_proof', {
          uri: returnImage,
          type: 'image/jpeg',
          name: 'return_image.jpg',
        });
      }

      const res = await fetch(`${APIURL}/api/v1/Returns/request`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: authValue,
          token: String(token),
          'Content-Type': 'multipart/form-data',
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || String(json.message).toLowerCase().includes('success'));
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to submit return request');
        Alert.alert(t('Return Request'), msg);
        return;
      }

      showToast(t('Return request has been submitted successfully'));
      setReturnedOrderIds(prev => new Set([...prev, String(returnOrderId)]));
      closeReturnModal();
      openOrderDetail(returnOrderId);
    } catch (e) {
      Alert.alert(t('Return Request'), t('Network error. Please try again'));
    } finally {
      setSubmittingReturn(false);
    }
  };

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

  const tabs = useMemo(() => ['All', 'Active', 'Completed', 'Cancelled'], []);
  const [activeTab, setActiveTab] = useState('All');

  const loadOrders = async (filter = 'all') => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${APIURL}/api/v1/orders/list`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({filter}),
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load orders');
        showToast(msg);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const ordersPayload = data?.orders ?? data ?? [];
      setApiOrders(Array.isArray(ordersPayload) ? ordersPayload : []);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const filterValue = activeTab.toLowerCase();
    loadOrders(filterValue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, i18n.language]);

  const orders = useMemo(() => {
    return apiOrders.map((o, idx) => {
      const statusRaw = o?.order_status || o?.status || 'Confirmed';
      const orderId = o?.order_id ?? o?.id;
      return {
        id: orderId != null ? String(orderId) : String(idx),
        code: o?.order_no ? t('Order Number', {id: o.order_no}) : o?.code || t('Order Number', {id: idx + 1}),
        date: o?.order_date || o?.date || o?.created_at || '-',
        total:
          o?.total_amount != null
            ? formatPrice(o.total_amount, {fallback: String(o.total_amount)})
            : o?.final_amount != null
              ? formatPrice(o.final_amount, {fallback: String(o.final_amount)})
              : o?.total != null
                ? formatPrice(o.total, {fallback: String(o.total)})
                : '-',
        statusRaw,
        status: translateStatus(t, toSentenceCase(statusRaw)) || t('Status confirmed'),
        type: 'All',
      };
    });
  }, [apiOrders, t, formatPrice]);

  const filteredOrders = useMemo(() => {
    return orders;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    return filteredOrders.slice(0, Math.max(0, Number(visibleCount) || 0));
  }, [filteredOrders, visibleCount]);

  useEffect(() => {
    setVisibleCount(15);
  }, [activeTab]);

  const statusStyles = status => {
    const s = String(status || '').trim().toLowerCase();
    if (s === 'pending') {
      return {bg: '#FFF3E0', fg: '#E67E22'};
    }
    if (s === 'in process' || s === 'in_process' || s === 'processing') {
      return {bg: '#E6F0FF', fg: '#2D6CDF'};
    }
    if (s === 'shipped') {
      return {bg: '#E9E8FF', fg: '#443297'};
    }
    if (s === 'delivered') {
      return {bg: '#E7F7EF', fg: '#1E7A49'};
    }
    if (s === 'cancelled' || s === 'canceled') {
      return {bg: '#FFE8E8', fg: '#D93025'};
    }
    return {bg: '#F3F4F8', fg: '#111118'};
  };

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={t('My Order')} onBack={onBack} />

      <Modal
        visible={reviewModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReviewModalVisible(false)}>
        <View style={styles.reviewModalOverlay}>
          <View style={styles.reviewModalCard}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('Write a Review')}</Text>
              <Pressable
                onPress={() => setReviewModalVisible(false)}
                hitSlop={10}
                style={({pressed}) => [styles.modalClose, pressed && styles.pressed]}>
                <Text style={styles.modalCloseTxt}>×</Text>
              </Pressable>
            </View>

            {reviewLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="small" color="#3F2E93" />
                <Text style={styles.modalLoadingTxt}>{t('Loading products...')}</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.reviewModalBody}>
                {/* Select Product */}
                <Text style={styles.fieldLabel}>{t('Select Product')} *</Text>
                <Pressable
                  onPress={() => setShowProductDropdown(!showProductDropdown)}
                  style={styles.dropdownTrigger}>
                  <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                    {selectedProductName || t('Select a product')}
                  </Text>
                  <Text style={styles.dropdownArrow}>{showProductDropdown ? '▲' : '∨'}</Text>
                </Pressable>

                {showProductDropdown && (
                  <View style={styles.dropdownList}>
                    {orderProducts.length > 0 ? (
                      orderProducts.map(p => (
                        <Pressable
                          key={String(p.product_id)}
                          onPress={() => {
                            setSelectedProductId(String(p.product_id));
                            setSelectedProductName(String(p.name));
                            setShowProductDropdown(false);
                          }}
                          style={styles.dropdownItem}>
                          <Text style={styles.dropdownItemText} numberOfLines={2}>
                            {String(p.name)}
                          </Text>
                        </Pressable>
                      ))
                    ) : (
                      <Text style={styles.emptyDropdownText}>{t('No products found')}</Text>
                    )}
                  </View>
                )}

                {/* Rating */}
                <Text style={styles.ratingTitle}>{t('Your Rating')}</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map(val => (
                    <Pressable key={val} onPress={() => setRating(val)} hitSlop={12}>
                      <Text style={[styles.starIcon, rating >= val ? styles.starIconActive : null]}>
                        {rating >= val ? '★' : '☆'}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {/* Title */}
                <Text style={styles.fieldLabel}>{t('Title (Optional)')}</Text>
                <TextInput
                  style={styles.inputField}
                  placeholder={t('Summary of your review')}
                  placeholderTextColor="#9B9BAB"
                  value={reviewTitle}
                  onChangeText={setReviewTitle}
                />

                {/* Review message */}
                <Text style={styles.fieldLabel}>{t('Review')} *</Text>
                <TextInput
                  style={styles.reviewInputText}
                  placeholder={t('What did you like or dislike?')}
                  placeholderTextColor="#9B9BAB"
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  value={reviewText}
                  onChangeText={setReviewText}
                />

                {/* Submit button */}
                <Pressable
                  disabled={submittingReview}
                  onPress={onSubmitReview}
                  style={({pressed}) => [styles.submitReviewBtn, pressed && styles.pressedBtn]}>
                  <Text style={styles.submitReviewText}>
                    {submittingReview ? t('Submitting...') : t('Submit Review')}
                  </Text>
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={cancelModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelModalVisible(false)}>
        <View style={styles.cancelModalOverlay}>
          <View style={styles.cancelModalCard}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('Cancel Order')}</Text>
              <Pressable
                onPress={() => setCancelModalVisible(false)}
                hitSlop={10}
                style={({pressed}) => [styles.modalClose, pressed && styles.pressed]}>
                <Text style={styles.modalCloseTxt}>×</Text>
              </Pressable>
            </View>

            <View style={styles.cancelModalBody}>
              <Text style={styles.cancelFieldLabel}>{t('Reason')}</Text>
              <TextInput
                style={styles.cancelInputText}
                placeholder={t('Write reason for cancellation...')}
                placeholderTextColor="#9B9BAB"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                value={cancelReason}
                onChangeText={setCancelReason}
              />

              {/* Footer row with Close and Cancel Order */}
              <View style={styles.cancelFooterRow}>
                <Pressable
                  onPress={() => setCancelModalVisible(false)}
                  style={({pressed}) => [styles.cancelCloseBtn, pressed && styles.pressedBtn]}>
                  <Text style={styles.cancelCloseBtnText}>{t('Close')}</Text>
                </Pressable>

                <Pressable
                  disabled={submittingCancel}
                  onPress={onSubmitCancelOrder}
                  style={({pressed}) => [
                    styles.cancelConfirmBtn,
                    pressed && styles.pressedBtn,
                    submittingCancel && styles.disabledBtn,
                  ]}>
                  <Text style={styles.cancelConfirmBtnText}>
                    {submittingCancel ? t('Cancelling...') : t('Cancel Order')}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={returnModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeReturnModal}>
        <View style={styles.cancelModalOverlay}>
          <View style={styles.cancelModalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('Return Request')}</Text>
              <Pressable
                onPress={closeReturnModal}
                hitSlop={10}
                style={({pressed}) => [styles.modalClose, pressed && styles.pressed]}>
                <Text style={styles.modalCloseTxt}>×</Text>
              </Pressable>
            </View>

            <View style={styles.cancelModalBody}>
              <Text style={styles.cancelFieldLabel}>{t('Select Product')} *</Text>
              <Dropdown
                style={styles.dropdown}
                placeholderStyle={styles.placeholderStyle}
                selectedTextStyle={styles.selectedTextStyle}
                inputSearchStyle={styles.inputSearchStyle}
                data={returnProducts.map(item => ({
                  label: item.name,
                  value: String(item.order_item_id ?? item.id),
                }))}
                search
                maxHeight={300}
                labelField="label"
                valueField="value"
                placeholder={t('Select a product')}
                searchPlaceholder={t('Search...')}
                value={returnOrderItemId}
                onChange={item => {
                  setReturnOrderItemId(item.value);
                }}
              />

              <Text style={[styles.cancelFieldLabel, {marginTop: hp(1.6)}]}>{t('Reason')} *</Text>
              <Dropdown
                style={styles.dropdown}
                placeholderStyle={styles.placeholderStyle}
                selectedTextStyle={styles.selectedTextStyle}
                data={returnReasons.map(reason => ({
                  label: t(reason),
                  value: reason,
                }))}
                maxHeight={300}
                labelField="label"
                valueField="value"
                placeholder={t('Select reason')}
                value={returnReason}
                onChange={item => {
                  setReturnReason(item.value);
                }}
              />

              <Text style={[styles.cancelFieldLabel, {marginTop: hp(1.6)}]}>{t('Description')} *</Text>
              <TextInput
                style={styles.cancelInputText}
                placeholder={t('Write your description here...')}
                placeholderTextColor="#9B9BAB"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                value={returnComment}
                onChangeText={setReturnComment}
              />

              <Text style={[styles.cancelFieldLabel, {marginTop: hp(1.6)}]}>{t('Upload Image (Optional)')}</Text>
              <Pressable
                onPress={handleImageUpload}
                style={({pressed}) => [styles.uploadImageBtn, pressed && styles.pressed]}>
                {returnImage ? (
                  <Image source={{uri: returnImage}} style={styles.uploadedImageThumbnail} />
                ) : (
                  <Text style={styles.uploadImageText}>{t('Tap to upload image')}</Text>
                )}
              </Pressable>

              <View style={styles.cancelFooterRow}>
                <Pressable
                  onPress={closeReturnModal}
                  style={({pressed}) => [styles.cancelCloseBtn, pressed && styles.pressedBtn]}>
                  <Text style={styles.cancelCloseBtnText}>{t('Close')}</Text>
                </Pressable>

                <Pressable
                  disabled={submittingReturn}
                  onPress={onSubmitReturn}
                  style={({pressed}) => [
                    styles.cancelConfirmBtn,
                    pressed && styles.pressedBtn,
                    submittingReturn && styles.disabledBtn,
                  ]}>
                  <Text style={styles.cancelConfirmBtnText}>
                    {submittingReturn ? t('Submitting...') : t('Submit')}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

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

                {String(detailData?.order?.order_status ?? '').trim().toLowerCase() === 'delivered' && !returnedOrderIds.has(String(detailOrderId)) ? (
                  <View style={styles.blockCard}>
                    <Pressable
                      onPress={() => openReturnModal(detailOrderId)}
                      style={({pressed}) => [styles.returnBtn, pressed && styles.pressedBtn]}>
                      <Text style={styles.returnBtnText}>{t('Return')}</Text>
                    </Pressable>
                  </View>
                ) : null}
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
        <Text style={styles.desc}>{t('Orders Desc')}</Text>

        <View style={styles.tabsRow}>
          {tabs.map(tab => {
            const active = tab === activeTab;
            return (
              <Pressable
                key={tab}
                onPress={() => {
                  setActiveTab(tab);
                }}
                hitSlop={8}
                style={({pressed}) => [styles.tabBtn, pressed && styles.pressed]}>
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{t(tab)}</Text>
                {active ? <View style={styles.tabUnderline} /> : null}
              </Pressable>
            );
          })}
        </View>

        <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
          {visibleOrders.length ? (
            visibleOrders.map(o => {
              const st = statusStyles(o.statusRaw);
              return (
                <View key={o.id} style={styles.orderRow}>
                  <View style={styles.left}>
                    <Text style={styles.orderCode}>{o.code}</Text>

                    <Text style={styles.meta}>
                      {t('Order Date')} <Text style={styles.metaBold}>{o.date}</Text>
                    </Text>
                    <Text style={styles.meta}>
                      {t('Order Amount')} <Text style={styles.metaBold}>{o.total}</Text>
                    </Text>

                    <View style={styles.statusRow}>
                      <Text style={styles.statusLabel}>{t('Status')}</Text>
                      <View style={[styles.statusPill, {backgroundColor: st.bg}]}>
                        <Text style={[styles.statusText, {color: st.fg}]}>{o.status}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.right}>
                    <Pressable
                      onPress={() => openOrderDetail(o.id)}
                      style={({pressed}) => [styles.outlineBtn, pressed && styles.pressedBtn]}>
                      <Text style={styles.outlineText}>{t('View Details')}</Text>
                    </Pressable>
                    {String(o.statusRaw).trim().toLowerCase() === 'delivered' ? (
                      <Pressable
                        onPress={() => openReviewModal(o.id)}
                        style={({pressed}) => [styles.reviewActionBtn, pressed && styles.pressedBtn]}>
                        <Text style={styles.reviewActionText}>{t('Write Review')}</Text>
                      </Pressable>
                    ) : null}
                    {String(o.statusRaw).trim().toLowerCase() === 'pending' ? (
                      <Pressable
                        onPress={() => openCancelOrderModal(o.id)}
                        style={({pressed}) => [styles.cancelActionBtn, pressed && styles.pressedBtn]}>
                        <Text style={styles.cancelActionText}>{t('Cancel Order')}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })
          ) : (
            <Text style={styles.emptyText}>{loading ? t('Loading...') : t('No orders found')}</Text>
          )}

          {filteredOrders.length > visibleCount ? (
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

export default Order;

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
    paddingTop: hp(1.8),
  },
  desc: {
    fontSize: fp(1.35),
    fontWeight: '600',
    color: '#111118',
    marginBottom: hp(1.6),
  },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: hp(1.2),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  tabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: wp(16),
  },
  tabText: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  tabTextActive: {
    color: '#443297',
  },
  tabUnderline: {
    marginTop: hp(0.5),
    height: hp(0.3),
    borderRadius: hp(0.2),
    width: wp(9),
    backgroundColor: '#443297',
  },
  list: {
    flex: 1,
    paddingTop: hp(1.2),
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: hp(1.2),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  left: {
    flex: 1,
    paddingRight: wp(3),
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    gap: hp(1),
  },
  orderCode: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.4),
  },
  meta: {
    fontSize: fp(1.1),
    fontWeight: '600',
    color: '#6C6C7A',
    marginBottom: hp(0.2),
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
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#443297',
    borderRadius: wp(5),
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.55),
    minWidth: wp(25),
    alignItems: 'center',
  },
  outlineText: {
    fontSize: fp(1.05),
    fontWeight: '800',
    color: '#443297',
  },
  pressed: {
    opacity: 0.75,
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
  reviewActionBtn: {
    borderWidth: 1,
    borderColor: '#F5C34B',
    backgroundColor: '#FFFBE6',
    borderRadius: wp(5),
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.55),
    minWidth: wp(25),
    alignItems: 'center',
    marginTop: hp(0.6),
  },
  reviewActionText: {
    fontSize: fp(1.05),
    fontWeight: '800',
    color: '#D4AF37',
  },
  reviewModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewModalCard: {
    backgroundColor: '#FFFFFF',
    width: wp(90),
    maxHeight: hp(85),
    borderRadius: wp(4),
    paddingTop: hp(1.4),
    paddingBottom: hp(2),
  },
  reviewModalBody: {
    paddingHorizontal: wp(6),
    paddingTop: hp(1.6),
    paddingBottom: hp(2),
  },
  fieldLabel: {
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#6C6C7A',
    marginBottom: hp(0.8),
    marginTop: hp(1.5),
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: wp(2),
    paddingHorizontal: wp(4),
    height: hp(6),
    backgroundColor: '#FFFFFF',
  },
  dropdownTriggerText: {
    fontSize: fp(1.35),
    fontWeight: '600',
    color: '#111118',
    flex: 1,
    paddingRight: wp(2),
  },
  dropdownArrow: {
    fontSize: fp(1.5),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  dropdownList: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderTopWidth: 0,
    borderRadius: wp(2),
    backgroundColor: '#FAFAFA',
    maxHeight: hp(18),
    overflow: 'scroll',
    marginTop: hp(0.2),
  },
  dropdownItem: {
    paddingVertical: hp(1.2),
    paddingHorizontal: wp(4),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  dropdownItemText: {
    fontSize: fp(1.25),
    color: '#111118',
    fontWeight: '500',
  },
  emptyDropdownText: {
    paddingVertical: hp(1.5),
    textAlign: 'center',
    fontSize: fp(1.25),
    color: '#6C6C7A',
    fontStyle: 'italic',
  },
  ratingTitle: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#6C6C7A',
    textAlign: 'center',
    marginTop: hp(2),
    marginBottom: hp(0.6),
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: wp(4),
    marginBottom: hp(1.5),
  },
  starIcon: {
    fontSize: fp(3.5),
    color: '#E0E0E0',
  },
  starIconActive: {
    color: '#F5C34B',
  },
  inputField: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: wp(2),
    paddingHorizontal: wp(4),
    height: hp(6),
    fontSize: fp(1.4),
    color: '#111118',
    fontWeight: '600',
  },
  reviewInputText: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: wp(2),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1),
    height: hp(12),
    fontSize: fp(1.4),
    color: '#111118',
    fontWeight: '600',
  },
  submitReviewBtn: {
    backgroundColor: '#F5C34B',
    borderRadius: wp(2),
    height: hp(6.2),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp(2.5),
  },
  submitReviewText: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#111118',
  },
  cancelActionBtn: {
    borderWidth: 1,
    borderColor: '#D93025',
    backgroundColor: '#FFE8E8',
    borderRadius: wp(5),
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.55),
    minWidth: wp(25),
    alignItems: 'center',
    marginTop: hp(0.6),
  },
  cancelActionText: {
    fontSize: fp(1.05),
    fontWeight: '800',
    color: '#D93025',
  },
  cancelModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelModalCard: {
    backgroundColor: '#FFFFFF',
    width: wp(90),
    borderRadius: wp(4),
    paddingTop: hp(1.4),
    paddingBottom: hp(2),
  },
  cancelModalBody: {
    paddingHorizontal: wp(6),
    paddingTop: hp(1.6),
  },
  cancelFieldLabel: {
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#6C6C7A',
    marginBottom: hp(0.8),
  },
  cancelInputText: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: wp(2),
    paddingHorizontal: wp(4),
    paddingVertical: hp(1),
    height: hp(6),
    fontSize: fp(1.4),
    color: '#111118',
    fontWeight: '600',
    marginBottom: hp(2.5),
  },
  cancelFooterRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    columnGap: wp(4),
    marginTop: hp(1),
    marginBottom: hp(0.5),
  },
  cancelCloseBtn: {
    backgroundColor: '#F3F4F8',
    borderRadius: wp(2),
    paddingHorizontal: wp(6),
    paddingVertical: hp(1.2),
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: wp(22),
  },
  cancelCloseBtnText: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#111118',
  },
  cancelConfirmBtn: {
    backgroundColor: '#F5C34B',
    borderRadius: wp(2),
    paddingHorizontal: wp(6),
    paddingVertical: hp(1.2),
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: wp(30),
  },
  cancelConfirmBtnText: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#111118',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  returnBtn: {
    backgroundColor: '#443297',
    borderRadius: wp(2),
    paddingVertical: hp(1.2),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp(1),
  },
  returnBtnText: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  cancelInputTextValue: {
    fontSize: fp(1.4),
    color: '#111118',
    fontWeight: '600',
  },
  cancelInputTextPlaceholder: {
    fontSize: fp(1.4),
    color: '#9B9BAB',
    fontWeight: '600',
  },
  dropdownList: {
    borderWidth: 1,
    borderColor: '#CCCCCC',
    borderRadius: wp(2),
    marginTop: hp(0.5),
    backgroundColor: '#FFFFFF',
    maxHeight: hp(15),
  },
  dropdownItem: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.2),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  dropdownItemText: {
    fontSize: fp(1.3),
    fontWeight: '600',
    color: '#111118',
  },
  uploadImageBtn: {
    borderWidth: 2,
    borderColor: '#CCCCCC',
    borderStyle: 'dashed',
    borderRadius: wp(2),
    paddingVertical: hp(2),
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadedImageThumbnail: {
    width: wp(30),
    height: wp(30),
    resizeMode: 'cover',
    borderRadius: wp(2),
  },
  uploadImageText: {
    fontSize: fp(1.2),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  dropdown: {
    height: hp(6),
    borderColor: '#CCCCCC',
    borderWidth: 1,
    borderRadius: wp(2),
    paddingHorizontal: wp(4),
    marginBottom: hp(2.5),
  },
  placeholderStyle: {
    fontSize: fp(1.4),
    color: '#9B9BAB',
    fontWeight: '600',
  },
  selectedTextStyle: {
    fontSize: fp(1.4),
    color: '#111118',
    fontWeight: '600',
  },
  inputSearchStyle: {
    height: hp(5),
    fontSize: fp(1.3),
  },
});
