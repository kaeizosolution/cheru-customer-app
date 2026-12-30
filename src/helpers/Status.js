/**
 * Translates an order / return / payment status coming from the API
 * ("pending", "in_process", "Delivered", ...). Unknown statuses are shown as-is.
 */
export const translateStatus = (t, status) => {
  const raw = String(status ?? '').trim();
  if (!raw) {
    return '';
  }
  const key = `Status ${raw.toLowerCase().replace(/[\s_-]+/g, ' ')}`;
  return t(key, {defaultValue: raw});
};
