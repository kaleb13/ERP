export interface CalculationResult {
  expression: string;
  formatted: string;
  rawValue: string;
  numericValue: number;
}

type Token =
  | { type: 'num'; value: number; isPercent: boolean }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

const normalizeInput = (raw: string): string =>
  raw
    .trim()
    .replace(/^=\s*/, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b(\d+(?:\.\d+)?)\s*%\s+of\s+/gi, '($1%)*');

const hasMathIntent = (normalized: string, hadLeadingEquals: boolean): boolean => {
  if (!normalized) return false;
  if (hadLeadingEquals) return true;
  if (/[+\-*/^%]/.test(normalized)) return true;
  return false;
};

const tokenize = (expr: string): Token[] | null => {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') {
          dots += 1;
          if (dots > 1) return null;
        }
        numStr += expr[i];
        i += 1;
      }
      if (numStr === '.') return null;
      const value = Number(numStr);
      if (!Number.isFinite(value)) return null;

      while (i < expr.length && /\s/.test(expr[i])) i += 1;
      let isPercent = false;
      if (i < expr.length && expr[i] === '%') {
        isPercent = true;
        i += 1;
      }

      tokens.push({ type: 'num', value, isPercent });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }

    return null;
  }

  return tokens.length > 0 ? tokens : null;
};

interface ExprNode {
  val: number;
  isPercentLiteral: boolean;
}

const evaluateTokens = (tokens: Token[]): number | null => {
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): ExprNode | null => {
    let left = parseTerm();
    if (!left) return null;

    while (peek()?.type === 'op' && (peek() as { value: string }).value.match(/^[+-]$/)) {
      const op = (consume() as { type: 'op'; value: '+' | '-' }).value;
      const right = parseTerm();
      if (!right) return null;

      const rightAmount = right.isPercentLiteral
        ? left.val * right.val
        : right.val;

      const nextVal: number = op === '+' ? left.val + rightAmount : left.val - rightAmount;
      if (!Number.isFinite(nextVal)) return null;
      left = { val: nextVal, isPercentLiteral: false };
    }

    return left;
  };

  const parseTerm = (): ExprNode | null => {
    let left = parsePower();
    if (!left) return null;

    while (peek()?.type === 'op' && (peek() as { value: string }).value.match(/^[*/]$/)) {
      const op = (consume() as { type: 'op'; value: '*' | '/' }).value;
      const right = parsePower();
      if (!right) return null;

      if (op === '/' && right.val === 0) return null;
      const nextVal: number = op === '*' ? left.val * right.val : left.val / right.val;
      if (!Number.isFinite(nextVal)) return null;
      left = { val: nextVal, isPercentLiteral: false };
    }

    return left;
  };

  const parsePower = (): ExprNode | null => {
    const base = parseUnary();
    if (!base) return null;

    if (peek()?.type === 'op' && (peek() as { value: string }).value === '^') {
      consume();
      const exponent = parsePower();
      if (!exponent) return null;
      const nextVal = Math.pow(base.val, exponent.val);
      if (!Number.isFinite(nextVal)) return null;
      return { val: nextVal, isPercentLiteral: false };
    }

    return base;
  };

  const parseUnary = (): ExprNode | null => {
    const t = peek();
    if (t?.type === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const inner = parseUnary();
      if (!inner) return null;
      return { val: t.value === '-' ? -inner.val : inner.val, isPercentLiteral: inner.isPercentLiteral };
    }
    return parsePrimary();
  };

  const parsePrimary = (): ExprNode | null => {
    const t = peek();
    if (!t) return null;

    if (t.type === 'num') {
      consume();
      if (t.isPercent) {
        return { val: t.value / 100, isPercentLiteral: true };
      }
      return { val: t.value, isPercentLiteral: false };
    }

    if (t.type === 'lparen') {
      consume();
      const inner = parseExpr();
      if (!inner || peek()?.type !== 'rparen') return null;
      consume();
      return { val: inner.val, isPercentLiteral: false };
    }

    return null;
  };

  const result = parseExpr();
  if (!result || pos !== tokens.length || !Number.isFinite(result.val)) return null;
  return result.val;
};

export const evaluateCalculator = (rawQuery: string): CalculationResult | null => {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  const hadLeadingEquals = trimmed.startsWith('=');
  const normalized = normalizeInput(trimmed);
  if (!hasMathIntent(normalized, hadLeadingEquals)) return null;

  const tokens = tokenize(normalized);
  if (!tokens) return null;

  const result = evaluateTokens(tokens);
  if (result === null) return null;

  const cleanNumber = Number(result.toPrecision(12));
  if (!Number.isFinite(cleanNumber)) return null;

  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 6
  }).format(cleanNumber);

  return {
    expression: trimmed.replace(/^=\s*/, ''),
    formatted,
    rawValue: String(cleanNumber),
    numericValue: cleanNumber
  };
};
