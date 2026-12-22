const digitMap: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

/** Normalize accepted Iranian mobile formats to 09xxxxxxxxx. */
export function normalizeIranianPhone(input: string): string | null {
  // Strip bidi/format marks commonly embedded when digits are copied from RTL text.
  const visible = input.replace(/[\u061C\u200C\u200D\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
  const ascii = visible.replace(/[۰-۹٠-٩]/g, (digit) => digitMap[digit] ?? digit);
  const compact = ascii.replace(/[\s().-]/g, '');
  const match = compact.match(/^(?:(?:\+|00)?98|0)?(9\d{9})$/);
  return match ? `0${match[1]}` : null;
}
