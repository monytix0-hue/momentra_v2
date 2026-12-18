/**
 * WP-P2.7 — Decimal-safe money/quantity primitives for shared command validation.
 * No IEEE float for persisted monetary calculations.
 */
import { AppError, ErrorCode } from '../../platform/errors/errors';

/** ISO 4217 minor-unit exponents for currencies used by Business V1 contracts. */
export const CURRENCY_MINOR_UNITS: Readonly<Record<string, number>> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
  AED: 2,
  SGD: 2,
  AUD: 2,
  CAD: 2,
  CHF: 2,
  /** ISO 4217 three-decimal currencies used by precision contract tests. */
  BHD: 3,
  KWD: 3,
  OMR: 3,
};

const DECIMAL_RE = /^-?\d+(\.\d+)?$/;

export function assertIsoCurrencyCode(code: string): string {
  const c = code.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(c)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Invalid ISO currency code.', 400, {
      reasonCode: 'INVALID_CURRENCY',
    });
  }
  return c;
}

export function minorUnitsForCurrency(currencyCode: string): number {
  const code = assertIsoCurrencyCode(currencyCode);
  const units = CURRENCY_MINOR_UNITS[code];
  if (units === undefined) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `Unsupported currency precision for ${code}.`, 400, {
      reasonCode: 'UNSUPPORTED_CURRENCY_PRECISION',
      currencyCode: code,
    });
  }
  return units;
}

/**
 * Parse a monetary amount as a canonical decimal string.
 * Rejects binary floats that are not safe integers; accepts decimal strings.
 */
export function parseMoneyDecimal(
  value: string | number,
  currencyCode: string,
  opts?: { allowZero?: boolean; field?: string }
): string {
  const field = opts?.field ?? 'amount';
  const maxScale = minorUnitsForCurrency(currencyCode);
  let raw: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Number.isNaN(value)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a finite decimal.`, 400, {
        reasonCode: 'INVALID_DECIMAL',
        field,
      });
    }
    if (!Number.isInteger(value)) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        `${field} numeric literals must be integer minor-unit counts or use a decimal string.`,
        400,
        { reasonCode: 'INVALID_DECIMAL', field }
      );
    }
    // Treat integer number as major units with zero fractional part (not float money).
    raw = String(value);
  } else {
    raw = value.trim();
  }
  if (!DECIMAL_RE.test(raw)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a decimal string.`, 400, {
      reasonCode: 'INVALID_DECIMAL',
      field,
    });
  }
  if (raw.startsWith('-')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be non-negative.`, 400, {
      reasonCode: 'INVALID_DECIMAL',
      field,
    });
  }
  const [whole, frac = ''] = raw.split('.');
  if (frac.length > maxScale) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      `${field} exceeds ${maxScale} decimal places for ${currencyCode}.`,
      400,
      { reasonCode: 'INVALID_DECIMAL_PRECISION', field, maxScale }
    );
  }
  if (whole.length > 15) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} overflows supported precision.`, 400, {
      reasonCode: 'DECIMAL_OVERFLOW',
      field,
    });
  }
  const normalized = frac.length ? `${whole}.${frac}` : whole;
  if (!opts?.allowZero && normalized.replace(/^0+(?=\d)/, '').replace(/^0\.0+$/, '0') === '0') {
    // zero allowed only when allowZero
  }
  if (!opts?.allowZero && /^-?0+(\.0+)?$/.test(normalized)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be positive.`, 400, {
      reasonCode: 'INVALID_DECIMAL',
      field,
    });
  }
  return frac.length ? `${BigInt(whole).toString()}.${frac}` : BigInt(whole).toString();
}

/**
 * Normalize a stored PostgreSQL NUMERIC(19,4)::text value into canonical currency precision
 * by stripping ONLY trailing fractional zeros.
 * NEVER rounds: any nonzero digit beyond currency minor units is rejected with INVALID_DECIMAL_PRECISION.
 */
export function normalizeStoredMoneyDecimal(
  raw: string,
  currencyCode: string,
  opts?: { allowZero?: boolean; allowNegative?: boolean; field?: string }
): string {
  const field = opts?.field ?? 'amount';
  const trimmed = raw.trim();
  if (!DECIMAL_RE.test(trimmed)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a decimal string.`, 400, {
      reasonCode: 'INVALID_DECIMAL',
      field,
    });
  }
  const neg = trimmed.startsWith('-');
  if (neg && !opts?.allowNegative) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be non-negative.`, 400, {
      reasonCode: 'INVALID_DECIMAL',
      field,
    });
  }
  const unsigned = neg ? trimmed.slice(1) : trimmed;
  let compact = unsigned;
  if (unsigned.includes('.')) {
    const [whole, frac = ''] = unsigned.split('.');
    const stripped = frac.replace(/0+$/, '');
    compact = stripped.length ? `${whole}.${stripped}` : whole;
  }
  const parsed = parseMoneyDecimal(compact, currencyCode, {
    allowZero: opts?.allowZero ?? true,
    field,
  });
  if (neg && !/^0(\.0+)?$/.test(parsed)) {
    return `-${parsed}`;
  }
  return parsed;
}

/**
 * Parse a signed monetary amount (positive, negative, or optionally zero) for authorized
 * adjustment paths (e.g. negative invoice price variance). Rejects floats & excess precision.
 */
export function parseSignedMoneyDecimal(
  value: string | number,
  currencyCode: string,
  opts?: { allowZero?: boolean; field?: string }
): string {
  const field = opts?.field ?? 'amount';
  let raw: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Number.isNaN(value) || !Number.isInteger(value)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a decimal string or integer.`, 400, {
        reasonCode: 'INVALID_DECIMAL',
        field,
      });
    }
    raw = String(value);
  } else {
    raw = value.trim();
  }
  if (!DECIMAL_RE.test(raw)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a decimal string.`, 400, {
      reasonCode: 'INVALID_DECIMAL',
      field,
    });
  }
  const neg = raw.startsWith('-');
  const unsigned = neg ? raw.slice(1) : raw;
  const parsed = parseMoneyDecimal(unsigned, currencyCode, {
    allowZero: opts?.allowZero ?? false,
    field,
  });
  if (neg && !/^0(\.0+)?$/.test(parsed)) {
    return `-${parsed}`;
  }
  return parsed;
}

/** Convert canonical (or signed) decimal string to exact integer minor units (no IEEE float). */
export function moneyToMinorUnits(
  value: string,
  currencyCode: string,
  opts?: { allowNegative?: boolean; allowZero?: boolean; field?: string }
): bigint {
  const scale = minorUnitsForCurrency(currencyCode);
  const canonical = opts?.allowNegative
    ? parseSignedMoneyDecimal(value, currencyCode, {
        allowZero: opts?.allowZero ?? true,
        field: opts?.field,
      })
    : parseMoneyDecimal(value, currencyCode, {
        allowZero: opts?.allowZero ?? true,
        field: opts?.field,
      });
  const neg = canonical.startsWith('-');
  const unsigned = neg ? canonical.slice(1) : canonical;
  const [whole, frac = ''] = unsigned.split('.');
  const minor = BigInt(whole + frac.padEnd(scale, '0'));
  return neg ? -minor : minor;
}

/** Convert exact integer minor units back to canonical decimal string at currency scale. */
export function minorUnitsToMoney(minor: bigint, currencyCode: string): string {
  const scale = minorUnitsForCurrency(currencyCode);
  const neg = minor < 0n;
  const abs = neg ? -minor : minor;
  if (scale === 0) {
    return neg && abs > 0n ? `-${abs.toString()}` : abs.toString();
  }
  const s = abs.toString().padStart(scale + 1, '0');
  const formatted = `${s.slice(0, -scale)}.${s.slice(-scale)}`;
  return neg && abs > 0n ? `-${formatted}` : formatted;
}

export function parseQuantityDecimal(
  value: string | number,
  opts?: { maxScale?: number; field?: string; allowZero?: boolean }
): string {
  const field = opts?.field ?? 'quantity';
  const maxScale = opts?.maxScale ?? 6;
  let raw: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || Number.isNaN(value)) {
      throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a finite decimal.`, 400, {
        reasonCode: 'INVALID_QUANTITY',
        field,
      });
    }
    if (!Number.isInteger(value)) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        `${field} must use a decimal string (no binary float).`,
        400,
        { reasonCode: 'INVALID_QUANTITY', field }
      );
    }
    raw = String(value);
  } else {
    raw = value.trim();
  }
  if (!DECIMAL_RE.test(raw) || raw.startsWith('-')) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be a non-negative decimal.`, 400, {
      reasonCode: 'INVALID_QUANTITY',
      field,
    });
  }
  const [, frac = ''] = raw.split('.');
  if (frac.length > maxScale) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} exceeds ${maxScale} decimal places.`, 400, {
      reasonCode: 'INVALID_QUANTITY_PRECISION',
      field,
    });
  }
  if (!opts?.allowZero && /^-?0+(\.0+)?$/.test(raw)) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, `${field} must be positive.`, 400, {
      reasonCode: 'INVALID_QUANTITY',
      field,
    });
  }
  return raw;
}

export interface LargestRemainderOptions {
  /**
   * Stable immutable tie-break identifiers (one per weight).
   * When remainders tie, lexicographic ascending id wins before index order.
   */
  tieBreakIds?: readonly string[];
  /** When true, totalMinor=0 yields all zeros without requiring positive weight sum. */
  allowZeroTotal?: boolean;
}

/**
 * Deterministic largest-remainder allocation of an integer total across weights.
 * Shared primitive only — does not implement tax/FIFO/cost engines.
 */
export function allocateLargestRemainder(
  totalMinor: bigint,
  weights: readonly bigint[],
  opts?: LargestRemainderOptions
): bigint[] {
  if (weights.length === 0) return [];
  if (totalMinor < 0n) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Allocation total must be non-negative.', 400, {
      reasonCode: 'INVALID_DECIMAL',
    });
  }
  if (opts?.tieBreakIds && opts.tieBreakIds.length !== weights.length) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'tieBreakIds length must match weights.', 400, {
      reasonCode: 'INVALID_ALLOCATION_WEIGHTS',
    });
  }
  if (totalMinor === 0n && opts?.allowZeroTotal) {
    return weights.map(() => 0n);
  }
  const sum = weights.reduce((a, b) => a + b, 0n);
  if (sum <= 0n) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 'Allocation weights must sum to a positive value.', 400, {
      reasonCode: 'INVALID_ALLOCATION_WEIGHTS',
    });
  }
  const exact: { i: number; base: bigint; rem: bigint; tie: string }[] = weights.map((w, i) => {
    const prod = totalMinor * w;
    return {
      i,
      base: prod / sum,
      rem: prod % sum,
      tie: opts?.tieBreakIds?.[i] ?? String(i).padStart(8, '0'),
    };
  });
  const remaining = totalMinor - exact.reduce((a, x) => a + x.base, 0n);
  const byRem = [...exact].sort((a, b) => {
    if (b.rem !== a.rem) return b.rem > a.rem ? 1 : -1;
    if (a.tie !== b.tie) return a.tie < b.tie ? -1 : 1;
    return a.i - b.i;
  });
  const out = exact.map((x) => x.base);
  let left = remaining;
  for (const row of byRem) {
    if (left <= 0n) break;
    out[row.i]! += 1n;
    left -= 1n;
  }
  return out;
}
