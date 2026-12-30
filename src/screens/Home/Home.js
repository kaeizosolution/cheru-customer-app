import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Alert, Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import ScreenWrapper from '../../components/ScreenWrapper';
import {fp, hp, wp} from '../../helpers/Dimensions';
import {APIURL} from '../../helpers/Constants';
import Search from '../../components/Search';
import RemoteImage from '../../components/RemoteImage';
import Footer from '../../components/Footer';
import Addtocartbutton from '../../components/Addtocartbutton';
import CartSquareButton from '../../components/CartSquareButton';
import {getAccessToken} from '../../helpers/Auth';
import {countCartItems, useCart} from '../../context/CartContext';
import {useCurrency} from '../../context/CurrencyContext';
import WishlistHeart from '../../components/WishlistHeart';
import {showToast} from '../../helpers/Toast';
import {
  CARTBLACKICON,
  LOGOWHITE,
  MONEY_ICON,
  PAYMENT_ICON,
  SHIPPING_ICON,
  SUPPORT_ICON,
  USERBLACKICON,
} from '../../assets/Icon';
import PrimaryHeader from '../../components/PrimaryHeader';
import {useTranslation} from 'react-i18next';

const Home = ({navigation}) => {
  const {t, i18n} = useTranslation();
  const [query, setQuery] = useState('');
  const [qtyById, setQtyById] = useState({});
  const [cartBusyById, setCartBusyById] = useState({});
  const [cartLoading, setCartLoading] = useState(false);
  const [lastCartItem, setLastCartItem] = useState(null);
  const cartPressLockRef = useRef({});
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [deals, setDeals] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [homeProducts, setHomeProducts] = useState([]);
  const [hotNewArrivals, setHotNewArrivals] = useState([]);
  const [advertisements, setAdvertisements] = useState([]);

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

  const {setCartCount, refreshCartCount} = useCart();
  const {formatPrice, fromServer} = useCurrency();

  // Marks each item with the rate the server converted its prices with (json.currency.rate)
  const tagServerRate = (list, json) => {
    const rate = Number(json?.currency?.rate);
    const srvRate = Number.isFinite(rate) && rate > 0 ? rate : 1;
    return (Array.isArray(list) ? list : []).map(x => (x && typeof x === 'object' ? {...x, _srvRate: srvRate} : x));
  };

  const getProductType = item => {
    const raw =
      item?.product_type ??
      item?.productType ??
      item?.type ??
      item?.product?.product_type ??
      item?.product?.productType ??
      item?.product?.type ??
      '';
    const t = String(raw ?? '').trim().toLowerCase();
    if (t === 'variable' || t === 'variation') {
      return 'variable';
    }
    if (t === 'simple') {
      return 'simple';
    }
    if (t.includes('variable')) {
      return 'variable';
    }
    if (t.includes('simple')) {
      return 'simple';
    }
    return t;
  };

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

  const loadBanners = async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/homepage/banners`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const data = json?.data?.data ?? json?.data;
      const listPayload = data?.banners ?? data ?? [];
      setBanners(Array.isArray(listPayload) ? listPayload : []);
    } catch (e) {
      // ignore
    }
  };

  const setBusy = (productId, busy) => {
    setCartBusyById(prev => ({...prev, [String(productId)]: !!busy}));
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

  const addToCart = async ({productId, quantity, variationId}) => {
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
          ...(authValue ? {Authorization: authValue} : null),
          ...(token ? {token: String(token)} : null),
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

  const updateQty = async (item, delta) => {
    const productId = item?.id;
    if (!productId) {
      return;
    }
    const key = String(productId);
    const current = Number(qtyById?.[key] ?? 0);
    const next = Math.max(0, current + delta);

    const variationId = item?.variation_id ?? item?.variationId ?? item?.variation?.id;
    const res = await addToCart({
      productId,
      quantity: next || 1,
      variationId,
    });

    if (!res.ok) {
      return;
    }

    setQtyById(prev => ({...prev, [key]: next || 1}));
    setLastCartItem(item);
    refreshCartCount();
  };

  const addOneToCart = item => {
    const productId = item?.id ?? item?.product_id ?? item?.productId ?? item?.product?.id;
    if (!productId) {
      return;
    }

    if (getProductType(item) === 'variable') {
      openVariantModal(item);
      return;
    }

    const key = String(productId);
    const busy = !!cartBusyById?.[key];
    if (busy) {
      return;
    }

    if (cartPressLockRef.current?.[key]) {
      return;
    }

    cartPressLockRef.current[key] = true;
    setTimeout(() => {
      cartPressLockRef.current[key] = false;
    }, 700);

    addToCart({
      productId,
      quantity: 1,
      variationId: item?.variation_id ?? item?.variationId ?? item?.variation?.id,
    }).then(res => {
      if (res?.ok) {
        loadCart();
        setLastCartItem(item);
        showToast(t('Item has been added in cart'));
      }
    });
  };

  const renderCartControl = item => {
    const productId = item?.id;
    if (!productId) {
      return null;
    }
    const key = String(productId);
    const qty = Number(qtyById?.[key] ?? 0);
    const busy = !!cartBusyById?.[key];

    const isVariable = getProductType(item) === 'variable';

    const handleAddFirst = () => {
      if (isVariable) {
        openVariantModal(item);
        return;
      }
      addOneToCart(item);
    };

    return (
      <CartSquareButton
        disabled={busy}
        onPress={handleAddFirst}
      />
    );
  };

  useEffect(() => {
    loadCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const loadAdvertisements = async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/homepage/advertisements`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const rawPayload =
        json?.data?.advertisements ??
        json?.data?.data?.advertisements ??
        json?.data?.data ??
        json?.data ??
        [];

      const listPayload = rawPayload?.data ?? rawPayload?.advertisements ?? rawPayload;
      setAdvertisements(Array.isArray(listPayload) ? listPayload : []);
    } catch (e) {
      // ignore
    }
  };

  const loadHotNewArrivals = async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/homepage/hot-new-arrivals`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const rawPayload =
        json?.data?.hot_new_arrivals ??
        json?.data?.data?.hot_new_arrivals ??
        json?.data?.data?.data?.hot_new_arrivals ??
        json?.data?.data ??
        json?.data ??
        [];

      const listPayload = rawPayload?.data ?? rawPayload?.hot_new_arrivals ?? rawPayload;
      setHotNewArrivals(tagServerRate(listPayload, json));
    } catch (e) {
      // ignore
    }
  };

  const loadHomeProducts = async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/homepage/products`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const listPayload =
        json?.data?.products ??
        json?.data?.data?.products ??
        json?.data?.data ??
        json?.data ??
        [];

      setHomeProducts(tagServerRate(listPayload, json));
    } catch (e) {
      // ignore
    }
  };

  const loadBestSellers = async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/homepage/best-sellers`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const listPayload =
        json?.data?.best_sellers ??
        json?.data?.data?.best_sellers ??
        json?.data?.data ??
        json?.data ??
        [];

      setBestSellers(tagServerRate(listPayload, json));
    } catch (e) {
      // ignore
    }
  };

  const loadDeals = async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/homepage/deal-of-the-day`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const listPayload = json?.data?.items ?? json?.data?.data?.items ?? json?.data?.data ?? json?.data ?? [];
      setDeals(tagServerRate(listPayload, json));
    } catch (e) {
      // ignore
    }
  };

  const loadCategories = async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/categories`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return;
      }

      const listPayload =
        json?.data?.categories ??
        json?.data?.data?.categories ??
        json?.data?.data ??
        json?.data ??
        [];

      setCategories(Array.isArray(listPayload) ? listPayload : []);
    } catch (e) {
      // ignore
    }
  };

  useEffect(() => {
    loadBanners();
    loadCategories();
    loadDeals();
    loadBestSellers();
    loadHomeProducts();
    loadHotNewArrivals();
    loadAdvertisements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  // Homepage sections come back already converted with the server's session currency
  // (rate in json.currency); remember that rate per item so we can show the selected currency.
  // srvRate: rate the amount was converted with on the server (undefined = base amount)
  const money = (v, srvRate) => {
    if (v === null || v === undefined || v === '') {
      return '';
    }
    const r = Number(srvRate);
    return formatPrice(fromServer(v, Number.isFinite(r) && r > 0 ? {currency: {rate: r}} : null));
  };

  const activeBanner = useMemo(() => {
    const b = banners && banners.length ? banners[0] : null;
    if (!b) {
      return null;
    }
    return {
      imageUrl: b?.image_url || b?.image_large_url || b?.image_thumb_url || '',
      tag: b?.title || t('Laptops and Accessories'),
      title: b?.description || b?.tag || 'Acer Nitro 5 Gaming Laptop',
      off: b?.tag || t('Up to 50% Off'),
      url: b?.url || '',
    };
  }, [banners, t]);

  const bannerItems = useMemo(() => {
    if (!Array.isArray(banners) || !banners.length) {
      return [];
    }

    return banners.map((b, idx) => {
      return {
        id: String(b?.id ?? idx),
        imageUrl: b?.image_url || b?.image_large_url || b?.image_thumb_url || '',
        tag: b?.title || t('Laptops and Accessories'),
        title: b?.description || b?.tag || 'Acer Nitro 5 Gaming Laptop',
        off: b?.tag || t('Up to 50% Off'),
        url: b?.url || '',
      };
    });
  }, [banners, t]);

  const dealItems = useMemo(() => {
    const apiItems = Array.isArray(deals) && deals.length
      ? deals.map((it, idx) => {
          const product = it?.product ?? {};
          const discount = Number(it?.discount_percent);

          return {
            id: String(it?.product_id ?? product?.id ?? idx),
            title: String(product?.name ?? ''),
            imageUrl: String(product?.image_url ?? ''),
            dealPrice: it?.deal_price,
            regularPrice: product?.regular_price ?? it?.base_price,
            srvRate: it?._srvRate,
            discountPercent: Number.isFinite(discount) && discount > 0 ? discount : null,
            product_type: product?.product_type ?? product?.productType ?? product?.type ?? it?.product_type ?? it?.type,
          };
        })
      : [];

    return apiItems;
  }, [deals]);

  const categoryItems = useMemo(
    () => {
      const apiItems = Array.isArray(categories) && categories.length
        ? categories
            .filter(c => String(c?.status ?? '') === '1')
            .filter(c => Number(c?.parent_id ?? 0) === 0)
            .map((c, idx) => {
              const thumb = c?.thumbnail || '';
              return {
                id: String(c?.id ?? idx),
                label: String(c?.name ?? ''),
                imageUrl: thumb ? `${APIURL}/assets/categories/${thumb}` : '',
              };
            })
        : [];

      if (apiItems.length) {
        return apiItems;
      }

      return [
        {id: '1', label: 'Electronic &\nDevices'},
        {id: '2', label: 'Sport &\nOutdoor'},
        {id: '3', label: 'Health &\nBeauty'},
        {id: '4', label: 'Baby &\nToys'},
        {id: '5', label: 'Groceries'},
        {id: '6', label: 'Home &\nGarden'},
        {id: '7', label: 'Fashion'},
        {id: '8', label: 'Auto\nMobile'},
      ];
    },
    [categories],
  );

  const trendingItems = useMemo(() => {
    return Array.isArray(homeProducts) && homeProducts.length
      ? homeProducts.map((p, idx) => {
          const price0 = Array.isArray(p?.prices) && p.prices.length ? p.prices[0] : {};
          return {
            id: Number(p?.id ?? idx),
            title: String(p?.name ?? ''),
            imageUrl: String(p?.image_url ?? ''),
            salesPrice: price0?.sales_price ?? price0?.sale_price ?? p?.sales_price ?? p?.display_price,
            regularPrice: price0?.regular_price ?? p?.regular_price,
            srvRate: p?._srvRate,
            product_type: p?.product_type ?? p?.productType ?? p?.type,
          };
        })
      : [];
  }, [homeProducts]);

  const trendingRows = useMemo(() => {
    if (!Array.isArray(trendingItems) || !trendingItems.length) {
      return {row1: [], row2: []};
    }
    const mid = Math.ceil(trendingItems.length / 2);
    return {
      row1: trendingItems.slice(0, mid),
      row2: trendingItems.slice(mid),
    };
  }, [trendingItems]);

  const bestSellerItems = useMemo(() => {
    const apiItems = Array.isArray(bestSellers) && bestSellers.length
      ? bestSellers.map((p, idx) => {
          const price0 = Array.isArray(p?.prices) && p.prices.length ? p.prices[0] : {};
          return {
            id: String(p?.id ?? idx),
            title: String(p?.name ?? ''),
            imageUrl: String(p?.image_url ?? ''),
            salesPrice: price0?.sales_price ?? price0?.sale_price ?? p?.sales_price,
            regularPrice: price0?.regular_price ?? p?.regular_price,
            srvRate: p?._srvRate,
            product_type: p?.product_type ?? p?.productType ?? p?.type,
          };
        })
      : [];

    if (apiItems.length) {
      return apiItems;
    }

    return [
      {id: '1', title: 'Smart Watch Ultra', imageUrl: '', salesPrice: 32.5, regularPrice: 45},
      {id: '2', title: 'Acer Nitro 5 Gaming PC', imageUrl: '', salesPrice: 32.5, regularPrice: 45},
      {id: '3', title: 'Beats by Dr. Dre Headphones', imageUrl: '', salesPrice: 32.5, regularPrice: 45},
    ];
  }, [bestSellers]);

  const hotArrivalItems = useMemo(() => {
    const apiItems = Array.isArray(hotNewArrivals) && hotNewArrivals.length
      ? hotNewArrivals.map((p, idx) => {
          const price0 = Array.isArray(p?.prices) && p.prices.length ? p.prices[0] : {};
          return {
            id: Number(p?.id ?? idx),
            title: String(p?.name ?? ''),
            imageUrl: String(p?.image_url ?? ''),
            salesPrice: price0?.sales_price ?? price0?.sale_price ?? p?.sales_price ?? p?.display_price,
            regularPrice: price0?.regular_price ?? p?.regular_price,
            srvRate: p?._srvRate,
            product_type: p?.product_type ?? p?.productType ?? p?.type,
          };
        })
      : [];

    if (apiItems.length) {
      return apiItems;
    }

    return [
      {id: 1, title: 'Product', imageUrl: '', salesPrice: 0, regularPrice: 0},
      {id: 2, title: 'Product', imageUrl: '', salesPrice: 0, regularPrice: 0},
      {id: 3, title: 'Product', imageUrl: '', salesPrice: 0, regularPrice: 0},
    ];
  }, [hotNewArrivals]);

  const advertisementItems = useMemo(() => {
    if (!Array.isArray(advertisements) || !advertisements.length) {
      return [];
    }

    return advertisements.map((a, idx) => {
      return {
        id: String(a?.id ?? idx),
        title: String(a?.title ?? ''),
        tag: String(a?.tag ?? ''),
        link: String(a?.link ?? a?.url ?? ''),
        imageUrl: String(a?.image_url ?? ''),
      };
    });
  }, [advertisements]);

  const gridItems = useMemo(
    () => [
      {id: '1', title: 'Smart Watch Ultra', price: '$32.50', old: '$45.00'},
      {id: '2', title: 'Acer Nitro 5 Gaming PC', price: '$32.50', old: '$45.00'},
      {id: '3', title: 'Beats by Dr. Dre Headphones', price: '$32.50', old: '$45.00'},
    ],
    [],
  );

  const onFooterPress = key => {
    if (key === 'Home') {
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

  return (
    <ScreenWrapper topColor="#3F2E93" bottomColor="#FFFFFF" barStyle="light-content" backgroundColor="#FFFFFF">
      <View style={styles.root}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <PrimaryHeader />

          <View style={styles.searchRow}>
            <Search value={query} onChangeText={setQuery} placeholder={t('Search product here...')} style={styles.search} navigation={navigation} onReset={resetSearch} />
          </View>

          {bannerItems.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bannerHList}>
              {bannerItems.map(b => (
                <Pressable
                  key={b.id}
                  onPress={() => {
                    if (b.url) {
                      Linking.openURL(b.url).catch(() => navigation?.navigate?.('Listing'));
                      return;
                    }
                    navigation?.navigate?.('Listing');
                  }}
                  style={({pressed}) => [styles.bannerCardH, pressed && styles.pressed]}>
                  <RemoteImage uri={b.imageUrl} style={styles.bannerImg} />
                  <View style={styles.bannerOverlay}>
                    <Text style={styles.bannerTag}>{b.tag}</Text>
                    <Text style={styles.bannerTitle}>{b.title}</Text>
                    <Text style={styles.bannerOff}>{b.off}</Text>
                    <Pressable
                      onPress={() => {
                        if (b.url) {
                          Linking.openURL(b.url).catch(() => navigation?.navigate?.('Listing'));
                          return;
                        }
                        navigation?.navigate?.('Listing');
                      }}
                      style={({pressed}) => [styles.bannerBtn, pressed && styles.pressedBtn]}>
                      <Text style={styles.bannerBtnText}>{t('Shop Now')}</Text>
                    </Pressable>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <Pressable
              onPress={() => {
                if (activeBanner?.url) {
                  Linking.openURL(activeBanner.url).catch(() => navigation?.navigate?.('Listing'));
                  return;
                }
                navigation?.navigate?.('Listing');
              }}
              style={({pressed}) => [styles.bannerCard, pressed && styles.pressed]}>
              <RemoteImage uri={activeBanner?.imageUrl}
                style={styles.bannerImg}
              />
              <View style={styles.bannerOverlay}>
                <Text style={styles.bannerTag}>{activeBanner?.tag || t('Laptops and Accessories')}</Text>
                <Text style={styles.bannerTitle}>{activeBanner?.title || 'Acer Nitro 5 Gaming Laptop'}</Text>
                <Text style={styles.bannerOff}>{activeBanner?.off || t('Up to 50% Off')}</Text>
                <Pressable
                  onPress={() => {
                    if (activeBanner?.url) {
                      Linking.openURL(activeBanner.url).catch(() => navigation?.navigate?.('Listing'));
                      return;
                    }
                    navigation?.navigate?.('Listing');
                  }}
                  style={({pressed}) => [styles.bannerBtn, pressed && styles.pressedBtn]}>
                  <Text style={styles.bannerBtnText}>{t('Shop Now')}</Text>
                </Pressable>
              </View>
            </Pressable>
          )}

          <View style={styles.quickRow}>
            {[
              {k: 'Shipping', label: t('Free Shipping'), icon: SHIPPING_ICON},
              {k: 'Money', label: t('Money Return'), icon: MONEY_ICON},
              {k: 'Support', label: t('Support 24/7'), icon: SUPPORT_ICON},
              {k: 'Payment', label: t('Secure Payment'), icon: PAYMENT_ICON},
            ].map(it => (
              <View key={it.k} style={styles.quickItem}>
                <Image source={it.icon} style={styles.quickIcon} />
                <Text style={styles.quickText} numberOfLines={2}>
                  {it.label}
                </Text>
              </View>
            ))}
          </View>

          {Array.isArray(dealItems) && dealItems.length ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('Deal of the day')}</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.hList}>
                {dealItems.map(it => (
                  <View key={it.id} style={styles.dealCard}>
                    <Pressable
                      onPress={() => navigation?.navigate?.('Productdesc', {product_id: it.id})}
                      style={({pressed}) => [pressed && styles.pressed]}>
                      <RemoteImage uri={it.imageUrl} style={styles.dealImg} />
                      <Text style={styles.dealName} numberOfLines={2}>
                        {it.title}
                      </Text>
                    </Pressable>

                    <View style={styles.dealBottomRow}>
                      <View style={styles.dealPriceCol}>
                        <Text style={styles.dealPrice}>{money(it.dealPrice, it.srvRate)}</Text>
                        <View style={styles.dealOldRow}>
                          <Text style={styles.dealOld}>{money(it.regularPrice, it.srvRate)}</Text>
                          {!!it.discountPercent && <Text style={styles.dealOff}>{t('Percent Off', {percent: Math.round(it.discountPercent)})}</Text>}
                        </View>
                      </View>
                      <View style={styles.dealCartCol}>{renderCartControl(it)}</View>
                    </View>
                    <WishlistHeart productId={it.id} size={26} style={styles.cardHeart} />
                  </View>
                ))}
              </ScrollView>
            </>
          ) : null}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('Shop by category')}</Text>
            <Pressable
              onPress={() => navigation?.navigate?.('Categories')}
              hitSlop={10}
              style={({pressed}) => [styles.viewAllWrap, pressed && styles.pressed]}>
              <Text style={styles.viewAllText}>{t('View All')}</Text>
              <Text style={styles.viewAllArrow}>+</Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryHList}>
            {categoryItems.map(it => (
              <Pressable
                key={it.id}
                onPress={() =>
                  navigation?.navigate?.('Listing', {
                    category_id: it?.id,
                    category_name: it?.label,
                  })
                }
                style={({pressed}) => [styles.catItem, pressed && styles.pressed]}>
                {it.imageUrl ? (
                  <Image source={{uri: it.imageUrl}} style={styles.catIconImg} />
                ) : (
                  <View style={styles.catIcon} />
                )}
                <Text style={styles.catText} numberOfLines={2}>
                  {it.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('Best seller in the last month')}</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.hList}>
            {bestSellerItems.map(it => (
              <View key={it.id} style={styles.dealCard}>
                <Pressable
                  onPress={() => navigation?.navigate?.('Productdesc', {product_id: it.id})}
                  style={({pressed}) => [pressed && styles.pressed]}>
                  <RemoteImage uri={it.imageUrl} style={styles.dealImg} />
                  <Text style={styles.dealName} numberOfLines={2}>
                    {it.title}
                  </Text>
                </Pressable>

                <View style={styles.dealBottomRow}>
                  <View style={styles.dealPriceCol}>
                    <Text style={styles.dealPrice}>{money(it.salesPrice, it.srvRate)}</Text>
                    <View style={styles.dealOldRow}>
                      <Text style={styles.dealOld}>{money(it.regularPrice, it.srvRate)}</Text>
                    </View>
                  </View>
                  <View style={styles.dealCartCol}>{renderCartControl(it)}</View>
                </View>
                <WishlistHeart productId={it.id} size={26} style={styles.cardHeart} />
              </View>
            ))}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('Trending Products')}</Text>
          </View>

          <View style={styles.trendingWrap}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendingHListTop}>
              {(trendingRows.row1.length ? trendingRows.row1 : [1, 2, 3]).map(it => {
                const item = typeof it === 'number'
                  ? {id: it, title: t('Product'), imageUrl: '', salesPrice: 0, regularPrice: 0}
                  : it;

                return (
                  <View key={String(item.id)} style={styles.dealCard}>
                    <Pressable
                      onPress={() =>
                        typeof it === 'number'
                          ? null
                          : navigation?.navigate?.('Productdesc', {product_id: item.id})
                      }
                      style={({pressed}) => [pressed && styles.pressed]}>
                      <RemoteImage uri={item.imageUrl} style={styles.dealImg} />
                    </Pressable>
                    <Text style={styles.dealName} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <View style={styles.dealBottomRow}>
                      <View style={styles.dealPriceCol}>
                        <Text style={styles.dealPrice}>{money(item.salesPrice, item.srvRate)}</Text>
                        <View style={styles.dealOldRow}>
                          <Text style={styles.dealOld}>{money(item.regularPrice, item.srvRate)}</Text>
                        </View>
                      </View>
                      <View style={styles.dealCartCol}>
                        {typeof it === 'number' ? (
                          <Pressable onPress={() => null} style={styles.dealCartBtnSmall}>
                            <Text style={styles.dealCartTxtSmall}>+</Text>
                          </Pressable>
                        ) : (
                          renderCartControl(item)
                        )}
                      </View>
                    </View>
                    {typeof it === 'number' ? null : (
                      <WishlistHeart productId={item.id} size={26} style={styles.cardHeart} />
                    )}
                  </View>
                );
              })}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trendingHListBottom}>
              {trendingRows.row2.map(item => (
                <View key={String(item.id)} style={styles.dealCard}>
                  <Pressable
                    onPress={() => navigation?.navigate?.('Productdesc', {product_id: item.id})}
                    style={({pressed}) => [pressed && styles.pressed]}>
                    <RemoteImage uri={item.imageUrl} style={styles.dealImg} />
                  </Pressable>
                  <Text style={styles.dealName} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={styles.dealBottomRow}>
                    <View style={styles.dealPriceCol}>
                      <Text style={styles.dealPrice}>{money(item.salesPrice, item.srvRate)}</Text>
                      <View style={styles.dealOldRow}>
                        <Text style={styles.dealOld}>{money(item.regularPrice, item.srvRate)}</Text>
                      </View>
                    </View>
                    <View style={styles.dealCartCol}>{renderCartControl(item)}</View>
                  </View>
                  <WishlistHeart productId={item.id} size={26} style={styles.cardHeart} />
                </View>
              ))}
            </ScrollView>
          </View>

          {advertisementItems.length ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.appleHList}>
              {advertisementItems.map(ad => (
                <View key={ad.id} style={[styles.appleCard, styles.appleCardH]}>
                  <View style={styles.appleLeft}>
                    <Text style={styles.appleTitle} numberOfLines={1}>
                      {ad.title}
                    </Text>
                    <Text style={styles.appleDesc} numberOfLines={3}>
                      {ad.tag}
                    </Text>
                    <Pressable
                      onPress={() => {
                        if (ad.link) {
                          Linking.openURL(ad.link).catch(() => Alert.alert(t('Link'), t('Unable to open link')));
                        }
                      }}
                      style={({pressed}) => [styles.appleBtn, pressed && styles.pressedBtn]}>
                      <Text style={styles.appleBtnText}>{t('Shop Now')}</Text>
                    </Pressable>
                  </View>
                  <Pressable
                    onPress={() => {
                      if (ad.link) {
                        Linking.openURL(ad.link).catch(() => Alert.alert(t('Link'), t('Unable to open link')));
                      }
                    }}
                    style={({pressed}) => [pressed && styles.pressed]}>
                    <RemoteImage uri={ad.imageUrl} style={styles.appleImg} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.appleCard}>
              <View style={styles.appleLeft}>
                <Text style={styles.appleTitle}>Apple Watch</Text>
                <Text style={styles.appleDesc}>{t('Apple Watch Desc')}</Text>
                <Pressable
                  onPress={() => navigation?.navigate?.('Listing')}
                  style={({pressed}) => [styles.appleBtn, pressed && styles.pressedBtn]}>
                  <Text style={styles.appleBtnText}>{t('Shop Now')}</Text>
                </Pressable>
              </View>
              <RemoteImage style={styles.appleImg} />
            </View>
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('Hot new arrivals')}</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.hList}>
            {hotArrivalItems.map(it => (
              <View key={String(it.id)} style={styles.dealCard}>
                <Pressable
                  onPress={() => navigation?.navigate?.('Productdesc', {product_id: it.id})}
                  style={({pressed}) => [pressed && styles.pressed]}>
                  <RemoteImage uri={it.imageUrl} style={styles.dealImg} />
                </Pressable>
                <Text style={styles.dealName} numberOfLines={2}>
                  {it.title}
                </Text>
                <View style={styles.dealBottomRow}>
                  <View style={styles.dealPriceCol}>
                    <Text style={styles.dealPrice}>{money(it.salesPrice, it.srvRate)}</Text>
                    <View style={styles.dealOldRow}>
                      <Text style={styles.dealOld}>{money(it.regularPrice, it.srvRate)}</Text>
                    </View>
                  </View>
                  <View style={styles.dealCartCol}>{renderCartControl(it)}</View>
                </View>
                <WishlistHeart productId={it.id} size={26} style={styles.cardHeart} />
              </View>
            ))}
          </ScrollView>

          <View style={styles.bottomPad} />
        </ScrollView>

        <Footer active="Home" onPress={onFooterPress} />
      </View>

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
                {String(variantProduct?.name ?? variantProduct?.title ?? '')}
              </Text>

              <Pressable
                disabled={variantBusy}
                hitSlop={10}
                onPress={closeVariantModal}
                style={({pressed}) => [styles.modalCloseBtn, pressed && styles.pressed, variantBusy && styles.disabled]}>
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
                return parts.length ? t('Selected Options', {items: parts.join(', ')}) : '';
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
                  const nextSel = {...(variantSelections || {}), [attrKey]: optionValue};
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
                              setVariantSelections(prev => ({...(prev || {}), [key]: optVal}));
                            }}
                            style={({pressed}) => [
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

              <View style={styles.modalPriceRowContainer}>
                <View style={styles.modalPriceLeft}>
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
                        <Text style={styles.modalUnitText}>{unit ? t('Unit Price', {price: formatPrice(unit)}) : ''}</Text>
                        <Text style={styles.modalStockText}>{stock ? t('Stock Count', {stock}) : ''}</Text>
                      </View>
                    );
                  })()}
                </View>

                <View style={styles.modalQtyRow}>
                  <Pressable
                    disabled={variantBusy}
                    onPress={() => setVariantQty(q => Math.max(1, Number(q || 1) - 1))}
                    hitSlop={10}
                    style={({pressed}) => [styles.modalQtyBtn, pressed && styles.pressed, variantBusy && styles.disabled]}>
                    <Text style={styles.modalQtyBtnTxt}>-</Text>
                  </Pressable>

                  <View style={styles.modalQtyValueWrap}>
                    <Text style={styles.modalQtyValue}>{String(variantQty)}</Text>
                  </View>

                  <Pressable
                    disabled={variantBusy}
                    onPress={() => setVariantQty(q => Number(q || 1) + 1)}
                    hitSlop={10}
                    style={({pressed}) => [styles.modalQtyBtn, pressed && styles.pressed, variantBusy && styles.disabled]}>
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
                  setQtyById(prev => {
                    const key = String(productId);
                    const current = Number(prev?.[key] ?? 0);
                    const add = Math.max(1, Number(variantQty || 1));
                    return {...prev, [key]: current + add};
                  });
                  loadCart();
                  setLastCartItem(variantProduct);
                  closeVariantModal();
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

export default Home;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  pressed: {
    opacity: 0.75,
  },
  pressedBtn: {
    opacity: 0.9,
  },
  scrollContent: {
    paddingBottom: hp(3),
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

  searchRow: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
    backgroundColor: '#3F2E93',
    // Keep the search results dropdown above the banner that follows this row
    zIndex: 20,
  },
  search: {
    borderWidth: 0,
  },

  bannerCard: {
    marginTop: hp(1.6),
    marginHorizontal: wp(4),
    borderRadius: wp(4),
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E8F0',
  },
  bannerHList: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.6),
    gap: wp(3),
  },
  bannerCardH: {
    width: wp(92),
    borderRadius: wp(4),
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E8F0',
  },
  bannerImg: {
    width: '100%',
    height: hp(18),
    resizeMode: 'cover',
  },
  bannerOverlay: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    padding: wp(4),
    justifyContent: 'center',
  },
  bannerTag: {
    color: '#FFFFFF',
    fontSize: fp(1.15),
    fontWeight: '800',
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: fp(1.8),
    fontWeight: '900',
    marginTop: hp(0.4),
  },
  bannerOff: {
    color: '#FFFFFF',
    fontSize: fp(1.3),
    fontWeight: '700',
    marginTop: hp(0.4),
  },
  bannerBtn: {
    marginTop: hp(1.1),
    alignSelf: 'flex-start',
    backgroundColor: '#F5C34B',
    borderRadius: wp(2.2),
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.8),
  },
  bannerBtnText: {
    color: '#111118',
    fontSize: fp(1.3),
    fontWeight: '900',
  },

  quickRow: {
    marginTop: hp(1.6),
    paddingHorizontal: wp(4),
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: wp(1.8),
  },
  quickIcon: {
    width: fp(2.6),
    height: fp(2.6),
    resizeMode: 'contain',
    tintColor: '#7A7A86',
  },
  quickText: {
    fontSize: fp(1.05),
    fontWeight: '800',
    color: '#111118',
    lineHeight: fp(1.25),
  },

  sectionHeader: {
    marginTop: hp(1.8),
    paddingHorizontal: wp(4),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    flex: 1,
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#111118',
  },
  viewAllWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewAllText: {
    fontSize: fp(1.2),
    fontWeight: '800',
    color: '#443297',
  },
  viewAllArrow: {
    marginLeft: wp(1.2),
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#443297',
    marginTop: -hp(0.2),
  },

  hList: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(0.2),
    gap: wp(2),
  },
  dealCard: {
    width: wp(28),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(4),
    backgroundColor: '#FFFFFF',
    padding: wp(3),
  },
  // Wishlist heart sits inside the image's top-right corner (card padding is wp(3))
  cardHeart: {
    top: wp(4),
    right: wp(4),
  },
  dealImg: {
    width: '100%',
    height: hp(10),
    resizeMode: 'cover',
    borderRadius: wp(3),
    backgroundColor: '#F3F4F8',
  },
  dealName: {
    marginTop: hp(0.9),
    fontSize: fp(1.15),
    fontWeight: '800',
    color: '#111118',
  },
  dealPriceRow: {
    marginTop: hp(0.8),
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  dealBottomRow: {
    marginTop: hp(0.8),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dealPriceCol: {
    flex: 1,
    justifyContent: 'center',
  },
  dealCartCol: {
    marginLeft: wp(1.5),
  },
  dealPrice: {
    fontSize: fp(1.35),
    fontWeight: '900',
    color: '#111118',
  },
  dealOldInline: {
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#9B9BAB',
    textDecorationLine: 'line-through',
    marginLeft: wp(2),
    marginTop: hp(0.15),
  },
  dealCartRow: {
    marginTop: hp(0.7),
    alignItems: 'flex-end',
  },
  dealCartBtn: {
    width: wp(8.5),
    height: wp(8.5),
    borderRadius: wp(2),
    backgroundColor: '#F5C34B',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    elevation: 10,
  },
  dealCartIcon: {
    width: fp(2.2),
    height: fp(2.2),
    resizeMode: 'contain',
    tintColor: '#111118',
  },
  dealQtyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5C34B',
    height: wp(7.5),
    borderRadius: wp(2),
    paddingHorizontal: wp(0.8),
    width: wp(14),
    zIndex: 10,
    elevation: 10,
  },
  dealQtyBtn: {
    width: wp(4.5),
    height: wp(4.5),
    borderRadius: wp(1.2),
    backgroundColor: '#111118',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealQtyTxt: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: -hp(0.15),
  },
  homeAddBtn: {
    paddingHorizontal: wp(2),
  },
  homeAddBtnText: {
    fontSize: fp(1.05),
    fontWeight: '900',
  },
  homeAddBtnIcon: {
    width: fp(1.8),
    height: fp(1.8),
  },
  dealCartBtnSmall: {
    width: wp(7.5),
    height: wp(7.5),
    borderRadius: wp(2),
    backgroundColor: '#F5C34B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dealCartTxtSmall: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#111118',
    marginTop: -hp(0.2),
  },
  dealQtyVal: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#111118',
  },
  dealCartTxt: {
    fontSize: fp(1.8),
    fontWeight: '900',
    color: '#111118',
    marginTop: -hp(0.2),
  },
  disabled: {
    opacity: 0.6,
  },
  dealOldRow: {
    marginTop: hp(0.35),
    flexDirection: 'row',
    alignItems: 'center',
  },
  dealOld: {
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#9B9BAB',
    textDecorationLine: 'line-through',
    marginRight: wp(2),
  },
  dealOff: {
    fontSize: fp(1.05),
    fontWeight: '800',
    color: '#FF7A3D',
  },

  appleHList: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.4),
    paddingBottom: hp(0.6),
  },
  appleCardH: {
    width: wp(92),
    marginTop: 0,
    marginHorizontal: 0,
    marginRight: wp(3),
  },

  trendingWrap: {
    paddingTop: hp(1.2),
  },
  trendingHListTop: {
    paddingHorizontal: wp(4),
    paddingBottom: hp(0.9),
    gap: wp(2),
  },
  trendingHListBottom: {
    paddingHorizontal: wp(4),
    paddingBottom: hp(0.2),
    gap: wp(2),
  },

  productsHList: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(0.2),
  },
  productsPage: {
    width: wp(92),
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: hp(1.2),
  },

  categoryRow: {
    marginTop: hp(1.2),
    paddingHorizontal: wp(4),
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  categoryHList: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(0.3),
  },
  catItem: {
    width: wp(18.4),
    alignItems: 'center',
    marginRight: wp(1.4),
  },
  catIcon: {
    width: wp(15),
    height: wp(15),
    borderRadius: wp(7.5),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
    marginBottom: hp(0.8),
  },
  catIconImg: {
    width: wp(15),
    height: wp(15),
    borderRadius: wp(7.5),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
    marginBottom: hp(0.8),
    resizeMode: 'cover',
  },
  catText: {
    textAlign: 'center',
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#111118',
  },

  tabRow: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.1),
    gap: wp(2.2),
  },
  tab: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.7),
    borderRadius: wp(6),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
  },
  tabActive: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.7),
    borderRadius: wp(6),
    backgroundColor: '#443297',
  },
  tabText: {
    fontSize: fp(1.1),
    fontWeight: '700',
    color: '#111118',
  },
  tabTextActive: {
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#FFFFFF',
  },

  gridRow: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.2),
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: wp(3),
  },
  gridCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(4),
    backgroundColor: '#FFFFFF',
    padding: wp(3),
  },
  gridImg: {
    width: '100%',
    height: hp(10),
    resizeMode: 'cover',
    borderRadius: wp(3),
    backgroundColor: '#F3F4F8',
  },
  gridName: {
    marginTop: hp(0.9),
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#111118',
  },
  gridPrice: {
    marginTop: hp(0.7),
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#111118',
  },
  gridOld: {
    marginTop: hp(0.2),
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#9B9BAB',
    textDecorationLine: 'line-through',
  },

  appleCard: {
    marginTop: hp(2),
    marginHorizontal: wp(4),
    borderRadius: wp(4),
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    padding: wp(3.5),
    alignItems: 'center',
  },
  appleLeft: {
    flex: 1,
    paddingRight: wp(2.5),
  },
  appleTitle: {
    fontSize: fp(1.9),
    fontWeight: '900',
    color: '#111118',
  },
  appleDesc: {
    marginTop: hp(0.6),
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#6C6C7A',
    lineHeight: fp(1.4),
  },
  appleBtn: {
    marginTop: hp(1.1),
    alignSelf: 'flex-start',
    backgroundColor: '#F5C34B',
    borderRadius: wp(2.2),
    paddingHorizontal: wp(4),
    paddingVertical: hp(0.8),
  },
  appleBtnText: {
    color: '#111118',
    fontSize: fp(1.2),
    fontWeight: '900',
  },
  appleImg: {
    width: wp(22),
    height: wp(22),
    resizeMode: 'cover',
    borderRadius: wp(3),
    backgroundColor: '#F3F4F8',
  },

  bottomPad: {
    height: hp(2),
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
    textDecorationLine: 'line-through',
  },
  modalPriceRowContainer: {
    marginTop: hp(2),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalPriceLeft: {
    flex: 1,
  },
  modalQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalQtyBtn: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(2),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#F5F5F7',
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
    width: wp(12),
    height: wp(10),
    borderRadius: wp(2),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: wp(2),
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
});
