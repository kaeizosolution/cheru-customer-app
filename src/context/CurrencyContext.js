import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {APIURL} from '../helpers/Constants';
import {getAccessToken} from '../helpers/Auth';

/**
 * Multi-currency, same model as the web shop (ec_currency):
 * - Product prices are stored in the base currency (rate 1, USD).
 *   Shown price = base amount * selected currency rate.
 * - Most API endpoints return base amounts. A few (homepage sections, place-order)
 *   convert on the server with the session currency, which every API response names
 *   in its top-level `currency` field: use fromServer(amount, json) for those.
 * - The server session is told the selected currency (api/v1/currency/set-currency),
 *   so orders are recorded in it, and it is saved for the logged-in customer.
 */

const STORAGE_KEY = 'app_currency';

export const BASE_CURRENCY = {currency_id: 1, name: 'United States dollar', iso_code: 'USD', symbol: '$', rate: 1};

// Active rows of ec_currency, used when api/v1/currencies is not available.
// Rates here are only a starting point: the live rate comes back whenever a currency is selected or synced.
export const FALLBACK_CURRENCIES = [
  BASE_CURRENCY,
  {currency_id: 12, name: 'Brazilian Real', iso_code: 'BRL', symbol: 'R$', rate: 5.17},
  {currency_id: 7, name: 'Chinese yuan', iso_code: 'CNY', symbol: '¥', rate: 7.32},
  {currency_id: 6, name: 'Euro', iso_code: 'EUR', symbol: '€', rate: 0.97},
  {currency_id: 3, name: 'Indian rupee', iso_code: 'INR', symbol: '₹', rate: 85.78},
];

const isOk = (res, json) =>
  res.ok && json && (Number(json.status) === 1 || json.status === true || json.success === true);

const bearer = token => (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`);

// Symbols may be stored as HTML entities (e.g. &#8377;)
const decodeEntities = s =>
  String(s ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&')
    .replace(/&euro;/g, '€')
    .replace(/&pound;/g, '£')
    .replace(/&yen;/g, '¥');

export const normalizeCurrency = c => {
  if (!c || typeof c !== 'object') {
    return null;
  }
  const id = Number(c.currency_id ?? c.id) || 0;
  const rate = Number(c.rate);
  if (!id) {
    return null;
  }
  return {
    currency_id: id,
    name: String(c.name ?? c.iso_code ?? ''),
    iso_code: String(c.iso_code ?? c.name ?? '').toUpperCase(),
    symbol: decodeEntities(c.symbol) || String(c.iso_code ?? ''),
    rate: Number.isFinite(rate) && rate > 0 ? rate : 1,
  };
};

const toNumber = v => {
  if (v == null || v === '') {
    return NaN;
  }
  if (typeof v === 'number') {
    return v;
  }
  return Number(String(v).replace(/[^0-9.\-]/g, ''));
};

const groupThousands = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const CurrencyContext = createContext({
  currency: BASE_CURRENCY,
  currencies: FALLBACK_CURRENCIES,
  convert: v => toNumber(v),
  formatPrice: v => `$${v}`,
  fromServer: v => toNumber(v),
  loadCurrencies: async () => FALLBACK_CURRENCIES,
  changeCurrency: async () => ({ok: false}),
  syncServerCurrency: async () => false,
});

export const CurrencyProvider = ({children}) => {
  const [currency, setCurrency] = useState(BASE_CURRENCY);
  const [currencies, setCurrencies] = useState(FALLBACK_CURRENCIES);
  const currencyRef = useRef(BASE_CURRENCY);

  const applyLocal = useCallback(async next => {
    currencyRef.current = next;
    setCurrency(next);
    setCurrencies(list => list.map(c => (c.currency_id === next.currency_id ? {...c, ...next} : c)));
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {}
  }, []);

  // Tells the server (session, and the customer's saved preference when logged in) which currency to use.
  // Returns the server's row for it (with the live rate), or null.
  const postCurrency = useCallback(async currencyId => {
    try {
      const token = await getAccessToken();
      const body = new FormData();
      body.append('currency_id', String(currencyId));
      const res = await fetch(`${APIURL}/api/v1/currency/set-currency`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? {Authorization: bearer(token), token: String(token)} : null),
        },
        body,
      });
      const json = await res.json().catch(() => null);
      if (!isOk(res, json)) {
        return {ok: false, message: (Array.isArray(json?.errors) && json.errors[0]) || json?.message};
      }
      return {ok: true, row: normalizeCurrency(json?.data?.currency)};
    } catch (e) {
      return {ok: false};
    }
  }, []);

  const syncServerCurrency = useCallback(async () => {
    const cur = currencyRef.current;
    const result = await postCurrency(cur.currency_id);
    if (result.ok && result.row && result.row.currency_id === currencyRef.current.currency_id) {
      if (result.row.rate !== currencyRef.current.rate || result.row.symbol !== currencyRef.current.symbol) {
        await applyLocal({...currencyRef.current, ...result.row});
      }
    }
    return result.ok;
  }, [applyLocal, postCurrency]);

  // Restore the saved currency, then make the server session match it
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const saved = normalizeCurrency(JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) || 'null'));
        if (alive && saved) {
          currencyRef.current = saved;
          setCurrency(saved);
        }
      } catch (e) {}
      if (alive) {
        syncServerCurrency();
      }
    })();
    return () => {
      alive = false;
    };
  }, [syncServerCurrency]);

  const loadCurrencies = useCallback(async () => {
    try {
      const res = await fetch(`${APIURL}/api/v1/currencies`, {method: 'GET', headers: {Accept: 'application/json'}});
      const json = await res.json().catch(() => null);
      const rows = isOk(res, json) && Array.isArray(json?.data?.currencies) ? json.data.currencies : [];
      const list = rows.map(normalizeCurrency).filter(Boolean);
      if (list.length) {
        setCurrencies(list);
        // keep the selected currency's rate current
        const match = list.find(c => c.currency_id === currencyRef.current.currency_id);
        if (match && (match.rate !== currencyRef.current.rate || match.symbol !== currencyRef.current.symbol)) {
          await applyLocal(match);
        }
        return list;
      }
    } catch (e) {}
    return FALLBACK_CURRENCIES;
  }, [applyLocal]);

  const changeCurrency = useCallback(
    async target => {
      const picked = normalizeCurrency(target);
      if (!picked) {
        return {ok: false};
      }
      const result = await postCurrency(picked.currency_id);
      if (!result.ok) {
        return {ok: false, message: result.message};
      }
      await applyLocal({...picked, ...(result.row || {})});
      return {ok: true};
    },
    [applyLocal, postCurrency],
  );

  const value = useMemo(() => {
    const rate = currency.rate || 1;

    // Base-currency amount -> selected currency number
    const convert = v => {
      const n = toNumber(v);
      return Number.isFinite(n) ? n * rate : NaN;
    };

    // Amount the server already converted (with the currency named in json.currency) -> base amount
    const fromServer = (v, json) => {
      const n = toNumber(v);
      if (!Number.isFinite(n)) {
        return NaN;
      }
      const serverRate = Number(json?.currency?.rate);
      return Number.isFinite(serverRate) && serverRate > 0 ? n / serverRate : n;
    };

    // Base-currency amount -> "₹1,234.00". Empty string when there is no amount.
    // options.converted: the amount is already in the selected currency.
    const formatPrice = (v, options = {}) => {
      const n = options.converted ? toNumber(v) : convert(v);
      if (!Number.isFinite(n)) {
        return options.fallback ?? '';
      }
      const sign = n < 0 ? '-' : '';
      const [intPart, dec] = Math.abs(n).toFixed(2).split('.');
      return `${sign}${currency.symbol}${groupThousands(intPart)}.${dec}`;
    };

    return {
      currency,
      currencies,
      convert,
      fromServer,
      formatPrice,
      loadCurrencies,
      changeCurrency,
      syncServerCurrency,
    };
  }, [currency, currencies, loadCurrencies, changeCurrency, syncServerCurrency]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
};

export const useCurrency = () => useContext(CurrencyContext);
