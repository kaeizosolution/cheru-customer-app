import React, {createContext, useCallback, useContext, useMemo, useRef, useState} from 'react';
import {APIURL} from '../helpers/Constants';
import {getAccessToken} from '../helpers/Auth';

// Holds the number of items in the cart so the header cart icon and the footer
// Cart tab can show it on every screen.
const CartContext = createContext({
  cartCount: 0,
  setCartCount: () => {},
  refreshCartCount: async () => {},
});

// Sums item quantities from a /api/v1/cart response (same shapes the screens accept).
export const countCartItems = json => {
  const payload =
    json?.data?.cart ?? json?.data?.data?.cart ?? json?.data?.data ?? json?.data ?? json ?? null;
  const items =
    payload?.items ?? payload?.cart_items ?? payload?.cartItems ?? payload?.products ?? [];
  return (Array.isArray(items) ? items : []).reduce(
    (sum, ci) => sum + (Number(ci?.quantity ?? ci?.qty ?? ci?.count ?? 0) || 0),
    0,
  );
};

export const CartProvider = ({children}) => {
  const [cartCount, setCount] = useState(0);
  // Ignore responses from older requests if a newer one has started
  const requestIdRef = useRef(0);

  const setCartCount = useCallback(n => {
    setCount(Math.max(0, Number(n) || 0));
  }, []);

  const refreshCartCount = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      const token = await getAccessToken();
      if (!token) {
        setCount(0);
        return;
      }
      const authValue = String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`;
      const res = await fetch(`${APIURL}/api/v1/cart`, {
        method: 'GET',
        headers: {Accept: 'application/json', Authorization: authValue, token: String(token)},
      });
      const json = await res.json().catch(() => null);
      if (requestId !== requestIdRef.current) {
        return;
      }
      const ok = res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);
      if (ok) {
        setCount(countCartItems(json));
      } else if (res.status === 401) {
        setCount(0);
      }
    } catch (e) {
      // Network error: keep the last known count
    }
  }, []);

  const value = useMemo(
    () => ({cartCount, setCartCount, refreshCartCount}),
    [cartCount, setCartCount, refreshCartCount],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => useContext(CartContext);
