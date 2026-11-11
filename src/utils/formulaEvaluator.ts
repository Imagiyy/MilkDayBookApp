/**
 * Safe Arithmetic Formula Evaluator for Milk Day Book
 * Supports expressions like:
 *   =100 x 32
 *   =100 * 32
 *   =450.5 * 35.5
 *   = 100 * 32 + 50 * 35
 *   =(100 + 20) x 32.5
 *   100 x 32 (without leading =)
 */

export interface EvaluationResult {
  success: boolean;
  result: number | null;
  isFormula: boolean;
  error?: string;
}

export function evaluateFormula(input: string | number | null | undefined): EvaluationResult {
  if (input === null || input === undefined || input === '') {
    return { success: true, result: 0, isFormula: false };
  }

  if (typeof input === 'number') {
    if (isNaN(input) || !isFinite(input)) {
      return { success: false, result: null, isFormula: false, error: 'Invalid number' };
    }
    return { success: true, result: input, isFormula: false };
  }

  let str = input.trim();
  if (str === '') {
    return { success: true, result: 0, isFormula: false };
  }

  // Check if it's a formula
  const hasLeadingEqual = str.startsWith('=');
  const hasOperators = /[xX*+/×÷-]/.test(str);
  const isFormula = hasLeadingEqual || hasOperators;

  if (hasLeadingEqual) {
    str = str.substring(1).trim();
  }

  // Normal plain number check (e.g. "3200" or "45.50")
  if (!hasOperators && !hasLeadingEqual) {
    const num = parseFloat(str);
    if (!isNaN(num) && isFinite(num)) {
      return { success: true, result: num, isFormula: false };
    }
  }

  // Replace alternative symbols with standard operators
  const normalized = str
    .replace(/[xX×]/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '');

  if (!normalized) {
    return { success: false, result: null, isFormula, error: 'Empty formula' };
  }

  // Validate characters: only digits, decimal point, operators and parentheses
  if (!/^[\d.+\-*/()]+$/.test(normalized)) {
    return { success: false, result: null, isFormula, error: 'Contains invalid characters' };
  }

  try {
    const result = parseAndEvaluate(normalized);
    if (isNaN(result) || !isFinite(result)) {
      return { success: false, result: null, isFormula, error: 'Calculation error' };
    }
    // Round to 2 decimal places
    const rounded = Math.round(result * 100) / 100;
    return { success: true, result: rounded, isFormula: true };
  } catch (err: any) {
    return { success: false, result: null, isFormula, error: err.message || 'Syntax error' };
  }
}

/**
 * Tokenize string into numbers and operators
 */
function tokenize(expr: string): string[] {
  const tokens: string[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if ('+-*/()'.includes(ch)) {
      // Check for unary minus: at start or after an operator or '('
      if (ch === '-' && (tokens.length === 0 || '+-*/('.includes(tokens[tokens.length - 1]))) {
        let numStr = '-';
        i++;
        while (i < expr.length && /[\d.]/.test(expr[i])) {
          numStr += expr[i];
          i++;
        }
        if (numStr === '-') {
          throw new Error('Invalid syntax around minus');
        }
        tokens.push(numStr);
        continue;
      }

      tokens.push(ch);
      i++;
    } else if (/[\d.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        numStr += expr[i];
        i++;
      }
      tokens.push(numStr);
    } else {
      i++;
    }
  }

  return tokens;
}

/**
 * Parse tokens with standard precedence:
 * Precedence:
 *   * / : 2
 *   + - : 1
 */
function parseAndEvaluate(expr: string): number {
  const tokens = tokenize(expr);
  if (tokens.length === 0) return 0;

  // Convert to Reverse Polish Notation (RPN) via Shunting-Yard
  const outputQueue: string[] = [];
  const operatorStack: string[] = [];

  const precedence: Record<string, number> = {
    '+': 1,
    '-': 1,
    '*': 2,
    '/': 2,
  };

  for (const token of tokens) {
    if (!isNaN(Number(token))) {
      outputQueue.push(token);
    } else if (token === '(') {
      operatorStack.push(token);
    } else if (token === ')') {
      while (operatorStack.length > 0 && operatorStack[operatorStack.length - 1] !== '(') {
        outputQueue.push(operatorStack.pop()!);
      }
      if (operatorStack.length === 0) {
        throw new Error('Mismatched parentheses');
      }
      operatorStack.pop(); // Pop '('
    } else if ('+-*/'.includes(token)) {
      while (
        operatorStack.length > 0 &&
        operatorStack[operatorStack.length - 1] !== '(' &&
        precedence[operatorStack[operatorStack.length - 1]] >= precedence[token]
      ) {
        outputQueue.push(operatorStack.pop()!);
      }
      operatorStack.push(token);
    }
  }

  while (operatorStack.length > 0) {
    const op = operatorStack.pop()!;
    if (op === '(' || op === ')') {
      throw new Error('Mismatched parentheses');
    }
    outputQueue.push(op);
  }

  // Evaluate RPN
  const evalStack: number[] = [];
  for (const token of outputQueue) {
    if (!isNaN(Number(token))) {
      evalStack.push(Number(token));
    } else {
      if (evalStack.length < 2) {
        throw new Error('Insufficient operands');
      }
      const b = evalStack.pop()!;
      const a = evalStack.pop()!;

      switch (token) {
        case '+':
          evalStack.push(a + b);
          break;
        case '-':
          evalStack.push(a - b);
          break;
        case '*':
          evalStack.push(a * b);
          break;
        case '/':
          if (b === 0) throw new Error('Division by zero');
          evalStack.push(a / b);
          break;
      }
    }
  }

  if (evalStack.length !== 1) {
    throw new Error('Invalid expression evaluation');
  }

  return evalStack[0];
}

