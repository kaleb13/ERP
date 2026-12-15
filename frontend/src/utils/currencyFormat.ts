export interface ParsedMoneyParts {
  sign: string;
  currency: string;
  amount: string;
}

const CURRENCY_CODE_PATTERN = '(?:ETB|USD|EUR|GBP|AED|CNY|KES|SAR|CAD|CHF|JPY|ZAR|Birr)';
const CURRENCY_SYMBOL_PATTERN = '[\\$€£]';

const LEADING_CODE_RE = new RegExp(
  `^([+-])?\\s*(${CURRENCY_CODE_PATTERN})\\s+([+-])?(\\d[\\d,]*(?:\\.\\d+)?[KMBkmb]?)$`
);
const LEADING_SYMBOL_RE = new RegExp(
  `^([+-])?\\s*(${CURRENCY_SYMBOL_PATTERN})\\s*(\\d[\\d,]*(?:\\.\\d+)?[KMBkmb]?)$`
);
const TRAILING_CODE_RE = new RegExp(
  `^([+-])?\\s*(\\d[\\d,]*(?:\\.\\d+)?[KMBkmb]?)\\s+(${CURRENCY_CODE_PATTERN})$`
);

/**
 * Splits a formatted currency string (e.g. "ETB 12,500.00", "-USD 450.00", "ETB 7.75M",
 * or legacy trailing "12,500.00 ETB") into { sign, currency, amount } so UI components
 * can always place a smaller tertiary-colored currency prefix in front of the figure.
 */
export function splitCurrencyValue(
  raw: string | number | null | undefined
): ParsedMoneyParts | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  let m = trimmed.match(LEADING_CODE_RE);
  if (m) {
    return {
      sign: m[1] || m[3] || '',
      currency: m[2],
      amount: m[4]
    };
  }

  m = trimmed.match(LEADING_SYMBOL_RE);
  if (m) {
    return {
      sign: m[1] || '',
      currency: m[2],
      amount: m[3]
    };
  }

  m = trimmed.match(TRAILING_CODE_RE);
  if (m) {
    return {
      sign: m[1] || '',
      currency: m[3],
      amount: m[2]
    };
  }

  return null;
}

/**
 * Formats a numeric amount and currency code into { sign, currency, amount }.
 */
export function formatMoneyParts(
  amount: number | null | undefined,
  currency = 'ETB',
  fractionDigits = 2
): ParsedMoneyParts {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  return {
    sign,
    currency: currency || 'ETB',
    amount: abs.toLocaleString('en-US', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits
    })
  };
}
