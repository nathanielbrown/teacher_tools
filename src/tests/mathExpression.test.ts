import { describe, it, expect } from 'vitest';
import { parseMathExpression } from '../components/tools/math/Graph/mathExpression';

describe('parseMathExpression', () => {
  it('evaluates basic arithmetic and operator precedence', () => {
    expect(parseMathExpression('2 + 3 * 4').evaluate()).toBe(14);
    expect(parseMathExpression('(2 + 3) * 4').evaluate()).toBe(20);
    expect(parseMathExpression('10 - 3 - 2').evaluate()).toBe(5);
    expect(parseMathExpression('10 / 4').evaluate()).toBe(2.5);
    expect(parseMathExpression('10 % 3').evaluate()).toBe(1);
  });

  it('handles unary operators and right-associative exponentiation', () => {
    expect(parseMathExpression('-x^2').evaluate({ x: 3 })).toBe(-9);
    expect(parseMathExpression('(-x)^2').evaluate({ x: 3 })).toBe(9);
    expect(parseMathExpression('2^3^2').evaluate()).toBe(512);
    expect(parseMathExpression('2^-3').evaluate()).toBe(0.125);
    expect(parseMathExpression('+5').evaluate()).toBe(5);
    expect(parseMathExpression('--4').evaluate()).toBe(4);
  });

  it('supports implicit multiplication', () => {
    expect(parseMathExpression('2x').evaluate({ x: 4 })).toBe(8);
    expect(parseMathExpression('2(x+1)').evaluate({ x: 3 })).toBe(8);
    expect(parseMathExpression('(x+1)(x-1)').evaluate({ x: 4 })).toBe(15);
    expect(parseMathExpression('(x+1)2').evaluate({ x: 3 })).toBe(8);
    expect(parseMathExpression('x(x-2)').evaluate({ x: 5 })).toBe(15);
    expect(parseMathExpression('2sin(x)').evaluate({ x: Math.PI / 2 })).toBeCloseTo(2);
    expect(parseMathExpression('2pi').evaluate()).toBeCloseTo(2 * Math.PI);
    expect(parseMathExpression('2e').evaluate()).toBeCloseTo(2 * Math.E);
  });

  it('supports scientific notation without breaking constant e', () => {
    expect(parseMathExpression('1e-2 * x').evaluate({ x: 250 })).toBeCloseTo(2.5);
    expect(parseMathExpression('2.5E+2').evaluate()).toBe(250);
    expect(parseMathExpression('.5 + .25').evaluate()).toBe(0.75);
  });

  it('supports allowlisted math functions', () => {
    expect(parseMathExpression('sin(pi / 2)').evaluate()).toBeCloseTo(1);
    expect(parseMathExpression('cos(0)').evaluate()).toBeCloseTo(1);
    expect(parseMathExpression('sqrt(16)').evaluate()).toBe(4);
    expect(parseMathExpression('abs(-7)').evaluate()).toBe(7);
    expect(parseMathExpression('log(100)').evaluate()).toBeCloseTo(2);
    expect(parseMathExpression('ln(e)').evaluate()).toBeCloseTo(1);
    expect(parseMathExpression('pow(2, 5)').evaluate()).toBe(32);
    expect(parseMathExpression('min(5, 2, 8)').evaluate()).toBe(2);
    expect(parseMathExpression('max(5, 2, 8)').evaluate()).toBe(8);
    expect(parseMathExpression('floor(2.9) + ceil(2.1)').evaluate()).toBe(5);
  });

  it('rejects forbidden identifiers, unknown functions, and prototype access', () => {
    const maliciousInputs = [
      '__proto__',
      'constructor',
      'prototype',
      'x.constructor',
      'alert(1)',
      'window',
      'globalThis',
      'toString',
      'eval("1+1")',
      'Function("return 1")()',
    ];

    for (const input of maliciousInputs) {
      expect(() => {
        const compiled = parseMathExpression(input);
        compiled.evaluate({ x: 1 });
      }).toThrow();
    }

    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('rejects empty, oversized, malformed, and deeply nested expressions', () => {
    expect(() => parseMathExpression('')).toThrow();
    expect(() => parseMathExpression('   ')).toThrow();
    expect(() => parseMathExpression('1+'.repeat(260) + '1')).toThrow();
    expect(() => parseMathExpression('('.repeat(65) + '1' + ')'.repeat(65))).toThrow();
    expect(() => parseMathExpression('sin(1, 2)')).toThrow();
    expect(() => parseMathExpression('pow(2)')).toThrow();
    expect(() => parseMathExpression('min()')).toThrow();
    expect(() => parseMathExpression('sin')).toThrow();
    expect(() => parseMathExpression('2 + )')).toThrow();
    expect(() => parseMathExpression('2 3')).toThrow();
    expect(() => parseMathExpression('1 + unknown').evaluate({ x: 1 })).toThrow();
  });
});
