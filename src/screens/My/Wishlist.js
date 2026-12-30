import React, {useEffect, useMemo, useState} from 'react';
import {FlatList, Image, Pressable, StyleSheet, Text, View} from 'react-native';
import Header from '../../components/Header';
import ScreenWrapper from '../../components/ScreenWrapper';
import Addtocartbutton from '../../components/Addtocartbutton';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {BANNERSMALL, STARFILLED, STARUNFILLED} from '../../assets/Icon';
import {APIURL} from '../../helpers/Constants';
import {getAccessToken} from '../../helpers/Auth';
import {showToast} from '../../helpers/Toast';
import {useCart} from '../../context/CartContext';
import {useWishlist} from '../../context/WishlistContext';
import {useTranslation} from 'react-i18next';
import {useCurrency} from '../../context/CurrencyContext';

const isOk = (res, json) =>
  res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

const bearer = token => (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`);

const Wishlist = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const {formatPrice} = useCurrency();
  const [loading, setLoading] = useState(false);
  const [apiWishlist, setApiWishlist] = useState([]);
  const [cartBusyId, setCartBusyId] = useState(null);
  const {refreshCartCount} = useCart();
  const {refreshWishlist} = useWishlist();

  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const loadWishlist = async () => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`${APIURL}/api/v1/wishlist`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Failed to load wishlist');
        showToast(msg);
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const listPayload = data?.wishlist ?? data?.items ?? data ?? [];
      setApiWishlist(Array.isArray(listPayload) ? listPayload : []);
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  const removeWishlistItem = async item => {
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }

    const wishlistId = item?.wishlist_id ?? item?.id;
    if (!wishlistId) {
      showToast(t('Invalid wishlist item'));
      return;
    }

    // Take it off the list right away; reload restores it if the request fails
    setApiWishlist(prev => prev.filter(w => String(w?.wishlist_id ?? w?.id) !== String(wishlistId)));

    try {
      const body = new FormData();
      body.append('wishlist_id', String(wishlistId));

      const res = await fetch(`${APIURL}/api/v1/wishlist/remove`, {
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
        const errorsPayload = json?.errors ?? json?.data?.errors;
        const errFromArray = Array.isArray(errorsPayload) && errorsPayload.length ? String(errorsPayload[0]) : '';
        const msg = errFromArray || (json && (json.message || json.error)) || t('Failed to remove item');
        showToast(msg);
        loadWishlist();
        return;
      }

      showToast(t('Removed from wishlist'));
      refreshWishlist(); // keep the hearts on other screens in sync
    } catch (e) {
      showToast(t('Network error. Please try again'));
      loadWishlist();
    }
  };

  // Variable products need options picked first, so those open the product page instead.
  const addToCart = async item => {
    const productId = item?.product_id;
    if (!productId || cartBusyId) {
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      showToast(t('Please login again'));
      navigation?.navigate?.('Login');
      return;
    }
    const headers = {Accept: 'application/json', Authorization: bearer(token), token: String(token)};

    try {
      setCartBusyId(item.id);

      const detailBody = new FormData();
      detailBody.append('product_id', String(productId));
      const detailRes = await fetch(`${APIURL}/api/v1/products/detail`, {method: 'POST', headers, body: detailBody});
      const detailJson = await detailRes.json().catch(() => null);
      const payload = detailJson?.data ?? detailJson ?? null;
      const product = payload?.product && typeof payload.product === 'object' ? payload.product : payload;
      const type = String(product?.product_type ?? product?.productType ?? product?.type ?? '').toLowerCase();

      if (!isOk(detailRes, detailJson) || type.includes('variable') || type === 'variation') {
        if (type.includes('variable') || type === 'variation') {
          showToast(t('Please select product options'));
        }
        navigation?.navigate?.('Productdesc', {product_id: productId});
        return;
      }

      const body = new FormData();
      body.append('product_id', String(productId));
      body.append('quantity', '1');
      const res = await fetch(`${APIURL}/api/v1/cart/add`, {method: 'POST', headers, body});
      const json = await res.json().catch(() => null);
      if (!isOk(res, json)) {
        showToast((json && (json.message || json.error)) || t('Unable to add to cart'));
        return;
      }

      showToast(t('Item has been added in cart'));
      refreshCartCount();
    } catch (e) {
      showToast(t('Network error. Please try again'));
    } finally {
      setCartBusyId(null);
    }
  };

  const data = useMemo(() => {
    return apiWishlist.map((w, idx) => {
      const wishlistId = w?.wishlist_id ?? w?.id ?? idx;
      const productName = w?.product_name ?? w?.name ?? '-';
      const imageUrl = w?.image_url ?? w?.thumbnail ?? w?.image ?? '';
      const priceVal = w?.sale_price ?? w?.final_price ?? w?.price ?? w?.amount;
      const originalVal = w?.original_price ?? w?.mrp;
      const offPercent = w?.off_percent ?? w?.discount_percent;
      const salePrice = priceVal != null && priceVal !== '' ? formatPrice(priceVal, {fallback: '-'}) : '-';
      const originalPrice = originalVal != null && originalVal !== '' ? formatPrice(originalVal) : '';

      return {
        id: String(wishlistId),
        wishlist_id: wishlistId,
        product_id: w?.product_id ?? w?.productId,
        brand: 'SAMSUNG',
        name: productName,
        rating: 5,
        reviewCount: 150,
        salePrice,
        originalPrice,
        offPercent: offPercent != null ? String(offPercent) : '',
        imageUrl,
        tag: w?.tag || 'CORE',
      };
    });
  }, [apiWishlist, formatPrice]);

  const renderItem = ({item}) => {
    return (
      <View style={styles.card}>
        <View style={styles.leftBlock}>
          <View style={styles.tagPill}>
            <Text style={styles.tagText}>{item.tag}</Text>
          </View>
          <Image
            source={item.imageUrl ? {uri: item.imageUrl} : BANNERSMALL}
            style={styles.productImage}
          />
        </View>

        <View style={styles.info}>
          <Text style={styles.brand} numberOfLines={1}>
            {item.brand}
          </Text>

          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>

          <View style={styles.ratingRow}>
            <View style={styles.stars}>
              {Array.from({length: 5}).map((_, idx) => {
                const filled = idx < (item.rating || 0);
                return (
                  <Image
                    key={idx}
                    source={filled ? STARFILLED : STARUNFILLED}
                    style={styles.starIcon}
                  />
                );
              })}
            </View>
            <Text style={styles.reviewCount}>
              {t('Reviews Count', {total: Number(item.reviewCount || 0).toLocaleString()})}
            </Text>
          </View>

          <Text style={styles.salePrice}>{item.salePrice}</Text>

          <View style={styles.priceRow}>
            {item.originalPrice ? <Text style={styles.originalPrice}>{item.originalPrice}</Text> : null}
            {item.offPercent ? <Text style={styles.offText}>{t('Percent Off', {percent: item.offPercent})}</Text> : null}
          </View>

          <View style={styles.actions}>
            <Addtocartbutton
              title={t('Add to Cart')}
              onPress={() => addToCart(item)}
              disabled={cartBusyId === item.id}
              width={wp(34)}
              height={hp(4)}
              style={styles.addBtn}
              textStyle={styles.addBtnText}
              iconStyle={styles.addBtnIcon}
            />

            <Pressable
              onPress={() => removeWishlistItem(item)}
              accessibilityRole="button"
              accessibilityLabel={t('Remove from wishlist')}
              style={({pressed}) => [styles.deleteBtn, pressed && styles.pressed]}>
              <Text style={styles.deleteIcon}>🗑</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <Header title={t('Wishlist')} onBack={onBack} />

      <View style={styles.content}>
        <Text style={styles.desc}>{t('Wishlist Desc')}</Text>

        <FlatList
          data={data}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <Text style={styles.emptyText}>{loading ? t('Loading...') : t('No wishlist items')}</Text>
          }
        />
      </View>
    </ScreenWrapper>
  );
};

export default Wishlist;

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: wp(4.5),
    paddingTop: hp(1.6),
  },
  desc: {
    fontSize: fp(1.35),
    fontWeight: '500',
    color: '#111118',
    marginBottom: hp(1.4),
  },
  list: {
    paddingBottom: hp(2),
    gap: hp(1.2),
  },

  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: wp(3),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    padding: wp(3),
  },
  leftBlock: {
    width: wp(28),
    marginRight: wp(3),
  },
  tagPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#2C5BFF',
    borderRadius: wp(1.2),
    paddingHorizontal: wp(1.4),
    paddingVertical: hp(0.25),
    marginBottom: hp(0.8),
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: fp(0.95),
    fontWeight: '800',
  },
  productImage: {
    width: wp(26),
    height: wp(20),
    borderRadius: wp(2.2),
    resizeMode: 'cover',
    backgroundColor: '#F3F4F8',
  },

  info: {
    flex: 1,
    justifyContent: 'center',
  },
  brand: {
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#111118',
    letterSpacing: 0.4,
  },
  name: {
    marginTop: hp(0.35),
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#111118',
  },
  ratingRow: {
    marginTop: hp(0.4),
    flexDirection: 'row',
    alignItems: 'center',
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: wp(2),
  },
  starIcon: {
    width: fp(1.5),
    height: fp(1.5),
    resizeMode: 'contain',
    marginRight: wp(0.7),
  },
  reviewCount: {
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  salePrice: {
    marginTop: hp(0.35),
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
  },
  priceRow: {
    marginTop: hp(0.2),
    flexDirection: 'row',
    alignItems: 'center',
  },
  originalPrice: {
    fontSize: fp(1.1),
    fontWeight: '500',
    color: '#9B9BAB',
    textDecorationLine: 'line-through',
    marginRight: wp(2),
  },
  offText: {
    fontSize: fp(1.1),
    fontWeight: '500',
    color: '#3F2E93',
  },
  actions: {
    marginTop: hp(0.8),
    flexDirection: 'row',
    alignItems: 'center',
  },
  addBtn: {
    marginRight: wp(2.6),
  },
  addBtnText: {
    fontSize: fp(1.3),
  },
  addBtnIcon: {
    width: fp(2),
    height: fp(2),
  },
  deleteBtn: {
    width: wp(14),
    height: hp(4),
    borderRadius: wp(2),
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIcon: {
    color: '#FFFFFF',
    fontSize: fp(1.75),
    fontWeight: '900',
  },
  pressed: {
    opacity: 0.85,
  },
  emptyText: {
    paddingVertical: hp(2.2),
    textAlign: 'center',
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#6C6C7A',
  },
});
