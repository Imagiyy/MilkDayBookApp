import { describe, it, expect } from 'vitest';
import { evaluateFormula } from '../utils/formulaEvaluator';

describe('Formula Evaluator Tests', () => {
  it('TC1: evaluates user requested example =100 x 32 to 3200', () => {
    const res = evaluateFormula('=100 x 32');
    expect(res.success).toBe(true);
    expect(res.result).toBe(3200);
    expect(res.isFormula).toBe(true);
  });

  it('TC2: evaluates bare multiplication 100 * 32 to 3200', () => {
    const res = evaluateFormula('100 * 32');
    expect(res.success).toBe(true);
    expect(res.result).toBe(3200);
    expect(res.isFormula).toBe(true);
  });

  it('TC3: evaluates decimal litres x rate: =450.5 * 35.5', () => {
    const res = evaluateFormula('=450.5 * 35.5');
    expect(res.success).toBe(true);
    expect(res.result).toBe(15992.75);
    expect(res.isFormula).toBe(true);
  });

  it('TC4: handles addition and subtraction with precedence: =100*32 + 50*35', () => {
    const res = evaluateFormula('=100*32 + 50*35');
    expect(res.success).toBe(true);
    expect(res.result).toBe(4950);
  });

  it('TC5: handles parentheses: =(100 + 20) x 32.5', () => {
    const res = evaluateFormula('=(100 + 20) x 32.5');
    expect(res.success).toBe(true);
    expect(res.result).toBe(3900);
  });

  it('TC6: handles plain numbers without formula flag', () => {
    const res = evaluateFormula('5000.50');
    expect(res.success).toBe(true);
    expect(res.result).toBe(5000.50);
    expect(res.isFormula).toBe(false);
  });

  it('TC7: handles division: =15000 / 30', () => {
    const res = evaluateFormula('=15000 / 30');
    expect(res.success).toBe(true);
    expect(res.result).toBe(500);
  });

  it('TC8: safely handles invalid syntax and division by zero', () => {
    const divZero = evaluateFormula('=100 / 0');
    expect(divZero.success).toBe(false);

    const badChars = evaluateFormula('=100 + abc');
    expect(badChars.success).toBe(false);
  });
});

