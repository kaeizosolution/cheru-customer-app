import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Header from '../../components/Header';
import Search from '../../components/Search';
import Addtocartbutton from '../../components/Addtocartbutton';
import Forwardbutton from '../../components/Forwardbutton';
import Footer from '../../components/Footer';
import ScreenWrapper from '../../components/ScreenWrapper';
import { fp, hp, wp } from '../../helpers/Dimensions';
import { BANNERSMALL, CARTBLACKICON, LOGOWHITE, NOPRODUCT, STARFILLED, STARUNFILLED, USERBLACKICON } from '../../assets/Icon';
import { APIURL } from '../../helpers/Constants';
import { getAccessToken } from '../../helpers/Auth';
import { countCartItems, useCart } from '../../context/CartContext';
import { useCurrency } from '../../context/CurrencyContext';
import WishlistHeart from '../../components/WishlistHeart';
import { showToast } from '../../helpers/Toast';
import PrimaryHeader from '../../components/PrimaryHeader';
import { useTranslation } from 'react-i18next';

const SEARCH_PAGE_SIZE = 20;

const Listing = ({ navigation, route }) => {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [qtyById, setQtyById] = useState({});
  const [cartBusyById, setCartBusyById] = useState({});
  const [cartLoading, setCartLoading] = useState(false);

  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [variantProduct, setVariantProduct] = useState(null);
  const [variantDetail, setVariantDetail] = useState(null);
  const [variantLoading, setVariantLoading] = useState(false);
  const [variantQty, setVariantQty] = useState(1);
  const [variantSelections, setVariantSelections] = useState({});
  const [variantBusy, setVariantBusy] = useState(false);

  const resetSearch = () => {
    setQuery('');
  };

  const { setCartCount } = useCart();
  const { formatPrice } = useCurrency();

  const categoryId = route?.params?.category_id ?? route?.params?.categoryId;
  const searchQuery = String(route?.params?.search_query ?? '').trim();
  const isSearchMode = searchQuery.length > 0;
  const categoryName = isSearchMode
    ? ''
    : route?.params?.category_name ?? route?.params?.categoryName ?? 'SAMSUNG';

  // Search mode pagination (GET /api/v1/products?q=)
  const [searchPage, setSearchPage] = useState(1);
  const [searchLastPage, setSearchLastPage] = useState(1);
  const [searchTotal, setSearchTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const searchReqRef = useRef(0);

  const fetchSearchPage = async page => {
    const url =
      `${APIURL}/api/v1/products?q=${encodeURIComponent(searchQuery)}` +
      `&page=${page}&per_page=${SEARCH_PAGE_SIZE}`;
    const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } });
    const json = await res.json().catch(() => null);
    const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
    if (!ok) {
      return null;
    }
    const items = json?.data?.items ?? json?.data?.data?.items ?? [];
    const pg = json?.data?.pagination ?? {};
    return {
      items: Array.isArray(items) ? items : [],
      page: Number(pg.page) || page,
      lastPage: Number(pg.last_page) || 1,
      total: Number(pg.total) || 0,
    };
  };

  const loadSearchResults = async () => {
    const reqId = ++searchReqRef.current;
    try {
      setLoading(true);
      const result = await fetchSearchPage(1);
      if (reqId !== searchReqRef.current) {
        return;
      }
      setProducts(result ? result.items : []);
      setSearchPage(result ? result.page : 1);
      setSearchLastPage(result ? result.lastPage : 1);
      setSearchTotal(result ? result.total : 0);
    } catch (e) {
      if (reqId === searchReqRef.current) {
        setProducts([]);
        setSearchTotal(0);
      }
    } finally {
      if (reqId === searchReqRef.current) {
        setLoading(false);
      }
    }
  };

  const loadMoreSearchResults = async () => {
    if (!isSearchMode || loading || loadingMore || searchPage >= searchLastPage) {
      return;
    }
    const reqId = searchReqRef.current;
    try {
      setLoadingMore(true);
      const result = await fetchSearchPage(searchPage + 1);
      if (!result || reqId !== searchReqRef.current) {
        return;
      }
      setProducts(prev => {
        const seen = new Set(prev.map(p => String(p?.id)));
        return [...prev, ...result.items.filter(p => !seen.has(String(p?.id)))];
      });
      setSearchPage(result.page);
      setSearchLastPage(result.lastPage);
      setSearchTotal(result.total);
    } catch (e) {
      // keep what is already shown
    } finally {
      setLoadingMore(false);
    }
  };

  const loadProducts = async () => {
    if (isSearchMode) {
      await loadSearchResults();
      return;
    }
    if (!categoryId && categoryId !== 0) {
      setProducts([]);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${APIURL}/api/v1/products/by-category`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          category_id: categoryId,
        }),
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        setProducts([]);
        return;
      }

      const itemsPayload =
        json?.data?.items ??
        json?.data?.data?.items ??
        json?.data?.data ??
        json?.data ??
        [];

      const list = Array.isArray(itemsPayload) ? itemsPayload : [];
      setProducts(list);
    } catch (e) {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const setBusy = (productId, busy) => {
    setCartBusyById(prev => ({ ...prev, [String(productId)]: !!busy }));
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
          ...(authValue ? { Authorization: authValue } : null),
          ...(token ? { token: String(token) } : null),
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const payload =
        json?.data?.cart ??
        json?.data?.data?.cart ??
        json?.data?.data ??
        json?.data ??
        json ??
        null;

      const items =
        payload?.items ??
        payload?.cart_items ??
        payload?.cartItems ??
        payload?.products ??
        [];

      const list = Array.isArray(items) ? items : [];
      const nextQtyById = {};
      list.forEach(ci => {
        const productId = ci?.product_id ?? ci?.productId ?? ci?.product?.id ?? ci?.id;
        const qty = ci?.quantity ?? ci?.qty ?? ci?.count ?? 0;
        if (productId != null) {
          const qn = Number(qty) || 0;
          if (qn > 0) {
            nextQtyById[String(productId)] = qn;
          }
        }
      });

      setQtyById(nextQtyById);
      setCartCount(countCartItems(json));
    } catch (e) {
      // ignore
    } finally {
      setCartLoading(false);
    }
  };

  const updateCartQuantity = async ({ productId, quantity }) => {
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
          ...(authValue ? { Authorization: authValue } : null),
          ...(token ? { token: String(token) } : null),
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
          return { ok: false };
        }
        Alert.alert(t('Cart'), msg);
        return { ok: false };
      }

      return { ok: true, json };
    } catch (e) {
      Alert.alert(t('Cart'), t('Network error. Please try again'));
      return { ok: false };
    } finally {
      setBusy(productId, false);
    }
  };

  const removeCartItem = async ({ productId }) => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setBusy(productId, true);
      const body = new FormData();
      body.append('product_id', String(productId));

      const res = await fetch(`${APIURL}/api/v1/cart/remove`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(authValue ? { Authorization: authValue } : null),
          ...(token ? { token: String(token) } : null),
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
          return { ok: false };
        }
        Alert.alert(t('Cart'), msg);
        return { ok: false };
      }

      return { ok: true, json };
    } catch (e) {
      Alert.alert(t('Cart'), t('Network error. Please try again'));
      return { ok: false };
    } finally {
      setBusy(productId, false);
    }
  };

  useEffect(() => {
    loadProducts();
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, searchQuery, i18n.language]);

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

  const getProductType = item => String(item?.product_type ?? item?.type ?? '').toLowerCase();

  const normalizeCmp = v => String(v ?? '').trim().toLowerCase();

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

  const readAttrValue = (attrs, key) => {
    if (!attrs || typeof attrs !== 'object') {
      return undefined;
    }
    const wanted = normalizeCmp(key);
    const direct = attrs?.[key];
    if (direct != null) {
      return direct;
    }
    const keys = Object.keys(attrs);
    const foundKey = keys.find(k => normalizeCmp(k) === wanted);
    if (foundKey) {
      return attrs?.[foundKey];
    }
    return undefined;
  };

  const getVariationsList = item => {
    const raw =
      item?.variations ??
      item?.variation_list ??
      item?.variation ??
      item?.children ??
      [];
    return Array.isArray(raw) ? raw : [];
  };

  const safeParseJson = v => {
    if (typeof v !== 'string') {
      return v;
    }
    const s = v.trim();
    if (!s) {
      return v;
    }
    try {
      return JSON.parse(s);
    } catch (e) {
      return v;
    }
  };

  const getVariantDetailResolved = detail => {
    if (detail && typeof detail === 'object' && !Array.isArray(detail)) {
      const nested = detail?.product;
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        return nested;
      }
    }
    return detail;
  };

  const getAvailableAttributesFromDetail = detail => {
    const resolved = getVariantDetailResolved(detail);
    const raw =
      detail?.available_attributes ??
      resolved?.available_attributes ??
      detail?.availableAttributes ??
      resolved?.availableAttributes ??
      {};
    const parsed = safeParseJson(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  };

  const getVariationsFromDetail = detail => {
    const resolved = getVariantDetailResolved(detail);
    const raw =
      detail?.variations ??
      resolved?.variations ??
      detail?.variation_list ??
      resolved?.variation_list ??
      detail?.children ??
      resolved?.children ??
      [];
    const parsed = safeParseJson(raw);
    return Array.isArray(parsed) ? parsed : [];
  };

  const getDefaultSelectionFromDetail = detail => {
    const resolved = getVariantDetailResolved(detail);
    const raw =
      detail?.default_selection ??
      resolved?.default_selection ??
      detail?.defaultSelection ??
      resolved?.defaultSelection ??
      null;
    const parsed = safeParseJson(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  };

  const loadProductDetail = async productId => {
    if (!productId) {
      return null;
    }
    try {
      setVariantLoading(true);
      const body = new FormData();
      body.append('product_id', String(productId));
      const res = await fetch(`${APIURL}/api/v1/products/detail`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body,
      });
      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return null;
      }
      const payload = json?.data ?? json ?? null;
      return payload || null;
    } catch (e) {
      return null;
    } finally {
      setVariantLoading(false);
    }
  };

  const getVariantAttributes = item => {
    const raw =
      item?.attributes ??
      item?.variation_attributes ??
      item?.variations_attributes ??
      item?.options ??
      [];
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw
      .map(a => {
        const name = a?.name ?? a?.attribute_name ?? a?.label ?? '';
        const options =
          a?.options ??
          a?.values ??
          a?.terms ??
          a?.items ??
          [];

        const list = Array.isArray(options)
          ? options
          : typeof options === 'string'
            ? String(options)
              .split(',')
              .map(s => s.trim())
              .filter(Boolean)
            : [];

        return {
          key: String(a?.slug ?? a?.key ?? name),
          name: String(name),
          options: list.map(o => ({
            label: String(o?.name ?? o?.label ?? o),
            value: String(o?.slug ?? o?.value ?? o?.name ?? o?.label ?? o),
          })),
        };
      })
      .filter(a => a.key && a.name && Array.isArray(a.options) && a.options.length);
  };

  const resolveVariationId = (item, selections) => {
    const variations = getVariationsList(item);
    if (!variations.length) {
      return null;
    }

    const entries = Object.entries(selections || {}).filter(([, v]) => String(v || '').length);
    if (!entries.length) {
      return null;
    }

    const match = variations.find(v => {
      const attrs = v?.attributes ?? v?.variation_attributes ?? v?.attribute ?? {};
      if (!attrs || typeof attrs !== 'object') {
        return false;
      }
      return entries.every(([k, val]) => normalizeCmp(readAttrValue(attrs, k)) === normalizeCmp(val));
    });

    return match?.id ?? match?.variation_id ?? match?.variationId ?? null;
  };

  const openVariantModal = item => {
    setVariantProduct(item || null);
    setVariantDetail(null);
    setVariantQty(1);
    setVariantSelections({});
    setVariantModalOpen(true);

    const productId = item?.id;
    if (!productId) {
      return;
    }

    loadProductDetail(productId).then(detail => {
      if (!detail) {
        return;
      }
      setVariantDetail(detail);
      const available = getAvailableAttributesFromDetail(detail);
      const keys = Object.keys(available || {});
      const defaultSel = getDefaultSelectionFromDetail(detail);
      const vars = getVariationsFromDetail(detail);
      const first = vars.length ? vars[0] : null;
      const firstAttrs = first?.attributes ?? first?.variation_attributes ?? first?.attribute ?? {};
      const nextSel = {};
      keys.forEach(k => {
        const v = readAttrValue(defaultSel, k) ?? readAttrValue(firstAttrs, k);
        if (v != null && String(v).length) {
          nextSel[k] = String(v);
        }
      });
      setVariantSelections(nextSel);
    });
  };

  const closeVariantModal = () => {
    if (variantBusy) {
      return;
    }
    setVariantModalOpen(false);
    setVariantProduct(null);
    setVariantDetail(null);
    setVariantQty(1);
    setVariantSelections({});
  };

  const addToCart = async ({ productId, quantity, variationId }) => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setBusy(productId, true);
      const body = new FormData();
      body.append('product_id', String(productId));
      body.append('quantity', String(quantity));
      if (variationId != null && String(variationId).length) {
        body.append('variation_id', String(variationId));
      }

      const res = await fetch(`${APIURL}/api/v1/cart/add`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(authValue ? { Authorization: authValue } : null),
          ...(token ? { token: String(token) } : null),
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        const msg = (json && (json.message || json.error)) || t('Unable to add to cart');
        if (String(msg).toLowerCase().includes('unauthor') || res.status === 401) {
          Alert.alert(t('Login'), msg);
          navigation?.navigate?.('Login');
          return { ok: false };
        }
        Alert.alert(t('Cart'), msg);
        return { ok: false };
      }

      return { ok: true, json };
    } catch (e) {
      Alert.alert(t('Cart'), t('Network error. Please try again'));
      return { ok: false };
    } finally {
      setBusy(productId, false);
    }
  };

  const updateQty = async (item, delta) => {
    const productId = item?.id;
    if (!productId) {
      return;
    }

    const key = String(productId);
    const current = Number(qtyById?.[key] ?? 0);
    const next = Math.max(0, current + delta);
    const variationId = item?.variation_id ?? item?.variationId ?? item?.variation?.id;

    if (getProductType(item) === 'variable' && current === 0) {
      openVariantModal(item);
      return;
    }

    const res = current > 0
      ? (next === 0
        ? await removeCartItem({
          productId,
        })
        : await updateCartQuantity({
          productId,
          quantity: next,
        }))
      : await addToCart({
        productId,
        quantity: next || 1,
        variationId,
      });

    if (!res.ok) {
      return;
    }

    setQtyById(prev => ({ ...prev, [key]: next }));
    loadCart();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return products;
    }
    return (Array.isArray(products) ? products : []).filter(p => String(p?.name ?? '').toLowerCase().includes(q));
  }, [products, query]);

  const onBack = () => {
    if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const onFooterPress = key => {
    if (key === 'Home') {
      navigation?.navigate?.('Home');
      return;
    }
    if (key === 'Category') {
      navigation?.navigate?.('Categories');
      return;
    }
    if (key === 'Cart') {
      navigation?.navigate?.('Cart');
      return;
    }
    if (key === 'Account') {
      navigation?.navigate?.('My');
      return;
    }
  };

  const renderItem = ({ item }) => {
    const firstPrice = Array.isArray(item?.prices) && item.prices.length ? item.prices[0] : null;
    const sale =
      item?.sales_price ??
      item?.sale_price ??
      firstPrice?.sales_price ??
      firstPrice?.sale_price ??
      firstPrice?.sale_price_amount ??
      item?.salePrice ??
      item?.price ??
      '';
    const regular =
      item?.regular_price ??
      firstPrice?.regular_price ??
      firstPrice?.regular_price_amount ??
      item?.regularPrice ??
      '';

    const rating = Number(item?.rating ?? 0);
    const reviewCount = Number(item?.review ?? 0);

    const saleNum = Number(sale);
    const regularNum = Number(regular);
    const offPercent =
      Number.isFinite(saleNum) && Number.isFinite(regularNum) && regularNum > 0
        ? Math.round(((regularNum - saleNum) / regularNum) * 100)
        : 0;

    const imageSource = item?.image_url
      ? { uri: String(item.image_url) }
      : BANNERSMALL;

    const productId = item?.id;
    const cartBusy = !!cartBusyById?.[String(productId)];
    const productType = getProductType(item);

    return (
      <View style={styles.card}>
        <Pressable
          onPress={() => navigation?.navigate?.('Productdesc', { product_id: item?.id })}
          style={({ pressed }) => [pressed && styles.pressed]}>
          <Image source={imageSource} style={styles.productImage} />
        </Pressable>

        <View style={styles.info}>
          {isSearchMode ? null : (
            <Text style={styles.brand} numberOfLines={1}>
              {String(categoryName || 'SAMSUNG')}
            </Text>
          )}

          <Text style={styles.name} numberOfLines={2}>
            {String(item?.name ?? '')}
          </Text>

          <View style={styles.ratingRow}>
            <View style={styles.stars}>
              {Array.from({ length: 5 }).map((_, idx) => {
                const filled = idx < (rating || 0);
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
              {t('Reviews Count', { total: Number(reviewCount || 0).toLocaleString() })}
            </Text>
          </View>

          <Text style={styles.salePrice}>{sale ? formatPrice(sale) : ''}</Text>

          <View style={styles.priceRow}>
            <Text style={styles.originalPrice}>{regular ? formatPrice(regular) : ''}</Text>
            <Text style={styles.offText}>{offPercent ? t('Percent Off', { percent: offPercent }) : ''}</Text>
          </View>

          <View style={styles.actions}>
            <Addtocartbutton
              title={t('Add to Cart')}
              disabled={cartBusy}
              onPress={async () => {
                if (productType === 'variable') {
                  openVariantModal(item);
                  return;
                }
                const productId2 = item?.id;
                if (!productId2) {
                  return;
                }
                const res = await addToCart({ productId: productId2, quantity: 1 });
                if (!res?.ok) {
                  return;
                }
                loadCart();
                showToast(t('Item has been added in cart'));
              }}
              width={wp(36)}
              height={hp(4.2)}
              style={styles.addBtn}
              textStyle={styles.addBtnText}
              iconStyle={styles.addBtnIcon}
            />

            <Forwardbutton
              onPress={() => navigation?.navigate?.('Productdesc', { product_id: item?.id })}
              backgroundColor="#443297"
              width={wp(16)}
              height={hp(4.2)}
              style={styles.forwardBtn}
            />
          </View>
        </View>
        <WishlistHeart productId={productId} size={30} style={styles.cardHeart} />
      </View>
    );
  };

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <PrimaryHeader />

      <View style={styles.searchArea}>
        <Search
          value={query}
          onChangeText={setQuery}
          placeholder={t('Search product here...')}
          navigation={navigation}
          onReset={resetSearch}
        />
      </View>

      <View style={styles.content}>

        <View style={styles.sectionHeader}>
          {isSearchMode ? (
            <>
              <Text style={styles.sectionTitle} numberOfLines={2}>
                {t('Search results for', { query: searchQuery })}
              </Text>
              {!loading ? (
                <Text style={styles.searchCount}>
                  {t('Search Results Count', { count: searchTotal })}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={styles.sectionTitle}>{String(categoryName || '')}</Text>
          )}
        </View>

        <FlatList
          data={filtered}
          keyExtractor={item => String(item?.id)}
          contentContainerStyle={styles.list}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          refreshing={loading}
          onRefresh={loadProducts}
          onEndReached={isSearchMode ? loadMoreSearchResults : undefined}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? <ActivityIndicator style={styles.loadMore} color="#443297" /> : null
          }
          ListEmptyComponent={
            !loading ? (
              <View style={styles.emptyWrap}>
                <Image source={NOPRODUCT} style={styles.emptyImg} />
                <Text style={styles.emptyText}>
                  {isSearchMode ? t('No products match', { query: searchQuery }) : t('No product found')}
                </Text>
              </View>
            ) : null
          }
        />
      </View>
      <Footer active={isSearchMode ? 'Home' : 'Category'} onPress={onFooterPress} />

      <Modal
        visible={variantModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeVariantModal}>
        <View style={styles.modalOverlay}>
          <Pressable onPress={closeVariantModal} style={styles.modalBackdrop} />

          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {String(variantProduct?.name ?? '')}
              </Text>

              <Pressable
                disabled={variantBusy}
                hitSlop={10}
                onPress={closeVariantModal}
                style={({ pressed }) => [styles.modalCloseBtn, pressed && styles.pressed, variantBusy && styles.disabled]}>
                <Text style={styles.modalCloseTxt}>×</Text>
              </Pressable>
            </View>

            <Text style={styles.modalSelected} numberOfLines={2}>
              {(() => {
                const available = getAvailableAttributesFromDetail(variantDetail);
                const keys = Object.keys(available || {});
                if (!keys.length) {
                  return '';
                }
                const parts = keys
                  .map(k => {
                    const v = variantSelections?.[k];
                    if (!String(v || '').length) {
                      return null;
                    }
                    return `${k}: ${String(v)}`;
                  })
                  .filter(Boolean);
                return parts.length ? t('Selected Options', { items: parts.join(', ') }) : '';
              })()}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalBody}>
              {(() => {
                const available = getAvailableAttributesFromDetail(variantDetail);
                const attrKeys = Object.keys(available || {});
                const variations = getVariationsFromDetail(variantDetail);
                const isOptionEnabled = (attrKey, optionValue) => {
                  if (!variations.length) {
                    return true;
                  }
                  const nextSel = { ...(variantSelections || {}), [attrKey]: optionValue };
                  const entries = Object.entries(nextSel)
                    .filter(([, v]) => String(v || '').length)
                    .map(([k, v]) => [normalizeCmp(k), normalizeCmp(v)]);
                  return variations.some(v => {
                    const a = v?.attributes ?? v?.variation_attributes ?? v?.attribute ?? {};
                    if (!a || typeof a !== 'object') {
                      return false;
                    }
                    return entries.every(([k, val]) => normalizeCmp(readAttrValue(a, k)) === val);
                  });
                };

                return attrKeys.map(key => {
                  const optionsRaw = available?.[key];
                  const options = Array.isArray(optionsRaw) ? optionsRaw : [];
                  if (!options.length) {
                    return null;
                  }
                  return (
                    <View key={key} style={styles.attrBlock}>
                      <Text style={styles.attrTitle}>{String(key)}</Text>
                      <View style={styles.attrOptionsRow}>
                        {options.map(opt0 => {
                          const optVal = String(opt0);
                          const selected = normalizeCmp(variantSelections?.[key]) === normalizeCmp(optVal);
                          const enabled = isOptionEnabled(key, optVal);
                          return (
                            <Pressable
                              key={optVal}
                              disabled={!enabled}
                              onPress={() => {
                                setVariantSelections(prev => ({ ...(prev || {}), [key]: optVal }));
                              }}
                              style={({ pressed }) => [
                                styles.optionChip,
                                selected && styles.optionChipActive,
                                !enabled && styles.optionChipDisabled,
                                pressed && enabled && styles.pressed,
                              ]}>
                              <Text
                                style={[
                                  styles.optionChipText,
                                  selected && styles.optionChipTextActive,
                                  !enabled && styles.optionChipTextDisabled,
                                ]}>
                                {optVal}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                });
              })()}

              <View style={styles.modalPriceBlock}>
                <Text style={styles.modalPriceLabel}>{t('Price')}</Text>
                {(() => {
                  const resolved = getVariantDetailResolved(variantDetail);
                  const variations = getVariationsFromDetail(variantDetail);
                  const entries = Object.entries(variantSelections || {}).filter(([, v]) => String(v || '').length);

                  const matched = variations.find(v => {
                    const a = v?.attributes ?? v?.variation_attributes ?? v?.attribute ?? {};
                    if (!a || typeof a !== 'object') {
                      return false;
                    }
                    return entries.every(([k, val]) => normalizeCmp(readAttrValue(a, k)) === normalizeCmp(val));
                  });

                  const firstPrice = Array.isArray(resolved?.prices) && resolved.prices.length ? resolved.prices[0] : null;
                  const unitRaw =
                    matched?.sales_price ??
                    matched?.sale_price ??
                    matched?.price ??
                    matched?.salePrice ??
                    matched?.regular_price ??
                    resolved?.sales_price ??
                    resolved?.sale_price ??
                    firstPrice?.sales_price ??
                    firstPrice?.sale_price ??
                    firstPrice?.sale_price_amount ??
                    resolved?.salePrice ??
                    resolved?.price ??
                    '';

                  const unit = parseMoney(unitRaw);
                  const qty = Math.max(1, Number(variantQty || 1));
                  const total = unit * qty;

                  const stockRaw =
                    matched?.stock_quantity ??
                    matched?.stock_qty ??
                    matched?.stock ??
                    matched?.quantity ??
                    resolved?.stock_quantity ??
                    resolved?.stock_qty ??
                    resolved?.stock ??
                    resolved?.quantity ??
                    null;

                  const stock = stockRaw != null && String(stockRaw).length ? String(stockRaw) : '';

                  return (
                    <View>
                      <Text style={styles.modalPriceValue}>{unit ? formatPrice(total) : ''}</Text>
                      <Text style={styles.modalUnitText}>{unit ? t('Unit Price', { price: formatPrice(unit) }) : ''}</Text>
                      <Text style={styles.modalStockText}>{stock ? t('Stock Count', { stock }) : ''}</Text>
                    </View>
                  );
                })()}

                <View style={styles.modalQtyRow}>
                  <Pressable
                    disabled={variantBusy}
                    onPress={() => setVariantQty(q => Math.max(1, Number(q || 1) - 1))}
                    hitSlop={10}
                    style={({ pressed }) => [styles.modalQtyBtn, pressed && styles.pressed, variantBusy && styles.disabled]}>
                    <Text style={styles.modalQtyBtnTxt}>-</Text>
                  </Pressable>

                  <View style={styles.modalQtyValueWrap}>
                    <Text style={styles.modalQtyValue}>{String(variantQty)}</Text>
                  </View>

                  <Pressable
                    disabled={variantBusy}
                    onPress={() => setVariantQty(q => Number(q || 1) + 1)}
                    hitSlop={10}
                    style={({ pressed }) => [styles.modalQtyBtn, pressed && styles.pressed, variantBusy && styles.disabled]}>
                    <Text style={styles.modalQtyBtnTxt}>+</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>

            <Addtocartbutton
              title={t('Add to Cart')}
              disabled={variantBusy}
              onPress={async () => {
                const productId = variantProduct?.id;
                if (!productId) {
                  return;
                }
                const available = getAvailableAttributesFromDetail(variantDetail);
                const attrKeys = Object.keys(available || {});
                const needsSelection = attrKeys.length > 0;
                const allSelected = !needsSelection || attrKeys.every(k => String(variantSelections?.[k] ?? '').length);
                if (!allSelected) {
                  Alert.alert(t('Select Options'), t('Please select all options'));
                  return;
                }

                const variations = getVariationsFromDetail(variantDetail);
                const variationId = variations.length
                  ? (() => {
                    const entries = Object.entries(variantSelections || {}).filter(([, v]) => String(v || '').length);
                    const match = variations.find(v => {
                      const a = v?.attributes ?? v?.variation_attributes ?? v?.attribute ?? {};
                      if (!a || typeof a !== 'object') {
                        return false;
                      }
                      return entries.every(([k, val]) => normalizeCmp(readAttrValue(a, k)) === normalizeCmp(val));
                    });
                    return match?.id ?? match?.variation_id ?? match?.variationId ?? null;
                  })()
                  : resolveVariationId(variantProduct, variantSelections);
                if (needsSelection && variationId == null) {
                  Alert.alert(t('Variation'), t('This variation is not available'));
                  return;
                }

                try {
                  setVariantBusy(true);
                  const res = await addToCart({
                    productId,
                    quantity: Number(variantQty || 1),
                    variationId,
                  });
                  if (!res?.ok) {
                    return;
                  }
                  setQtyById(prev => ({ ...prev, [String(productId)]: Number(variantQty || 1) }));
                  closeVariantModal();
                  loadCart();
                  showToast(t('Item has been added in cart'));
                } finally {
                  setVariantBusy(false);
                }
              }}
              width={wp(86)}
              height={hp(5)}
              style={styles.modalAddBtn}
              textStyle={styles.modalAddBtnText}
            />
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
};

export default Listing;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    paddingHorizontal: wp(6),
    paddingTop: hp(2),
  },
  headerRow: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.1),
    paddingBottom: hp(1.1),
    backgroundColor: '#3F2E93',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: fp(2.2),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerLogo: {
    width: wp(22),
    height: hp(3.2),
    resizeMode: 'contain',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconBtn: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(2),
    borderWidth: 1,
    borderColor: '#5B49A5',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(2.5),
  },
  headerIcon: {
    width: fp(2.4),
    height: fp(2.4),
    resizeMode: 'contain',
    tintColor: '#FFFFFF',
  },
  searchArea: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
    backgroundColor: '#3F2E93',
    // Keep the search results dropdown above the content that follows this row
    zIndex: 20,
  },
  list: {
    paddingTop: hp(1.4),
    paddingBottom: hp(2),
    gap: hp(1.2),
  },
  sectionHeader: {
    marginTop: hp(1.6),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    flex: 1,
    fontSize: fp(2.1),
    fontWeight: '900',
    color: '#111118',
  },
  searchCount: {
    marginLeft: wp(2),
    fontSize: fp(1.6),
    fontWeight: '700',
    color: '#6B6B7B',
  },
  loadMore: {
    marginVertical: hp(2),
  },
  viewAllWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: fp(1.7),
    fontWeight: '800',
    color: '#3F2E93',
    marginRight: wp(1.5),
  },
  viewAllIcon: {
    width: fp(1.8),
    height: fp(1.8),
    resizeMode: 'contain',
    tintColor: '#3F2E93',
  },
  pressed: {
    opacity: 0.75,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: wp(4),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    padding: wp(3.2),
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  productImage: {
    width: wp(24),
    height: wp(24),
    borderRadius: wp(3.5),
    resizeMode: 'cover',
    backgroundColor: '#F3F4F8',
  },
  info: {
    flex: 1,
    marginLeft: wp(3),
    justifyContent: 'center',
  },
  brand: {
    fontSize: fp(1.25),
    fontWeight: '700',
    color: '#111118',
    letterSpacing: 0.4,
    paddingRight: wp(8), // room for the wishlist heart
  },
  cardHeart: {
    top: wp(2.5),
    right: wp(2.5),
  },
  name: {
    paddingRight: wp(6), // room for the wishlist heart
    marginTop: hp(0.4),
    fontSize: fp(1.75),
    fontWeight: '900',
    color: '#111118',
  },
  ratingRow: {
    marginTop: hp(0.5),
    flexDirection: 'row',
    alignItems: 'center',
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: wp(2),
  },
  starIcon: {
    width: fp(1.8),
    height: fp(1.8),
    resizeMode: 'contain',
    marginRight: wp(0.8),
  },
  reviewCount: {
    fontSize: fp(1.35),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  salePrice: {
    marginTop: hp(0.6),
    fontSize: fp(1.95),
    fontWeight: '900',
    color: '#111118',
  },
  priceRow: {
    marginTop: hp(0.3),
    flexDirection: 'row',
    alignItems: 'center',
  },
  originalPrice: {
    fontSize: fp(1.5),
    fontWeight: '500',
    color: '#9B9BAB',
    textDecorationLine: 'line-through',
    marginRight: wp(3),
  },
  offText: {
    fontSize: fp(1.5),
    fontWeight: '500',
    color: '#3F2E93',
  },
  actions: {
    marginTop: hp(1),
    flexDirection: 'row',
    alignItems: 'center',
  },
  addBtn: {
    marginRight: wp(3),
  },
  addBtnText: {
    fontSize: fp(1.55),
  },
  addBtnIcon: {
    width: fp(2.3),
    height: fp(2.3),
  },
  forwardBtn: {
    borderRadius: wp(2.5),
  },
  qtyStepper: {
    width: wp(36),
    height: hp(4.2),
    borderRadius: wp(2.5),
    backgroundColor: '#F5C34B',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(2.2),
    marginRight: wp(3),
  },
  qtyBtn: {
    width: wp(8),
    height: hp(3.4),
    borderRadius: wp(2),
    backgroundColor: '#111118',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyBtnText: {
    color: '#FFFFFF',
    fontSize: fp(2),
    fontWeight: '900',
    marginTop: -hp(0.2),
  },
  qtyValue: {
    fontSize: fp(1.7),
    fontWeight: '900',
    color: '#111118',
  },
  disabled: {
    opacity: 0.6,
  },

  emptyWrap: {
    paddingTop: hp(6),
    paddingBottom: hp(4),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyImg: {
    width: wp(70),
    height: wp(48),
    resizeMode: 'contain',
    marginBottom: hp(2),
  },
  emptyText: {
    fontSize: fp(2.2),
    fontWeight: '900',
    color: '#111118',
    textAlign: 'center',
    paddingHorizontal: wp(6),
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    paddingHorizontal: wp(5),
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(4),
    padding: wp(4),
    maxHeight: hp(78),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  modalTitle: {
    flex: 1,
    fontSize: fp(1.85),
    fontWeight: '900',
    color: '#111118',
    paddingRight: wp(3),
  },
  modalCloseBtn: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(3),
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseTxt: {
    fontSize: fp(3),
    fontWeight: '900',
    color: '#111118',
    marginTop: -hp(0.2),
  },
  modalSelected: {
    marginTop: hp(0.8),
    fontSize: fp(1.35),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  modalBody: {
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
  },
  attrBlock: {
    marginTop: hp(1.2),
  },
  attrTitle: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.8),
  },
  attrOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: wp(2.2),
  },
  optionChip: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.8),
    borderRadius: wp(2.5),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
  },
  optionChipActive: {
    backgroundColor: '#111118',
    borderColor: '#111118',
  },
  optionChipDisabled: {
    opacity: 0.45,
  },
  optionChipText: {
    fontSize: fp(1.35),
    fontWeight: '800',
    color: '#111118',
  },
  optionChipTextActive: {
    color: '#FFFFFF',
  },
  optionChipTextDisabled: {
    color: '#6C6C7A',
  },
  modalPriceBlock: {
    marginTop: hp(2),
  },
  modalPriceLabel: {
    fontSize: fp(1.3),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  modalPriceValue: {
    marginTop: hp(0.3),
    fontSize: fp(2.3),
    fontWeight: '900',
    color: '#111118',
  },
  modalUnitText: {
    marginTop: hp(0.3),
    fontSize: fp(1.35),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  modalStockText: {
    marginTop: hp(0.15),
    fontSize: fp(1.35),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  modalQtyRow: {
    marginTop: hp(1.4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalQtyBtn: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(2.5),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalQtyBtnTxt: {
    fontSize: fp(2.4),
    fontWeight: '900',
    color: '#111118',
    marginTop: -hp(0.2),
  },
  modalQtyValueWrap: {
    flex: 1,
    marginHorizontal: wp(3),
    height: wp(10),
    borderRadius: wp(2.5),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalQtyValue: {
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#111118',
  },
  modalAddBtn: {
    alignSelf: 'center',
    marginTop: hp(1),
  },
  modalAddBtnText: {
    fontSize: fp(1.65),
  },
});
