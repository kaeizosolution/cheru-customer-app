// Shared rules for mobile number inputs across the app.
export const MOBILE_MAX_LENGTH = 15;

// Keeps digits only and caps the number at MOBILE_MAX_LENGTH digits.
// Use as: onChangeText={v => setMobile(sanitizeMobile(v))}
export const sanitizeMobile = value =>
  String(value ?? '').replace(/\D/g, '').slice(0, MOBILE_MAX_LENGTH);
