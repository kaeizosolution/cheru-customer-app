import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';
import ScreenWrapper from '../../components/ScreenWrapper';
import { fp, hp, wp } from '../../helpers/Dimensions';
import { BACKARROWWHITE, BANNERSMALL, CARTBLACKICON, LOGOWHITE, USERBLACKICON } from '../../assets/Icon';
import Search from '../../components/Search';
import Addtocartbutton from '../../components/Addtocartbutton';
import { APIURL } from '../../helpers/Constants';
import { MOBILE_MAX_LENGTH, sanitizeMobile } from '../../helpers/Mobile';
import { getAccessToken } from '../../helpers/Auth';
import { useCart } from '../../context/CartContext';
import { useCurrency } from '../../context/CurrencyContext';
import WishlistHeart from '../../components/WishlistHeart';
import ImageZoomModal from '../../components/ImageZoomModal';
import VideoPlayerModal from '../../components/VideoPlayerModal';
import PrimaryHeader from '../../components/PrimaryHeader';
import { useTranslation } from 'react-i18next';

const Productdesc = ({ navigation, route }) => {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');

  const productIdParam = route?.params?.product_id ?? route?.params?.productId ?? route?.params?.id;
  const [loading, setLoading] = useState(false);
  const [productDetail, setProductDetail] = useState(null);
  const [selectedAttrs, setSelectedAttrs] = useState({});
  const [selectedVariation, setSelectedVariation] = useState(null);
  const [cartModalOpen, setCartModalOpen] = useState(false);
  const [cartQty, setCartQty] = useState(1);
  const [cartBusy, setCartBusy] = useState(false);
  const { refreshCartCount } = useCart();
  const { formatPrice } = useCurrency();
  const [activeTab, setActiveTab] = useState('description');
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [enquiryName, setEnquiryName] = useState('');
  const [enquiryEmail, setEnquiryEmail] = useState('');
  const [enquiryMobile, setEnquiryMobile] = useState('');
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [customerProfile, setCustomerProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewsCount, setReviewsCount] = useState(0);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loadingRelated, setLoadingRelated] = useState(false);
  const [chatAvailable, setChatAvailable] = useState(false);

  const resetSearch = () => {
    setQuery('');
  };

  const resolvedDetail = useMemo(() => {
    if (productDetail && typeof productDetail === 'object' && !Array.isArray(productDetail)) {
      const nested = productDetail?.product;
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        return nested;
      }
    }
    return productDetail;
  }, [productDetail]);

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

  const productIdResolved = resolvedDetail?.id ?? resolvedDetail?.product_id ?? productIdParam;

  const showToast = msg => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(String(msg), ToastAndroid.SHORT);
      return;
    }
    Alert.alert('', String(msg));
  };

  const loadProfile = async () => {
    const token = await getAccessToken();
    if (!token) {
      setCustomerProfile(null);
      return null;
    }
    if (loadingProfile) {
      return customerProfile;
    }
    try {
      setLoadingProfile(true);
      const res = await fetch(`${APIURL}/api/v1/profile`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (!ok) {
        return null;
      }
      const data = json?.data?.data ?? json?.data;
      const c = data?.customer ?? data;
      setCustomerProfile(c || null);
      return c || null;
    } catch (e) {
      return null;
    } finally {
      setLoadingProfile(false);
    }
  };

  const getProfileFullName = c => {
    const fname = String(c?.fname ?? c?.first_name ?? c?.firstname ?? '').trim();
    const lname = String(c?.lname ?? c?.last_name ?? c?.lastname ?? '').trim();
    const full = `${fname}${fname && lname ? ' ' : ''}${lname}`.trim();
    return full || String(c?.name ?? '').trim();
  };

  const openEnquiryModal = () => {
    setEnquiryMessage('');
    const fill = c => {
      const full = getProfileFullName(c);
      const email = c?.email != null ? String(c.email) : '';
      const mobile = c?.mobile != null ? String(c.mobile) : '';
      setEnquiryName(full);
      setEnquiryEmail(email);
      setEnquiryMobile(mobile);
    };

    if (customerProfile) {
      fill(customerProfile);
      setEnquiryModalOpen(true);
      return;
    }

    setEnquiryModalOpen(true);
    loadProfile().then(c => {
      if (c) {
        fill(c);
      }
    });
  };

  const closeEnquiryModal = () => {
    setEnquiryModalOpen(false);
  };

  const submitProductEnquiry = async () => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    const n = enquiryName.trim();
    const e = enquiryEmail.trim();
    const m = enquiryMobile.trim();
    const msg = enquiryMessage.trim();

    if (!n || !e || !m || !msg) {
      Alert.alert(t('Enquiry'), t('All fields are mandatory'));
      return;
    }

    if (!productIdResolved) {
      Alert.alert(t('Enquiry'), t('Product not found'));
      return;
    }

    try {
      setSubmittingEnquiry(true);
      const body = new FormData();
      body.append('product_id', String(productIdResolved));
      body.append('fname', n);
      body.append('email', e);
      body.append('message', msg);

      const res = await fetch(`${APIURL}/api/v1/product-enquiry/add`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(authValue ? { Authorization: authValue } : null),
          ...(token ? { token: String(token) } : null),
        },
        body,
      });

      const json = await res.json().catch(() => null);
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true || String(json.message).toLowerCase().includes('successfully'));
      if (!ok) {
        const errMsg = (json && (json.message || json.error)) || t('Failed to send enquiry');
        Alert.alert(t('Enquiry'), errMsg);
        return;
      }

      showToast(t('Enquiry sent successfully'));
      setEnquiryMessage('');
      closeEnquiryModal();
    } catch (err) {
      Alert.alert(t('Enquiry'), t('Network error. Please try again'));
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const openCartModal = () => {
    setCartQty(1);
    setCartModalOpen(true);
  };

  const closeCartModal = () => {
    if (cartBusy) {
      return;
    }
    setCartModalOpen(false);
  };

  const placeInCart = async ({ quantity }) => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    if (!productIdResolved) {
      Alert.alert(t('Cart'), t('Product not found'));
      return false;
    }

    const variationId = selectedVariation?.variation_id ?? selectedVariation?.variationId ?? selectedVariation?.id;
    if (isVariable && !variationId) {
      Alert.alert(t('Cart'), t('Please select all variations'));
      return false;
    }

    try {
      setCartBusy(true);
      const body = new FormData();
      body.append('product_id', String(productIdResolved));
      body.append('quantity', String(quantity));
      if (isVariable && variationId != null && String(variationId).length) {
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
          return false;
        }
        Alert.alert(t('Cart'), msg);
        return false;
      }

      refreshCartCount();
      showToast(t('Added to cart'));
      return true;
    } catch (e) {
      Alert.alert(t('Cart'), t('Network error. Please try again'));
      return false;
    } finally {
      setCartBusy(false);
    }
  };

  const loadProductDetail = async () => {
    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    if (!productIdParam) {
      setProductDetail(null);
      return;
    }

    try {
      setLoading(true);
      const body = new FormData();
      body.append('product_id', String(productIdParam));
      const res = await fetch(`${APIURL}/api/v1/products/detail`, {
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
        const msg = (json && (json.message || json.error)) || t('Failed to load product details');
        Alert.alert(t('Product'), String(msg));
        setProductDetail(null);
        return;
      }

      const payload = json?.data ?? json ?? null;
      // Keep the server's session rate: shipping_info.amount comes already converted with it
      setProductDetail(
        payload && typeof payload === 'object' && !Array.isArray(payload)
          ? { ...payload, _srvRate: Number(json?.currency?.rate) || 1 }
          : payload || null,
      );

      console.log('Product Detail API Response:', JSON.stringify(json, null, 2));

      const reviewsData = payload?.reviews ?? {};
      const reviewsRaw = reviewsData?.list ?? reviewsData?.reviews ?? [];
      let reviewsList = Array.isArray(reviewsRaw) ? reviewsRaw : [];

      if (!reviewsList.length && typeof payload === 'object') {
        const productObj = payload?.product ?? payload;
        if (typeof productObj === 'object' && !Array.isArray(productObj)) {
          const nestedReviews = productObj?.reviews ?? productObj?.review_data ?? productObj?.reviewData ?? [];
          reviewsList = Array.isArray(nestedReviews) ? nestedReviews : [];
        }
      }

      console.log('Extracted Reviews List:', reviewsList);
      setReviews(reviewsList);

      const breakdown = reviewsData?.breakdown ?? {};
      const countRaw = breakdown?.total ?? breakdown?.count ?? breakdown?.reviews_count ?? payload?.reviews_count ?? payload?.product?.reviews_count ?? payload?.review_count ?? payload?.data?.reviews_count ?? reviewsList.length;
      setReviewsCount(Number(countRaw) || 0);
    } catch (e) {
      setProductDetail(null);
    } finally {
      setLoading(false);
    }
  };

  const loadRelatedProducts = async pid => {
    if (!pid) {
      setRelatedProducts([]);
      return;
    }

    const token = await getAccessToken();
    const authValue = token
      ? (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`)
      : '';

    try {
      setLoadingRelated(true);
      const body = new FormData();
      body.append('product_id', String(pid));
      const res = await fetch(`${APIURL}/api/v1/products/related_products`, {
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
        setRelatedProducts([]);
        return;
      }

      const itemsRaw = json?.data?.items ?? json?.data ?? [];
      const items = Array.isArray(itemsRaw) ? itemsRaw : [];
      setRelatedProducts(items);
    } catch (e) {
      setRelatedProducts([]);
    } finally {
      setLoadingRelated(false);
    }
  };

  useEffect(() => {
    loadProductDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productIdParam, i18n.language]);

  useEffect(() => {
    loadRelatedProducts(productIdResolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productIdResolved, i18n.language]);

  // "Chat with Supplier" is shown only when the supplier's membership plan allows chat
  useEffect(() => {
    let cancelled = false;
    setChatAvailable(false);
    if (!productIdResolved) {
      return undefined;
    }
    fetch(`${APIURL}/api/v1/chat/availability?product_id=${encodeURIComponent(String(productIdResolved))}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
      .then(res => res.json())
      .then(json => {
        if (!cancelled) {
          setChatAvailable(Number(json?.status) === 1 && Number(json?.data?.allow_chat) === 1);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [productIdResolved]);

  const openChat = async () => {
    const token = await getAccessToken();
    if (!token) {
      Alert.alert(t('Login'), t('Please login to chat with the supplier'));
      navigation?.navigate?.('Login');
      return;
    }
    navigation?.navigate?.('Chat', { product_id: productIdResolved });
  };

  useEffect(() => {
    const p = resolvedDetail || null;
    const tokenDefault = (p && (p.default_selection || p.defaultSelection)) || (productDetail && (productDetail.default_selection || productDetail.defaultSelection)) || null;

    const defaultAttrs =
      tokenDefault && typeof tokenDefault === 'object' && !Array.isArray(tokenDefault) && Object.keys(tokenDefault).length
        ? tokenDefault
        : null;

    const hasUserSelection = selectedAttrs && typeof selectedAttrs === 'object' && Object.keys(selectedAttrs).length;
    if (hasUserSelection) {
      return;
    }

    const firstVar = Array.isArray(variations) && variations.length ? variations[0] : null;
    const initialAttrs = defaultAttrs || firstVar?.attributes || {};
    setSelectedAttrs(initialAttrs && typeof initialAttrs === 'object' ? initialAttrs : {});
    setSelectedVariation(firstVar || null);
    setActiveThumb(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedDetail, productDetail, variations]);

  useEffect(() => {
    const unsub = navigation?.addListener?.('focus', () => {
      loadProductDetail();
    });
    return () => {
      if (typeof unsub === 'function') {
        unsub();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation]);

  const thumbnails = useMemo(() => {
    const varImgs =
      selectedVariation?.image_urls ||
      selectedVariation?.images ||
      selectedVariation?.imageUrls ||
      selectedVariation?.image_url ||
      null;

    const varList = Array.isArray(varImgs)
      ? varImgs
      : typeof varImgs === 'string'
        ? [varImgs]
        : [];

    if (varList.length) {
      const resolved = varList
        .filter(Boolean)
        .map(u => (String(u).startsWith('http') ? String(u) : `${APIURL}${String(u).startsWith('/') ? '' : '/'}${String(u)}`));
      return resolved.length ? resolved : [];
    }

    const imgs =
      resolvedDetail?.images ||
      resolvedDetail?.gallery ||
      resolvedDetail?.product_images ||
      resolvedDetail?.productImages ||
      resolvedDetail?.image_urls ||
      productDetail?.images ||
      productDetail?.gallery ||
      productDetail?.product_images ||
      productDetail?.image_urls ||
      productDetail?.product?.images ||
      productDetail?.product?.gallery ||
      productDetail?.product?.product_images ||
      productDetail?.product?.image_urls ||
      [];

    const normalized = Array.isArray(imgs)
      ? imgs
        .map(x => (typeof x === 'string' ? x : x?.image_url || x?.url || x?.src || x?.path))
        .filter(Boolean)
      : [];

    if (!normalized.length) {
      const single = resolvedDetail?.image_url || resolvedDetail?.imageUrl || resolvedDetail?.image || resolvedDetail?.thumbnail || productDetail?.image_url || productDetail?.image || productDetail?.product?.image_url || productDetail?.product?.image;
      if (single) {
        normalized.push(single);
      }
    }

    const resolved = normalized
      .filter(Boolean)
      .map(u => (String(u).startsWith('http') ? String(u) : `${APIURL}${String(u).startsWith('/') ? '' : '/'}${String(u)}`));

    console.log('Extracted Thumbnails:', resolved);
    console.log('Product Detail Structure:', JSON.stringify(productDetail, null, 2));
    return resolved.length ? resolved : [];
  }, [resolvedDetail, selectedVariation, productDetail]);
  const [activeThumb, setActiveThumb] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);

  // Uploaded product video (MP4), e.g. https://…/uploads/product_videos/<file>.mp4
  const videoUrl = useMemo(() => {
    const raw = resolvedDetail?.video_url || productDetail?.video_url || productDetail?.product?.video_url || '';
    if (!raw) {
      return '';
    }
    const s = String(raw);
    return s.startsWith('http') ? s : `${APIURL}${s.startsWith('/') ? '' : '/'}${s}`;
  }, [resolvedDetail, productDetail]);

  const isVariable =
    String(resolvedDetail?.product_type || resolvedDetail?.productType || resolvedDetail?.type || '')
      .trim()
      .toLowerCase() === 'variable';
  const variations = useMemo(() => {
    const raw =
      productDetail?.variations ||
      productDetail?.variation ||
      productDetail?.variation_list ||
      productDetail?.variation_data ||
      resolvedDetail?.variations ||
      resolvedDetail?.variation ||
      resolvedDetail?.variation_list ||
      resolvedDetail?.variation_data ||
      [];
    if (Array.isArray(raw)) {
      return raw;
    }
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  }, [productDetail, resolvedDetail]);

  const availableAttributes = useMemo(() => {
    const raw =
      productDetail?.available_attributes ||
      productDetail?.availableAttributes ||
      productDetail?.attributes ||
      productDetail?.available_attribute ||
      resolvedDetail?.available_attributes ||
      resolvedDetail?.availableAttributes ||
      resolvedDetail?.attributes ||
      resolvedDetail?.available_attribute ||
      {};
    const a =
      typeof raw === 'string'
        ? (() => {
          try {
            return JSON.parse(raw);
          } catch (e) {
            return {};
          }
        })()
        : raw;

    if (!a || typeof a !== 'object' || Array.isArray(a)) {
      return {};
    }
    return a;
  }, [productDetail, resolvedDetail]);

  const normalizeKey = k => String(k || '').trim();
  const normalizeVal = v => String(v || '').trim();
  const normalizeCmp = v => normalizeVal(v).toLowerCase();

  const readAttrValue = (obj, key) => {
    if (!obj || typeof obj !== 'object') {
      return undefined;
    }
    if (obj[key] != null) {
      return obj[key];
    }
    const lower = String(key || '').toLowerCase();
    const hit = Object.keys(obj).find(k => String(k).toLowerCase() === lower);
    return hit ? obj[hit] : undefined;
  };

  const buildMatch = attrs => {
    const clean = attrs && typeof attrs === 'object' ? attrs : {};
    const nonEmptyKeys = Object.keys(clean).filter(k => normalizeVal(clean[k] ?? '').length);
    const exact = variations.find(v => {
      const va = v?.attributes || {};
      return nonEmptyKeys.every(k => normalizeCmp(readAttrValue(va, normalizeKey(k))) === normalizeCmp(clean[k]));
    });
    if (exact) {
      return exact;
    }
    if (!nonEmptyKeys.length) {
      return variations[0] || null;
    }
    return null;
  };

  useEffect(() => {
    if (!isVariable) {
      setSelectedVariation(null);
      return;
    }
    const match = buildMatch(selectedAttrs);
    setSelectedVariation(match || null);
    setActiveThumb(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVariable, selectedAttrs, variations]);

  const isOptionEnabled = (attrKey, optionValue) => {
    if (!isVariable || !variations.length) {
      return true;
    }
    const next = { ...(selectedAttrs || {}) };
    next[attrKey] = optionValue;
    const keys = Object.keys(next).filter(k => normalizeVal(next[k] ?? '').length);
    return variations.some(v => {
      const va = v?.attributes || {};
      return keys.every(k => normalizeCmp(readAttrValue(va, normalizeKey(k))) === normalizeCmp(next[k]));
    });
  };

  const selectAttr = (attrKey, optionValue) => {
    setSelectedAttrs(prev => {
      const next = { ...(prev || {}) };
      next[attrKey] = optionValue;
      return next;
    });
  };

  const product = useMemo(() => {
    const p = resolvedDetail || {};
    const prices = Array.isArray(p?.prices) ? p.prices : [];
    const baseRegular = parseMoney(prices?.[0]?.regular_price ?? p?.regular_price ?? p?.regularPrice);
    const baseSale = parseMoney(prices?.[0]?.sale_price ?? p?.sale_price ?? p?.salePrice);

    const varRegular = parseMoney(selectedVariation?.mrp ?? selectedVariation?.regular_price ?? selectedVariation?.regularPrice);
    const varSale = parseMoney(selectedVariation?.effective_price ?? selectedVariation?.price ?? selectedVariation?.sale_price ?? selectedVariation?.salePrice);
    const regular = isVariable && selectedVariation ? (varRegular || baseRegular) : baseRegular;
    const sale = isVariable && selectedVariation ? (varSale || varRegular || baseSale || baseRegular) : baseSale;

    const effectiveSale = sale || regular;
    const offPct = regular > 0 && effectiveSale > 0 && effectiveSale < regular ? Math.round(((regular - effectiveSale) / regular) * 100) : 0;

    return {
      category: String(p?.category_name ?? p?.category ?? p?.cat_name ?? ''),
      brand: String(p?.brand_name ?? p?.brand ?? ''),
      name: String(p?.name ?? p?.product_name ?? ''),
      price: formatPrice(effectiveSale || 0),
      priceValue: effectiveSale || 0,
      originalPrice: regular ? formatPrice(regular) : '',
      off: offPct ? t('Percent Off', { percent: offPct }) : '',
      sku: p?.sku ? `SSKU: ${String(p.sku)}` : '',
      categories: p?.category_name ? `Categories: ${String(p.category_name)}` : '',
      tags: p?.tags ? `Tags: ${String(p.tags)}` : '',
      description: String(p?.description ?? p?.short_description ?? p?.shortDescription ?? ''),
    };
  }, [resolvedDetail, isVariable, selectedVariation, t, formatPrice]);

  // Where quantity prices come from: the chosen variation for variable products, and the
  // single built-in variation for simple products (the API sends one with price_tiers).
  const pricingVariation = useMemo(
    () => (isVariable ? selectedVariation : variations[0] || null),
    [isVariable, selectedVariation, variations],
  );

  // e.g. [{min_qty: 1, max_qty: 9, price: "399.00"}, {min_qty: 10, max_qty: 99, price: "299.00"}]
  const variationPriceTiers = useMemo(() => {
    const raw = pricingVariation?.price_tiers || pricingVariation?.priceTiers || [];
    return (Array.isArray(raw) ? raw : [])
      .map(tier => ({
        min: Math.max(1, Number(tier?.min_qty ?? tier?.minQty ?? 1) || 1),
        max: Number(tier?.max_qty ?? tier?.maxQty ?? 0) || 0, // 0 = no upper limit
        price: parseMoney(tier?.price),
      }))
      .filter(tier => tier.price > 0)
      .sort((a, b) => a.min - b.min);
  }, [pricingVariation]);

  // Same rule as the backend cart (Cart_model::_resolve_price_for_qty_tiers):
  // first tier with min <= qty <= max (max 0 = open-ended), otherwise the last tier.
  const tierForQty = qty => {
    if (!variationPriceTiers.length) {
      return null;
    }
    const q = Math.max(1, Number(qty) || 1);
    return (
      variationPriceTiers.find(tier => q >= tier.min && (tier.max <= 0 || q <= tier.max)) ||
      variationPriceTiers[variationPriceTiers.length - 1]
    );
  };

  const tierLabel = tier =>
    tier.max > 0 ? t('Tier Pieces', { min: tier.min, max: tier.max }) : t('Tier Pieces Plus', { min: tier.min });

  const selectedSummary = useMemo(() => {
    const attrs = selectedAttrs && typeof selectedAttrs === 'object' ? selectedAttrs : {};
    const parts = Object.keys(attrs)
      .filter(k => normalizeVal(attrs[k] ?? '').length)
      .map(k => `${normalizeKey(k)}: ${normalizeVal(attrs[k])}`);
    return parts.join(', ');
  }, [selectedAttrs]);

  // Tier that applies to the quantity chosen in the cart popup, and the next cheaper one
  const activeTier = tierForQty(cartQty);
  const nextTier = activeTier
    ? variationPriceTiers.find(tier => tier.min > (Number(cartQty) || 1) && tier.price < activeTier.price)
    : null;

  const modalUnitPriceNumber = useMemo(() => {
    if (activeTier) {
      return activeTier.price;
    }
    const val = pricingVariation?.effective_price ?? pricingVariation?.price;
    const n = parseMoney(val);
    if (n) {
      return n;
    }
    return product.priceValue;
  }, [activeTier, product.priceValue, pricingVariation]);

  const modalUnitPrice = modalUnitPriceNumber
    ? formatPrice(modalUnitPriceNumber)
    : product.price;

  const modalTotalPrice = useMemo(() => {
    const qty = Number(cartQty) || 1;
    const total = (modalUnitPriceNumber || 0) * qty;
    if (total) {
      return formatPrice(total);
    }
    return product.price;
  }, [cartQty, modalUnitPriceNumber, product.price, formatPrice]);

  const modalStock = useMemo(() => {
    const s = pricingVariation?.stock ?? pricingVariation?.qty ?? pricingVariation?.quantity;
    if (s == null) {
      return '';
    }
    return String(s);
  }, [pricingVariation]);

  // Shipping box, worked out the same way as the website (product_detail_modern.php):
  // inclusive products ship free; exclusive ones use the weight slab that matches the
  // chosen variation's chargeable weight, max(actual, L×W×H / 5000). Slab prices are base currency.
  const shipping = useMemo(() => {
    const initial = productDetail?.shipping_info || resolvedDetail?.shipping_info || null;
    if (!initial || typeof initial !== 'object') {
      return null;
    }
    const num = x => {
      const n = Number(x);
      return Number.isFinite(n) ? n : 0;
    };
    const v = pricingVariation;
    const parentExclusive = String(initial.shipping_type || 'inclusive').toLowerCase() === 'exclusive';
    const exclusive = parentExclusive && !(v && String(v.shipping_type || '').toLowerCase() === 'inclusive');

    const len = v ? num(v.length) : num(resolvedDetail?.length);
    const wid = v ? num(v.width) : num(resolvedDetail?.width);
    const hgt = v ? num(v.height) : num(resolvedDetail?.height);
    const weight = v && v.weight != null ? num(v.weight) : num(initial.actual_weight);
    const chargeable = Math.max(weight, (len * wid * hgt) / 5000);
    const dimensions = len > 0 && wid > 0 && hgt > 0 ? `${len} × ${wid} × ${hgt} cm` : String(initial.dimensions || '');
    const shownWeight = chargeable > 0 ? chargeable : num(initial.chargeable_weight);

    if (!exclusive) {
      return {
        free: true,
        eta: String(initial.delivery_time || ''),
        weight: shownWeight,
        dimensions,
      };
    }

    const slabs = Array.isArray(productDetail?.shipping_slabs) ? productDetail.shipping_slabs : [];
    const fallbackRate = slabs.length && num(slabs[0].price) > 0 ? num(slabs[0].price) : 5;
    const totalWeight = chargeable > 0 ? chargeable : 0.5;
    let eta = String(initial.delivery_time || '');
    let slab = null;
    let price = 0;
    if (slabs.length) {
      slab = slabs.find(s => totalWeight >= num(s.min_weight) && totalWeight <= num(s.max_weight)) || null;
      if (slab) {
        price = num(slab.price);
      } else if (totalWeight < num(slabs[0].min_weight)) {
        slab = slabs[0];
        price = num(slab.price);
      } else {
        slab = slabs[slabs.length - 1];
        const excessW = Math.ceil(Math.max(0, totalWeight - num(slab.max_weight)));
        price = num(slab.price) + excessW * num(slab.excess_per_kg_price);
      }
      eta = String(slab?.delivery_time || eta);
    } else if (num(initial.amount) > 0) {
      price = num(initial.amount) / (productDetail?._srvRate || 1);
    }
    if (price <= 0) {
      price = fallbackRate;
    }
    return {
      free: false,
      amount: price,
      eta,
      slabTitle: String(slab?.title || initial.slab_title || ''),
      weight: shownWeight,
      dimensions,
    };
  }, [productDetail, resolvedDetail, pricingVariation]);

  return (
    <ScreenWrapper topColor="#FFFFFF" bottomColor="#FFFFFF" barStyle="dark-content" backgroundColor="#FFFFFF">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PrimaryHeader />
        <View style={styles.searchRow}>
          <Search value={query} onChangeText={setQuery} placeholder={t('Search product here...')} style={styles.search} navigation={navigation} onReset={resetSearch} />
        </View>

        <View style={styles.imageWrap}>
          {loading ? (
            <View style={styles.heroLoading}>
              <ActivityIndicator size="large" color="#443297" />
            </View>
          ) : thumbnails.length > 0 && thumbnails[activeThumb] ? (
            <Pressable
              onPress={() => setZoomOpen(true)}
              accessibilityRole="imagebutton"
              accessibilityLabel={t('Tap to zoom')}>
              <Image
                source={{ uri: thumbnails[activeThumb] }}
                style={styles.hero}
              />
              <View style={styles.zoomHint} pointerEvents="none">
                <Text style={styles.zoomHintText}>{t('Tap to zoom')}</Text>
              </View>
            </Pressable>
          ) : null}
          {!loading ? (
            <WishlistHeart productId={productIdResolved} size={40} style={styles.heroHeart} />
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.thumbRow}>
          {thumbnails.map((src, idx) => {
            const active = idx === activeThumb;
            return (
              <Pressable
                key={idx}
                onPress={() => setActiveThumb(idx)}
                style={({ pressed }) => [
                  styles.thumbCard,
                  active && styles.thumbCardActive,
                  pressed && styles.pressed,
                ]}>
                <Image source={src ? { uri: src } : BANNERSMALL} style={styles.thumbImg} />
              </Pressable>
            );
          })}
          {videoUrl && !loading ? (
            // Video tile, like the website: first product image dimmed with a play button
            <Pressable
              onPress={() => setVideoOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t('Play product video')}
              style={({ pressed }) => [styles.thumbCard, pressed && styles.pressed]}>
              <Image source={thumbnails[0] ? { uri: thumbnails[0] } : BANNERSMALL} style={styles.thumbImg} />
              <View style={styles.videoThumbOverlay} pointerEvents="none">
                <View style={styles.playCircle}>
                  <Text style={styles.playIcon}>{'\u25B6'}</Text>
                </View>
              </View>
            </Pressable>
          ) : null}
        </ScrollView>

        <ImageZoomModal
          visible={zoomOpen}
          uri={thumbnails[activeThumb]}
          onClose={() => setZoomOpen(false)}
        />
        <VideoPlayerModal
          visible={videoOpen}
          uri={videoUrl}
          onClose={() => setVideoOpen(false)}
        />

        <View style={styles.ratingRow}>
          <Text style={styles.stars}>★★★★★</Text>
          <Text style={styles.ratingText}>({reviewsCount})</Text>
        </View>

        <Text style={styles.categoryText}>{product.category}</Text>
        <Text style={styles.title}>{product.name}</Text>

        <View style={styles.priceCard}>
          <View style={styles.priceTop}>
            <Text style={styles.price}>{product.price}</Text>
          </View>

          <View style={styles.priceSubRow}>
            {product.originalPrice ? <Text style={styles.oldPrice}>{product.originalPrice}</Text> : null}
            {product.off ? <Text style={styles.off}>{product.off}</Text> : null}
          </View>

          {variationPriceTiers.length > 1 ? (
            // Quantity price tiers, shown for simple and variable products alike (as on the website)
            <View style={styles.tiersRow}>
              {variationPriceTiers.map((tier, idx) => (
                <View key={`${tier.min}-${idx}`} style={styles.tierCard}>
                  <Text style={styles.tierRange}>{tierLabel(tier)}</Text>
                  <Text style={styles.tierPrice}>{formatPrice(tier.price)}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {isVariable && Object.keys(availableAttributes || {}).length ? (
            <View style={styles.variationWrapMain}>
              <View style={styles.variationHeader}>
                <Text style={styles.variationTitle}>{t('Variations')}</Text>
                <Text style={styles.variationSelectNow}>{t('Select now')}</Text>
              </View>

              {Object.keys(availableAttributes).map(key => {
                const attrKey = normalizeKey(key);
                const optionsRaw = availableAttributes[key];
                const options = Array.isArray(optionsRaw) ? optionsRaw : [];
                if (!options.length) {
                  return null;
                }

                return (
                  <View key={attrKey} style={styles.variationGroupMain}>
                    <Text style={styles.variationLabelMain}>{`${attrKey}:`}</Text>
                    <View style={styles.variationOptionsRow}>
                      {options.map(opt => {
                        const value = normalizeVal(opt);
                        const selected = normalizeCmp(selectedAttrs?.[attrKey]) === normalizeCmp(value);
                        const enabled = isOptionEnabled(attrKey, value);
                        return (
                          <Pressable
                            key={value}
                            disabled={!enabled}
                            onPress={() => selectAttr(attrKey, value)}
                            style={({ pressed }) => [
                              styles.variationOption,
                              selected && styles.variationOptionSelected,
                              !enabled && styles.variationOptionDisabled,
                              pressed && enabled && styles.pressed,
                            ]}>
                            <Text
                              style={[
                                styles.variationOptionText,
                                selected && styles.variationOptionTextSelected,
                                !enabled && styles.variationOptionTextDisabled,
                              ]}>
                              {value}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          {shipping ? (
            <View style={styles.shipCard}>
              <View style={styles.shipTop}>
                <View style={styles.shipTitleRow}>
                  <Text style={styles.shipTitle}>{`\u{1F69A} ${t('Shipping')}`}</Text>
                  <View style={[styles.shipBadge, shipping.free ? styles.shipBadgeFree : styles.shipBadgeStd]}>
                    <Text style={[styles.shipBadgeText, shipping.free ? styles.shipBadgeTextFree : styles.shipBadgeTextStd]}>
                      {shipping.free ? t('Ship Free Badge') : t('Ship Standard Badge')}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.shipPrice, shipping.free && styles.shipPriceFree]}>
                  {shipping.free ? t('Ship Free Price') : formatPrice(shipping.amount)}
                </Text>
              </View>

              {shipping.eta ? (
                <Text style={styles.shipLine}>
                  {`\u{1F4C5} ${t('Ship Estimated Delivery')} `}
                  <Text style={styles.shipStrong}>{shipping.eta}</Text>
                </Text>
              ) : null}

              {shipping.free ? (
                <Text style={styles.shipNote}>{`\u{1F381} ${t('Ship Free Note')}`}</Text>
              ) : shipping.slabTitle ? (
                <Text style={styles.shipNote}>
                  {`\u2139\uFE0F ${t('Ship Rate Bracket')} `}
                  <Text style={styles.shipStrong}>{shipping.slabTitle}</Text>
                </Text>
              ) : null}

              {shipping.weight > 0 || shipping.dimensions ? (
                <View style={styles.shipSpecs}>
                  {shipping.weight > 0 ? (
                    <Text style={styles.shipSpec}>
                      {`${t('Ship Weight')} `}
                      <Text style={styles.shipStrong}>{`${shipping.weight.toFixed(3)} kg`}</Text>
                    </Text>
                  ) : null}
                  {shipping.dimensions ? (
                    <Text style={styles.shipSpec}>
                      {`${t('Ship Dimensions')} `}
                      <Text style={styles.shipStrong}>{shipping.dimensions}</Text>
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.buyRow}>
            <Addtocartbutton
              title={t('Add to Cart')}
              onPress={openCartModal}
              width={wp(44)}
              height={hp(4.4)}
              style={styles.addBtn}
              textStyle={styles.addBtnText}
              disabled={cartBusy}
            />
            <Pressable
              disabled={cartBusy}
              onPress={async () => {
                const ok = await placeInCart({ quantity: 1 });
                if (ok) {
                  navigation?.navigate?.('Cart');
                }
              }}
              style={({ pressed }) => [styles.buyBtn, pressed && styles.pressedBtn, cartBusy && styles.disabledBtn]}>
              <Text style={styles.buyText}>{cartBusy ? t('Please wait...') : t('Buy Now')}</Text>
            </Pressable>
          </View>

          <View style={styles.enquiryRow}>
            <Pressable
              onPress={openEnquiryModal}
              style={({ pressed }) => [styles.enquiryBtnBelow, styles.enquiryRowBtn, pressed && styles.pressedBtn]}>
              <Text style={styles.enquiryText}>{t('Send Enquiry')}</Text>
            </Pressable>
            {chatAvailable ? (
              <Pressable
                onPress={openChat}
                style={({ pressed }) => [styles.chatBtn, styles.enquiryRowBtn, pressed && styles.pressedBtn]}>
                <Text style={styles.chatText}>{t('Chat with Supplier')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setActiveTab('description')}
            style={({ pressed }) => [
              styles.tabLink,
              activeTab === 'description' && styles.tabLinkActive,
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.tabText, activeTab === 'description' && styles.tabTextActive]}>{t('Description')}</Text>
          </Pressable>
          <Pressable
            onPress={() => setActiveTab('review')}
            style={({ pressed }) => [
              styles.tabLink,
              activeTab === 'review' && styles.tabLinkActive,
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.tabText, activeTab === 'review' && styles.tabTextActive]}>{t('Customer Reviews')}</Text>
          </Pressable>
        </View>

        {activeTab === 'description' ? (
          <View style={styles.tabPanel}>
            <Text style={styles.descText}>{product.description}</Text>
          </View>
        ) : (
          <View style={styles.tabPanel}>
            {reviews.length > 0 ? (
              reviews.map((r, idx) => {
                const rating = Number(r.rating ?? r.stars ?? 0) || 0;
                const stars = '★'.repeat(Math.min(Math.max(rating, 0), 5)) + '☆'.repeat(5 - Math.min(Math.max(rating, 0), 5));
                const name = String(r.customer_name ?? r.name ?? r.reviewer_name ?? t('Anonymous'));
                const date = String(r.date ?? r.created_at ?? r.review_date ?? '');
                const text = String(r.review ?? r.comment ?? r.message ?? '');
                return (
                  <View key={idx} style={styles.reviewCard}>
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewName}>{name}</Text>
                      <Text style={styles.reviewDate}>{date}</Text>
                    </View>
                    <Text style={styles.reviewStars}>{stars}</Text>
                    <Text style={styles.reviewText}>{text}</Text>
                  </View>
                );
              })
            ) : (
              <Text style={styles.reviewEmpty}>{t('No Review for this product')}</Text>
            )}
          </View>
        )}

        {loadingRelated || relatedProducts.length > 0 ? (
          <>
            <View style={styles.similarHeader}>
              <Text style={styles.similarTitle}>{t('Similar Products')}</Text>
            </View>

            {loadingRelated ? (
              <View style={styles.similarLoading}>
                <ActivityIndicator size="small" color="#443297" />
              </View>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.similarRow}>
                {relatedProducts.map(it => {
                  const img = it?.image_url
                    ? (String(it.image_url).startsWith('http') ? String(it.image_url) : `${APIURL}${String(it.image_url).startsWith('/') ? '' : '/'}${String(it.image_url)}`)
                    : null;
                  const priceNum = parseMoney(it?.price ?? it?.price_range?.min);
                  return (
                    <Pressable
                      key={String(it?.id)}
                      onPress={() => navigation?.navigate?.('Productdesc', { product_id: it?.id })}
                      style={({ pressed }) => [styles.simCard, pressed && styles.pressed]}>
                      <Image source={img ? { uri: img } : BANNERSMALL} style={styles.simImg} />
                      <Text style={styles.simName} numberOfLines={2}>
                        {String(it?.name ?? '')}
                      </Text>
                      <Text style={styles.simPrice}>{priceNum ? formatPrice(priceNum) : ''}</Text>
                      <WishlistHeart productId={it?.id} size={28} style={styles.simHeart} />
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </>
        ) : null}

        <View style={styles.bottomSpace} />
      </ScrollView>

      <Modal visible={cartModalOpen} transparent animationType="fade" onRequestClose={closeCartModal}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={closeCartModal} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={2}>
                {product.name}
              </Text>
              <Pressable onPress={closeCartModal} hitSlop={10} style={({ pressed }) => [styles.modalCloseBtn, pressed && styles.pressed]}>
                <Text style={styles.modalCloseTxt}>×</Text>
              </Pressable>
            </View>

            {selectedSummary ? <Text style={styles.modalSelected}>{t('Selected Options', { items: selectedSummary })}</Text> : null}

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.modalBody}>
              {isVariable && Object.keys(availableAttributes || {}).length ? (
                <>
                  {Object.keys(availableAttributes).map(key => {
                    const attrKey = normalizeKey(key);
                    const optionsRaw = availableAttributes[key];
                    const options = Array.isArray(optionsRaw) ? optionsRaw : [];
                    if (!options.length) {
                      return null;
                    }

                    return (
                      <View key={attrKey} style={styles.variationGroupModal}>
                        <Text style={styles.variationLabelModal}>{attrKey}</Text>
                        <View style={styles.variationOptionsRow}>
                          {options.map(opt => {
                            const value = normalizeVal(opt);
                            const selected = normalizeCmp(selectedAttrs?.[attrKey]) === normalizeCmp(value);
                            const enabled = isOptionEnabled(attrKey, value);
                            return (
                              <Pressable
                                key={value}
                                disabled={!enabled}
                                onPress={() => selectAttr(attrKey, value)}
                                style={({ pressed }) => [
                                  styles.variationOption,
                                  selected && styles.variationOptionSelected,
                                  !enabled && styles.variationOptionDisabled,
                                  pressed && enabled && styles.pressed,
                                ]}>
                                <Text
                                  style={[
                                    styles.variationOptionText,
                                    selected && styles.variationOptionTextSelected,
                                    !enabled && styles.variationOptionTextDisabled,
                                  ]}>
                                  {value}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })}
                </>
              ) : null}

              <View style={styles.modalPriceRow}>
                <View style={styles.modalPriceLeft}>
                  <Text style={styles.modalPriceLabel}>{t('Price')}</Text>
                  <Text style={styles.modalPriceValue}>{modalTotalPrice}</Text>
                  <Text style={styles.modalMetaText}>{t('Unit Price', { price: modalUnitPrice })}</Text>
                  {activeTier && variationPriceTiers.length > 1 ? (
                    <Text style={styles.modalTierText}>{t('Tier Applied', { range: tierLabel(activeTier) })}</Text>
                  ) : null}
                  {nextTier ? (
                    <Text style={styles.modalTierNext}>
                      {t('Tier Next Hint', { min: nextTier.min, price: formatPrice(nextTier.price) })}
                    </Text>
                  ) : null}
                  {modalStock ? <Text style={styles.modalMetaText}>{t('Stock Count', { stock: modalStock })}</Text> : null}
                </View>

                <View style={styles.modalQtyRow}>
                  <Pressable
                    disabled={cartBusy}
                    onPress={() => setCartQty(q => Math.max(1, q - 1))}
                    style={({ pressed }) => [styles.modalQtyBtn, pressed && !cartBusy && styles.pressed]}>
                    <Text style={styles.modalQtyBtnTxt}>-</Text>
                  </Pressable>
                  <View style={styles.modalQtyValBox}>
                    <Text style={styles.modalQtyValTxt}>{String(cartQty)}</Text>
                  </View>
                  <Pressable
                    disabled={cartBusy}
                    onPress={() => setCartQty(q => q + 1)}
                    style={({ pressed }) => [styles.modalQtyBtn, pressed && !cartBusy && styles.pressed]}>
                    <Text style={styles.modalQtyBtnTxt}>+</Text>
                  </Pressable>
                </View>
              </View>
            </ScrollView>

            <Addtocartbutton
              title={cartBusy ? t('Adding...') : t('Add to Cart')}
              onPress={async () => {
                const ok = await placeInCart({ quantity: cartQty });
                if (ok) {
                  closeCartModal();
                }
              }}
              width={'100%'}
              height={hp(5.2)}
              style={styles.modalAddBtn}
              textStyle={styles.modalAddBtnText}
              disabled={cartBusy}
            />
          </View>
        </View>
      </Modal>

      <Modal visible={enquiryModalOpen} transparent animationType="fade" onRequestClose={closeEnquiryModal}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={closeEnquiryModal} />
          <View style={styles.enquiryCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.enquiryTitle}>{t('Send Enquiry')}</Text>
              <Pressable onPress={closeEnquiryModal} hitSlop={10} style={({ pressed }) => [styles.modalCloseBtn, pressed && styles.pressed]}>
                <Text style={styles.modalCloseTxt}>×</Text>
              </Pressable>
            </View>

            <Text style={styles.enquiryProduct} numberOfLines={3}>
              {t('Product Enquiry For', { name: product.name })}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.enquiryBody}>
              <Text style={styles.inputLabel}>{t('Full Name')}</Text>
              <TextInput
                value={enquiryName}
                onChangeText={setEnquiryName}
                placeholder={t('Full Name')}
                placeholderTextColor="#9B9BAB"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>{t('Email')}</Text>
              <TextInput
                value={enquiryEmail}
                onChangeText={setEnquiryEmail}
                placeholder={t('Email')}
                placeholderTextColor="#9B9BAB"
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />

              <Text style={styles.inputLabel}>{t('Mobile')}</Text>
              <TextInput
                value={enquiryMobile}
                onChangeText={v => setEnquiryMobile(sanitizeMobile(v))}
                placeholder={t('Mobile')}
                placeholderTextColor="#9B9BAB"
                keyboardType="phone-pad"
                maxLength={MOBILE_MAX_LENGTH}
                style={styles.input}
              />

              <Text style={styles.inputLabel}>{t('Message')}</Text>
              <TextInput
                value={enquiryMessage}
                onChangeText={setEnquiryMessage}
                placeholder={t('Message')}
                placeholderTextColor="#9B9BAB"
                multiline
                textAlignVertical="top"
                style={styles.inputMessage}
              />
            </ScrollView>

            <Pressable
              disabled={submittingEnquiry}
              onPress={submitProductEnquiry}
              style={({ pressed }) => [styles.enquirySendBtn, pressed && styles.pressedBtn]}>
              <Text style={styles.enquirySendText}>{submittingEnquiry ? t('Sending...') : t('Send')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
};

export default Productdesc;

const styles = StyleSheet.create({
  content: {
    paddingBottom: hp(3),
  },
  pressed: {
    opacity: 0.75,
  },
  pressedBtn: {
    opacity: 0.9,
  },
  disabledBtn: {
    opacity: 0.6,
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
    // Keep the search results dropdown above the content that follows this row
    zIndex: 20,
  },
  search: {
    borderWidth: 0,
  },
  topBar: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#443297',
  },
  backBtn: {
    width: wp(10),
    height: wp(10),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp(2),
  },
  backIcon: {
    width: fp(2.4),
    height: fp(2.4),
    resizeMode: 'contain',
  },
  searchWrap: {
    flex: 1,
  },
  search: {
    height: hp(5.1),
  },
  topIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: wp(2.5),
  },
  iconBtn: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(5),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: wp(2.2),
  },
  iconTxt: {
    fontSize: fp(2),
  },

  imageWrap: {
    marginTop: hp(1.6),
    paddingHorizontal: wp(4),
  },
  // Wishlist hearts: inside the top-right corner of the image they sit on
  heroHeart: {
    top: hp(1.2),
    right: wp(6),
  },
  simHeart: {
    top: wp(3.5),
    right: wp(3.5),
  },
  hero: {
    width: '100%',
    height: hp(26),
    borderRadius: wp(3),
    resizeMode: 'contain',
    backgroundColor: '#F3F4F8',
  },
  heroLoading: {
    width: '100%',
    height: hp(26),
    borderRadius: wp(3),
    backgroundColor: '#F3F4F8',
    alignItems: 'center',
    justifyContent: 'center',
  },

  tiersRow: {
    marginTop: hp(1.1),
    flexDirection: 'row',
    flexWrap: 'wrap', // 3+ tiers wrap onto a second line
    gap: wp(2.5),
  },
  modalTierText: {
    marginTop: hp(0.4),
    fontSize: fp(1.15),
    fontWeight: '700',
    color: '#443297',
  },
  modalTierNext: {
    marginTop: hp(0.3),
    fontSize: fp(1.1),
    fontWeight: '600',
    color: '#1E9E57',
  },
  tierCard: {
    flexGrow: 1,
    flexBasis: '28%',
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(2.2),
    paddingVertical: hp(0.9),
    paddingHorizontal: wp(2.6),
    backgroundColor: '#F3F4F8',
  },
  tierRange: {
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  tierPrice: {
    marginTop: hp(0.4),
    fontSize: fp(2.1),
    fontWeight: '900',
    color: '#111118',
  },

  variationWrapMain: {
    marginTop: hp(1.6),
  },
  variationGroupMain: {
    marginTop: hp(0.9),
  },
  variationLabelMain: {
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.6),
    textTransform: 'lowercase',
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
    maxHeight: hp(82),
  },
  enquiryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: wp(4),
    padding: wp(4),
    maxHeight: hp(84),
  },
  enquiryTitle: {
    flex: 1,
    fontSize: fp(1.85),
    fontWeight: '900',
    color: '#111118',
    paddingRight: wp(3),
  },
  enquiryProduct: {
    marginTop: hp(1.1),
    fontSize: fp(1.2),
    fontWeight: '800',
    color: '#111118',
  },
  enquiryBody: {
    paddingTop: hp(1.2),
    paddingBottom: hp(1.2),
  },
  inputLabel: {
    marginTop: hp(0.8),
    marginBottom: hp(0.4),
    fontSize: fp(1.05),
    fontWeight: '800',
    color: '#6C6C7A',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(3.2),
    paddingVertical: hp(1.1),
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#111118',
    backgroundColor: '#FFFFFF',
  },
  inputMessage: {
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(2.5),
    paddingHorizontal: wp(3.2),
    paddingTop: hp(1.1),
    paddingBottom: hp(1.1),
    minHeight: hp(12),
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#111118',
    backgroundColor: '#FFFFFF',
  },
  enquirySendBtn: {
    marginTop: hp(1),
    height: hp(5.2),
    borderRadius: wp(3),
    backgroundColor: '#FF7A3D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  enquirySendText: {
    fontSize: fp(1.45),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  modalTitle: {
    flex: 1,
    fontSize: fp(1.75),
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
    fontSize: fp(1.2),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  modalBody: {
    paddingTop: hp(1.4),
    paddingBottom: hp(1.2),
  },
  variationGroupModal: {
    marginBottom: hp(1.2),
  },
  variationLabelModal: {
    fontSize: fp(1.1),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.6),
  },
  modalPriceRow: {
    marginTop: hp(0.4),
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  modalPriceLeft: {
    flex: 1,
    paddingRight: wp(3),
  },
  modalPriceLabel: {
    fontSize: fp(1.05),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  modalPriceValue: {
    marginTop: hp(0.4),
    fontSize: fp(2.4),
    fontWeight: '900',
    color: '#111118',
  },
  modalMetaText: {
    marginTop: hp(0.25),
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#6C6C7A',
  },
  modalQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp(2),
  },
  modalQtyBtn: {
    width: wp(10),
    height: wp(10),
    borderRadius: wp(2.4),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  modalQtyBtnTxt: {
    fontSize: fp(2.1),
    fontWeight: '900',
    color: '#111118',
    marginTop: -hp(0.2),
  },
  modalQtyValBox: {
    width: wp(16),
    height: wp(10),
    borderRadius: wp(2.4),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  modalQtyValTxt: {
    fontSize: fp(1.6),
    fontWeight: '900',
    color: '#111118',
  },
  modalAddBtn: {
    marginTop: hp(1.2),
    borderRadius: wp(3),
  },
  modalAddBtnText: {
    fontSize: fp(1.45),
    fontWeight: '900',
  },
  variationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(1.2),
  },
  variationTitle: {
    fontSize: fp(1.45),
    fontWeight: '900',
    color: '#111118',
  },
  variationSelectNow: {
    fontSize: fp(1.1),
    fontWeight: '800',
    color: '#6C6C7A',
  },
  variationGroup: {
    marginTop: hp(0.8),
  },
  variationLabel: {
    fontSize: fp(1.2),
    fontWeight: '900',
    color: '#111118',
    marginBottom: hp(0.6),
    textTransform: 'lowercase',
  },
  variationOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: wp(2.2),
  },
  variationOption: {
    borderWidth: 1,
    borderColor: '#DDE2EF',
    backgroundColor: '#FFFFFF',
    paddingVertical: hp(0.75),
    paddingHorizontal: wp(3.2),
    borderRadius: wp(1.8),
    minWidth: wp(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  variationOptionSelected: {
    borderColor: '#111118',
  },
  variationOptionDisabled: {
    opacity: 0.35,
  },
  variationOptionText: {
    fontSize: fp(1.15),
    fontWeight: '800',
    color: '#111118',
  },
  variationOptionTextSelected: {
    color: '#111118',
  },
  variationOptionTextDisabled: {
    color: '#6C6C7A',
  },
  thumbRow: {
    marginTop: hp(1.4),
    paddingHorizontal: wp(4),
    flexDirection: 'row',
    gap: wp(3),
  },
  videoThumbOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: wp(3.5),
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircle: {
    width: wp(8),
    height: wp(8),
    borderRadius: wp(4),
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    color: '#443297',
    fontSize: fp(1.5),
    marginLeft: 2, // optically centre the triangle
  },
  zoomHint: {
    position: 'absolute',
    bottom: hp(1),
    alignSelf: 'center',
    paddingHorizontal: wp(2.5),
    paddingVertical: hp(0.3),
    borderRadius: wp(3),
    backgroundColor: 'rgba(17,17,24,0.55)',
  },
  zoomHintText: {
    color: '#FFFFFF',
    fontSize: fp(1.05),
    fontWeight: '600',
  },
  thumbCard: {
    width: wp(18),
    height: wp(18),
    borderWidth: 1,
    borderColor: '#DDE2EF',
    borderRadius: wp(3.5),
    backgroundColor: '#FFFFFF',
    padding: wp(1.6),
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbCardActive: {
    borderColor: '#443297',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },

  ratingRow: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.2),
    flexDirection: 'row',
    alignItems: 'center',
  },
  stars: {
    color: '#F5C34B',
    fontSize: fp(1.6),
    fontWeight: '900',
  },
  ratingText: {
    marginLeft: wp(2),
    fontSize: fp(1.35),
    fontWeight: '700',
    color: '#6C6C7A',
  },

  categoryText: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.2),
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#111118',
    letterSpacing: 0.6,
  },

  title: {
    paddingHorizontal: wp(4),
    marginTop: hp(0.6),
    fontSize: fp(1.75),
    fontWeight: '900',
    color: '#111118',
    lineHeight: fp(2.2),
  },

  section: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.2),
  },
  sectionTitle: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
  },
  muted: {
    marginTop: hp(0.3),
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#9B9BAB',
  },

  specGrid: {
    marginTop: hp(1),
    paddingHorizontal: wp(4),
    gap: hp(0.8),
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  specKey: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  specVal: {
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#111118',
  },

  metaList: {
    marginTop: hp(1.2),
    paddingHorizontal: wp(4),
    gap: hp(0.6),
  },
  metaText: {
    fontSize: fp(1.15),
    fontWeight: '600',
    color: '#111118',
  },

  shareRow: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.2),
    flexDirection: 'row',
    alignItems: 'center',
  },
  shareText: {
    fontSize: fp(1.2),
    fontWeight: '800',
    color: '#3F2E93',
  },
  shareIcon: {
    marginLeft: wp(2.2),
    fontSize: fp(1.6),
    color: '#3F2E93',
  },

  priceCard: {
    marginTop: hp(1.2),
    marginHorizontal: wp(4),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(3),
    padding: wp(3.5),
  },
  priceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    fontSize: fp(2.9),
    fontWeight: '900',
    color: '#111118',
  },
  priceSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp(0.5),
  },
  oldPrice: {
    fontSize: fp(1.25),
    fontWeight: '600',
    color: '#9B9BAB',
    textDecorationLine: 'line-through',
  },
  off: {
    marginLeft: wp(3),
    fontSize: fp(1.25),
    fontWeight: '800',
    color: '#FF7A3D',
  },

  shipCard: {
    marginTop: hp(1.6),
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: wp(3),
    backgroundColor: '#F8FAFC',
    paddingHorizontal: wp(3.5),
    paddingVertical: hp(1.4),
  },
  shipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp(0.9),
  },
  shipTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    flex: 1,
    paddingRight: wp(2),
  },
  shipTitle: {
    fontSize: fp(1.6),
    fontWeight: '800',
    color: '#0F172A',
    marginRight: wp(2),
  },
  shipBadge: {
    borderWidth: 1,
    borderRadius: wp(4),
    paddingHorizontal: wp(2.2),
    paddingVertical: hp(0.25),
  },
  shipBadgeStd: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  shipBadgeFree: {
    backgroundColor: '#DCFCE7',
    borderColor: '#BBF7D0',
  },
  shipBadgeText: {
    fontSize: fp(1.1),
    fontWeight: '700',
  },
  shipBadgeTextStd: {
    color: '#1D4ED8',
  },
  shipBadgeTextFree: {
    color: '#15803D',
  },
  shipPrice: {
    fontSize: fp(1.7),
    fontWeight: '800',
    color: '#0F172A',
  },
  shipPriceFree: {
    color: '#16A34A',
  },
  shipLine: {
    fontSize: fp(1.3),
    color: '#475569',
    marginBottom: hp(0.6),
  },
  shipNote: {
    fontSize: fp(1.2),
    color: '#64748B',
    marginBottom: hp(0.4),
  },
  shipStrong: {
    fontWeight: '700',
    color: '#0F172A',
  },
  shipSpecs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: hp(0.6),
    paddingTop: hp(0.8),
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderTopColor: '#E2E8F0',
  },
  shipSpec: {
    fontSize: fp(1.15),
    color: '#64748B',
    marginRight: wp(4),
  },
  buyRow: {
    marginTop: hp(1.1),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  enquiryBtn: {
    width: wp(40),
    height: hp(4.4),
    borderWidth: 1,
    borderColor: '#FF7A3D',
    borderRadius: wp(2.5),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  enquiryText: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#FF7A3D',
  },
  enquiryBtnBelow: {
    marginTop: hp(1.1),
    height: hp(4.6),
    borderWidth: 1,
    borderColor: '#FF7A3D',
    borderRadius: wp(2.5),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  enquiryRow: {
    flexDirection: 'row',
    gap: wp(2.5),
  },
  enquiryRowBtn: {
    flex: 1,
  },
  chatBtn: {
    marginTop: hp(1.1),
    height: hp(4.6),
    borderRadius: wp(2.5),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
  },
  chatText: {
    fontSize: fp(1.3),
    fontWeight: '900',
    color: '#FFFFFF',
  },
  addBtn: {
    borderRadius: wp(2.5),
  },
  addBtnText: {
    fontSize: fp(1.4),
  },
  buyBtn: {
    width: wp(40),
    height: hp(4.4),
    backgroundColor: '#3F2E93',
    borderRadius: wp(2.5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyText: {
    color: '#FFFFFF',
    fontSize: fp(1.4),
    fontWeight: '800',
  },

  descTitle: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.4),
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
  },
  descText: {
    paddingHorizontal: wp(4),
    marginTop: hp(0.9),
    fontSize: fp(1.2),
    fontWeight: '600',
    color: '#111118',
    lineHeight: fp(1.6),
  },

  tabRow: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.4),
    flexDirection: 'row',
    gap: wp(6),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  tabLink: {
    paddingVertical: hp(1.1),
  },
  tabLinkActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#111118',
  },
  tabText: {
    fontSize: fp(1.15),
    fontWeight: '800',
    color: '#6C6C7A',
  },
  tabTextActive: {
    color: '#111118',
  },
  tabPanel: {
    marginTop: hp(0.6),
  },
  reviewEmpty: {
    paddingHorizontal: wp(4),
    marginTop: hp(0.9),
    fontSize: fp(1.2),
    fontWeight: '700',
    color: '#6C6C7A',
  },
  reviewCard: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(1.2),
    borderBottomWidth: 1,
    borderBottomColor: '#E6E8F0',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: hp(0.4),
  },
  reviewName: {
    fontSize: fp(1.3),
    fontWeight: '800',
    color: '#111118',
  },
  reviewDate: {
    fontSize: fp(1.05),
    fontWeight: '600',
    color: '#9B9BAB',
  },
  reviewStars: {
    fontSize: fp(1.4),
    color: '#F5C34B',
    fontWeight: '900',
    marginBottom: hp(0.4),
  },
  reviewText: {
    fontSize: fp(1.15),
    fontWeight: '500',
    color: '#6C6C7A',
    lineHeight: fp(1.6),
  },

  similarHeader: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.8),
  },
  similarTitle: {
    fontSize: fp(1.55),
    fontWeight: '900',
    color: '#111118',
  },
  similarLoading: {
    paddingHorizontal: wp(4),
    marginTop: hp(1.2),
    height: hp(9),
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  similarRow: {
    paddingHorizontal: wp(4),
    paddingRight: wp(2),
    marginTop: hp(1.2),
    gap: wp(3),
  },
  simCard: {
    width: wp(44),
    borderWidth: 1,
    borderColor: '#E6E8F0',
    borderRadius: wp(3),
    padding: wp(2.5),
    backgroundColor: '#FFFFFF',
  },
  simImg: {
    width: '100%',
    height: hp(9),
    resizeMode: 'cover',
    borderRadius: wp(2.5),
    backgroundColor: '#F3F4F8',
  },
  simName: {
    marginTop: hp(0.7),
    fontSize: fp(1.05),
    fontWeight: '800',
    color: '#111118',
  },
  simPrice: {
    marginTop: hp(0.7),
    fontSize: fp(1.15),
    fontWeight: '900',
    color: '#111118',
  },
  simOld: {
    marginTop: hp(0.2),
    fontSize: fp(0.95),
    fontWeight: '600',
    color: '#9B9BAB',
    textDecorationLine: 'line-through',
  },

  bottomSpace: {
    height: hp(2),
  },
});
