import React, {createContext, useCallback, useContext, useMemo, useRef, useState} from 'react';
import {APIURL} from '../helpers/Constants';
import {getAccessToken} from '../helpers/Auth';

// Keeps the set of wishlisted product ids so every heart icon in the app agrees.
// Backend: GET /api/v1/wishlist, POST /api/v1/wishlist/add {product_id},
// POST /api/v1/wishlist/remove {product_id | wishlist_id}. All need the Bearer token.
const WishlistContext = createContext({
  isWishlisted: () => false,
  isPending: () => false,
  refreshWishlist: async () => {},
  toggleWishlist: async () => ({ok: false}),
});

const isOk = (res, json) =>
  res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

const authHeaders = token => {
  const t = String(token);
  return {
    Accept: 'application/json',
    Authorization: t.toLowerCase().startsWith('bearer ') ? t : `Bearer ${t}`,
    token: t,
  };
};

export const WishlistProvider = ({children}) => {
  const [ids, setIds] = useState(() => new Set());
  const [pending, setPending] = useState(() => new Set());
  // Bumped on every refresh and toggle so an older list response can't undo a newer change
  const versionRef = useRef(0);

  const refreshWishlist = useCallback(async () => {
    const version = ++versionRef.current;
    try {
      const token = await getAccessToken();
      if (!token) {
        setIds(new Set());
        return;
      }
      const res = await fetch(`${APIURL}/api/v1/wishlist`, {method: 'GET', headers: authHeaders(token)});
      const json = await res.json().catch(() => null);
      if (version !== versionRef.current) {
        return;
      }
      if (isOk(res, json)) {
        const data = json?.data?.data ?? json?.data;
        const list = data?.wishlist ?? data?.items ?? data ?? [];
        const next = new Set();
        (Array.isArray(list) ? list : []).forEach(w => {
          const pid = w?.product_id ?? w?.productId ?? w?.product?.id;
          if (pid != null) {
            next.add(String(pid));
          }
        });
        setIds(next);
      } else if (res.status === 401) {
        setIds(new Set());
      }
    } catch (e) {
      // Network error: keep what we have
    }
  }, []);

  const setPendingFor = (key, on) =>
    setPending(prev => {
      const next = new Set(prev);
      if (on) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });

  const setWishlisted = (key, on) =>
    setIds(prev => {
      const next = new Set(prev);
      if (on) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });

  // Returns {ok, added} on success, {ok: false, reason: 'auth' | 'error', message} on failure.
  const toggleWishlist = useCallback(
    async productId => {
      if (productId == null || productId === '') {
        return {ok: false, reason: 'error'};
      }
      const key = String(productId);
      if (pending.has(key)) {
        return {ok: false, reason: 'busy'};
      }

      const token = await getAccessToken();
      if (!token) {
        return {ok: false, reason: 'auth'};
      }

      const adding = !ids.has(key);
      versionRef.current += 1;
      setPendingFor(key, true);
      setWishlisted(key, adding); // optimistic

      try {
        const body = new FormData();
        body.append('product_id', key);
        const res = await fetch(`${APIURL}/api/v1/wishlist/${adding ? 'add' : 'remove'}`, {
          method: 'POST',
          headers: authHeaders(token),
          body,
        });
        const json = await res.json().catch(() => null);
        if (!isOk(res, json)) {
          setWishlisted(key, !adding);
          const errors = json?.errors ?? json?.data?.errors;
          const message =
            (Array.isArray(errors) && errors.length ? String(errors[0]) : '') ||
            (json && (json.message || json.error)) ||
            '';
          return {ok: false, reason: res.status === 401 ? 'auth' : 'error', message};
        }
        return {ok: true, added: adding};
      } catch (e) {
        setWishlisted(key, !adding);
        return {ok: false, reason: 'error'};
      } finally {
        setPendingFor(key, false);
      }
    },
    [ids, pending],
  );

  const value = useMemo(
    () => ({
      isWishlisted: productId => productId != null && ids.has(String(productId)),
      isPending: productId => productId != null && pending.has(String(productId)),
      refreshWishlist,
      toggleWishlist,
    }),
    [ids, pending, refreshWishlist, toggleWishlist],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = () => useContext(WishlistContext);
