/**
 * Safe Decimal Arithmetic for Currency & Quantities
 * Prevents floating-point errors (e.g. 0.1 + 0.2 = 0.30000000000000004)
 */

export class Decimal {
  // Store amounts in integer paise (1 Rupee = 100 paise)
  private paise: bigint;

  constructor(val: number | string | bigint = 0) {
    if (typeof val === 'bigint') {
      this.paise = val;
    } else if (typeof val === 'number') {
      if (isNaN(val)) {
        this.paise = 0n;
      } else {
        // Multiply by 100 with rounding
        this.paise = BigInt(Math.round(val * 100));
      }
    } else if (typeof val === 'string') {
      const clean = val.trim().replace(/,/g, '');
      const parsed = parseFloat(clean);
      if (isNaN(parsed)) {
        this.paise = 0n;
      } else {
        this.paise = BigInt(Math.round(parsed * 100));
      }
    } else {
      this.paise = 0n;
    }
  }

  add(other: Decimal | number | string): Decimal {
    const o = other instanceof Decimal ? other : new Decimal(other);
    return new Decimal(this.paise + o.paise);
  }

  sub(other: Decimal | number | string): Decimal {
    const o = other instanceof Decimal ? other : new Decimal(other);
    return new Decimal(this.paise - o.paise);
  }

  toNumber(): number {
    return Number(this.paise) / 100;
  }

  isNegative(): boolean {
    return this.paise < 0n;
  }

  isZero(): boolean {
    return this.paise === 0n;
  }

  toString(): string {
    const isNeg = this.paise < 0n;
    const absPaise = isNeg ? -this.paise : this.paise;
    const rupees = absPaise / 100n;
    const cents = absPaise % 100n;
    const sign = isNeg ? '-' : '';
    return `${sign}${rupees}.${cents < 10n ? '0' : ''}${cents}`;
  }
}

/**
 * Format currency with Indian grouping: e.g. ₹ 1,23,456.75
 */
export function formatCurrency(amount: number | string | undefined | null): string {
  if (amount === undefined || amount === null || isNaN(Number(amount))) {
    return '₹ 0.00';
  }
  const dec = new Decimal(amount);
  const num = dec.toNumber();
  const isNeg = num < 0;
  const absNum = Math.abs(num);

  const parts = absNum.toFixed(2).split('.');
  let intPart = parts[0];
  const decPart = parts[1];

  // Indian number formatting: last 3 digits, then groups of 2
  if (intPart.length > 3) {
    const lastThree = intPart.substring(intPart.length - 3);
    const rest = intPart.substring(0, intPart.length - 3);
    intPart = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
  }

  return `${isNeg ? '-' : ''}₹ ${intPart}.${decPart}`;
}

/**
 * Format Litres with 3 decimal precision or 2
 */
export function formatLitres(litres: number | string | undefined | null): string {
  if (litres === undefined || litres === null || isNaN(Number(litres))) {
    return '0.000 L';
  }
  const n = Number(litres);
  return `${n.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 3 })} L`;
}

/**
 * Safe sum an array of numbers
 */
export function safeSum(numbers: (number | undefined | null)[]): number {
  let acc = new Decimal(0);
  for (const n of numbers) {
    if (n !== undefined && n !== null && !isNaN(n)) {
      acc = acc.add(n);
    }
  }
  return acc.toNumber();
}

/**
 * Safe round to 2 decimals
 */
export function round2(num: number): number {
  return new Decimal(num).toNumber();
}

/**
 * Safe round to 3 decimals (for litres)
 */
export function round3(num: number): number {
  return Math.round((num + Number.EPSILON) * 1000) / 1000;
}

