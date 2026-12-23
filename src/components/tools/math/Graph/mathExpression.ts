export interface CompiledExpression {
  evaluate: (vars?: Record<string, number>) => number;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; name: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '%' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

type ExprNode =
  | { type: 'number'; value: number }
  | { type: 'variable'; name: string }
  | { type: 'unary'; op: '+' | '-'; operand: ExprNode }
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | '%' | '^'; left: ExprNode; right: ExprNode }
  | { type: 'call'; name: string; args: ExprNode[] };

const MAX_EXPRESSION_LENGTH = 500;
const MAX_NESTING_DEPTH = 64;

const FORBIDDEN_IDENTIFIERS = new Set(['__proto__', 'constructor', 'prototype']);

const CONSTANTS = new Map<string, number>([
  ['pi', Math.PI],
  ['e', Math.E],
]);

const UNARY_FUNCTIONS = new Map<string, (x: number) => number>([
  ['sin', Math.sin],
  ['cos', Math.cos],
  ['tan', Math.tan],
  ['asin', Math.asin],
  ['acos', Math.acos],
  ['atan', Math.atan],
  ['sinh', Math.sinh],
  ['cosh', Math.cosh],
  ['tanh', Math.tanh],
  ['abs', Math.abs],
  ['sqrt', Math.sqrt],
  ['cbrt', Math.cbrt],
  ['ln', Math.log],
  ['log', Math.log10],
  ['log10', Math.log10],
  ['log2', Math.log2],
  ['exp', Math.exp],
  ['floor', Math.floor],
  ['ceil', Math.ceil],
  ['round', Math.round],
  ['sign', Math.sign],
  ['trunc', Math.trunc],
]);

const BINARY_FUNCTIONS = new Map<string, (a: number, b: number) => number>([
  ['pow', Math.pow],
  ['atan2', Math.atan2],
  ['hypot', Math.hypot],
]);

const VARIADIC_FUNCTIONS = new Map<string, (...args: number[]) => number>([
  ['min', Math.min],
  ['max', Math.max],
]);

const isKnownFunction = (name: string): boolean => {
  const lower = name.toLowerCase();
  return (
    UNARY_FUNCTIONS.has(lower) ||
    BINARY_FUNCTIONS.has(lower) ||
    VARIADIC_FUNCTIONS.has(lower)
  );
};

const isDigit = (ch: string): boolean => ch >= '0' && ch <= '9';
const isIdentStart = (ch: string): boolean =>
  (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
const isIdentPart = (ch: string): boolean => isIdentStart(ch) || isDigit(ch);

const tokenizeRaw = (input: string): Token[] => {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    if (isDigit(ch) || ch === '.') {
      const start = i;
      let hasDot = false;
      let hasDigit = false;

      while (i < input.length) {
        const c = input[i];
        if (isDigit(c)) {
          hasDigit = true;
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }

      if (!hasDigit) {
        throw new Error('Invalid number literal');
      }

      // Only consume exponent marker when followed by optional sign + at least one digit
      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        let expIdx = i + 1;
        if (expIdx < input.length && (input[expIdx] === '+' || input[expIdx] === '-')) {
          expIdx++;
        }
        if (expIdx < input.length && isDigit(input[expIdx])) {
          i = expIdx;
          while (i < input.length && isDigit(input[i])) {
            i++;
          }
        }
      }

      const rawNum = input.slice(start, i);
      const value = Number(rawNum);
      if (!Number.isFinite(value)) {
        throw new Error('Invalid number literal');
      }
      tokens.push({ type: 'number', value });
      continue;
    }

    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < input.length && isIdentPart(input[i])) {
        i++;
      }
      const name = input.slice(start, i);
      if (FORBIDDEN_IDENTIFIERS.has(name) || FORBIDDEN_IDENTIFIERS.has(name.toLowerCase())) {
        throw new Error('Forbidden identifier');
      }
      tokens.push({ type: 'ident', name });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }

    throw new Error(`Unexpected character: ${ch}`);
  }

  return tokens;
};

const insertImplicitMultiplication = (rawTokens: Token[]): Token[] => {
  const result: Token[] = [];

  for (let i = 0; i < rawTokens.length; i++) {
    const curr = rawTokens[i];
    const prev = result[result.length - 1];

    if (prev) {
      const needMultiply =
        (prev.type === 'number' && (curr.type === 'ident' || curr.type === 'lparen')) ||
        (prev.type === 'rparen' &&
          (curr.type === 'number' || curr.type === 'ident' || curr.type === 'lparen')) ||
        (prev.type === 'ident' && !isKnownFunction(prev.name) && curr.type === 'lparen');

      if (needMultiply) {
        result.push({ type: 'op', value: '*' });
      }
    }

    result.push(curr);
  }

  return result;
};

const parseTokens = (tokens: Token[]): ExprNode => {
  let pos = 0;
  let depth = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token => tokens[pos++];

  const enterDepth = () => {
    depth++;
    if (depth > MAX_NESTING_DEPTH) {
      throw new Error('Expression nesting depth exceeded');
    }
  };

  const exitDepth = () => {
    depth--;
  };

  const parseAddSub = (): ExprNode => {
    let left = parseMulDiv();
    while (true) {
      const next = peek();
      if (next && next.type === 'op' && (next.value === '+' || next.value === '-')) {
        consume();
        const right = parseMulDiv();
        left = { type: 'binary', op: next.value, left, right };
      } else {
        break;
      }
    }
    return left;
  };

  const parseMulDiv = (): ExprNode => {
    let left = parseUnary();
    while (true) {
      const next = peek();
      if (
        next &&
        next.type === 'op' &&
        (next.value === '*' || next.value === '/' || next.value === '%')
      ) {
        consume();
        const right = parseUnary();
        left = { type: 'binary', op: next.value, left, right };
      } else {
        break;
      }
    }
    return left;
  };

  const parseUnary = (): ExprNode => {
    const next = peek();
    if (next && next.type === 'op' && (next.value === '+' || next.value === '-')) {
      consume();
      enterDepth();
      try {
        const operand = parseUnary();
        return { type: 'unary', op: next.value, operand };
      } finally {
        exitDepth();
      }
    }
    return parsePower();
  };

  const parsePower = (): ExprNode => {
    const base = parsePrimary();
    const next = peek();
    if (next && next.type === 'op' && next.value === '^') {
      consume();
      enterDepth();
      try {
        const exponent = parseUnary();
        return { type: 'binary', op: '^', left: base, right: exponent };
      } finally {
        exitDepth();
      }
    }
    return base;
  };

  const parsePrimary = (): ExprNode => {
    const token = peek();
    if (!token) {
      throw new Error('Unexpected end of expression');
    }

    if (token.type === 'number') {
      consume();
      return { type: 'number', value: token.value };
    }

    if (token.type === 'lparen') {
      consume();
      enterDepth();
      try {
        const expr = parseAddSub();
        const closing = peek();
        if (!closing || closing.type !== 'rparen') {
          throw new Error('Expected closing parenthesis');
        }
        consume();
        return expr;
      } finally {
        exitDepth();
      }
    }

    if (token.type === 'ident') {
      consume();
      const lower = token.name.toLowerCase();
      const next = peek();

      if (next && next.type === 'lparen') {
        if (!isKnownFunction(lower)) {
          throw new Error(`Unknown function: ${token.name}`);
        }
        consume();
        enterDepth();
        try {
          const args: ExprNode[] = [];
          const maybeClose = peek();
          if (maybeClose && maybeClose.type !== 'rparen') {
            args.push(parseAddSub());
            while (true) {
              const sep = peek();
              if (sep && sep.type === 'comma') {
                consume();
                args.push(parseAddSub());
              } else {
                break;
              }
            }
          }

          const closing = peek();
          if (!closing || closing.type !== 'rparen') {
            throw new Error('Expected closing parenthesis');
          }
          consume();

          if (UNARY_FUNCTIONS.has(lower) && args.length !== 1) {
            throw new Error(`Function ${lower} expects 1 argument`);
          }
          if (BINARY_FUNCTIONS.has(lower) && args.length !== 2) {
            throw new Error(`Function ${lower} expects 2 arguments`);
          }
          if (VARIADIC_FUNCTIONS.has(lower) && args.length < 1) {
            throw new Error(`Function ${lower} expects at least 1 argument`);
          }

          return { type: 'call', name: lower, args };
        } finally {
          exitDepth();
        }
      }

      if (isKnownFunction(lower)) {
        throw new Error(`Function ${token.name} requires parentheses`);
      }

      const constantValue = CONSTANTS.get(lower);
      if (constantValue !== undefined) {
        return { type: 'number', value: constantValue };
      }

      return { type: 'variable', name: token.name };
    }

    throw new Error('Unexpected token in expression');
  };

  const ast = parseAddSub();
  if (pos < tokens.length) {
    throw new Error('Unexpected trailing token');
  }

  return ast;
};

const evaluateNode = (node: ExprNode, vars: Record<string, number>): number => {
  switch (node.type) {
    case 'number':
      return node.value;

    case 'variable': {
      if (!Object.prototype.hasOwnProperty.call(vars, node.name)) {
        throw new Error(`Unknown variable: ${node.name}`);
      }
      const value = vars[node.name];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error(`Invalid variable value: ${node.name}`);
      }
      return value;
    }

    case 'unary': {
      const value = evaluateNode(node.operand, vars);
      return node.op === '-' ? -value : value;
    }

    case 'binary': {
      const left = evaluateNode(node.left, vars);
      const right = evaluateNode(node.right, vars);
      switch (node.op) {
        case '+':
          return left + right;
        case '-':
          return left - right;
        case '*':
          return left * right;
        case '/':
          return left / right;
        case '%':
          return left % right;
        case '^':
          return Math.pow(left, right);
        default:
          throw new Error('Unsupported operator');
      }
    }

    case 'call': {
      const evaluatedArgs = node.args.map((arg) => evaluateNode(arg, vars));
      const unaryFn = UNARY_FUNCTIONS.get(node.name);
      if (unaryFn) {
        return unaryFn(evaluatedArgs[0]);
      }
      const binaryFn = BINARY_FUNCTIONS.get(node.name);
      if (binaryFn) {
        return binaryFn(evaluatedArgs[0], evaluatedArgs[1]);
      }
      const variadicFn = VARIADIC_FUNCTIONS.get(node.name);
      if (variadicFn) {
        return variadicFn(...evaluatedArgs);
      }
      throw new Error(`Unknown function: ${node.name}`);
    }
  }
};

/**
 * Safely parses and compiles a mathematical expression into a pure AST evaluator
 * without using eval, Function, or dynamic property lookups.
 */
export const parseMathExpression = (input: string): CompiledExpression => {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Expression is empty');
  }
  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    throw new Error('Expression is too long');
  }

  const rawTokens = tokenizeRaw(trimmed);
  if (rawTokens.length === 0) {
    throw new Error('Expression is empty');
  }

  const tokens = insertImplicitMultiplication(rawTokens);
  const ast = parseTokens(tokens);

  return {
    evaluate: (vars: Record<string, number> = {}) => evaluateNode(ast, vars),
  };
};
