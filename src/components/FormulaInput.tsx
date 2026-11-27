import React, { useState, useEffect, useRef } from 'react';
import { evaluateFormula } from '../utils/formulaEvaluator';
import { Calculator, Check } from 'lucide-react';

interface FormulaInputProps {
  value: number | string;
  onChange: (value: number, rawFormula?: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  prefix?: string;
  step?: string;
  min?: string;
  ariaLabel?: string;
}

export const FormulaInput: React.FC<FormulaInputProps> = ({
  value,
  onChange,
  placeholder = '0.00',
  disabled = false,
  className = '',
  prefix = '₹',
  ariaLabel,
}) => {
  const [text, setText] = useState<string>(() => {
    if (value === 0 || value === '0' || value === '') return '';
    return String(value);
  });
  const textRef = useRef<string>(text);
  const setSyncedText = (next: string) => {
    textRef.current = next;
    setText(next);
  };

  const [preview, setPreview] = useState<number | null>(null);
  const [isFormula, setIsFormula] = useState(false);
  const [showHelper, setShowHelper] = useState(false);

  // Sync when prop value changes from outside
  useEffect(() => {
    if (typeof value === 'number') {
      if (value === 0 && !textRef.current) {
        // keep empty
      } else if (!isFormula) {
        setSyncedText(value === 0 ? '' : String(value));
      }
    }
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setSyncedText(raw);

    const evalRes = evaluateFormula(raw);
    if (evalRes.isFormula && evalRes.success && evalRes.result !== null) {
      setPreview(evalRes.result);
      setIsFormula(true);
      onChange(evalRes.result, raw);
    } else {
      setPreview(null);
      setIsFormula(false);
      // If it's a normal valid number, propagate immediately
      if (raw === '') {
        onChange(0);
      } else {
        const num = parseFloat(raw);
        if (!isNaN(num) && isFinite(num) && !/[xX*+/×÷-]/.test(raw)) {
          onChange(num);
        }
      }
    }
  };

  const handleBlurOrCommit = (overrideRaw?: string) => {
    setShowHelper(false);
    const activeRaw = overrideRaw !== undefined ? overrideRaw : textRef.current;
    if (!activeRaw.trim()) {
      onChange(0);
      setSyncedText('');
      setPreview(null);
      setIsFormula(false);
      return;
    }

    const evalRes = evaluateFormula(activeRaw);
    if (evalRes.success && evalRes.result !== null) {
      onChange(evalRes.result, evalRes.isFormula ? activeRaw : undefined);
      // Replace input text with calculated number
      setSyncedText(evalRes.result === 0 ? '' : String(evalRes.result));
      setPreview(null);
      setIsFormula(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleBlurOrCommit(e.currentTarget.value);
      (e.target as HTMLInputElement).blur();
    }
  };

  // Quick insert operator for mobile touch convenience
  const insertSymbol = (sym: string) => {
    let newText = textRef.current;
    if (!newText.startsWith('=') && !/[xX*+/×÷-]/.test(newText) && newText.length > 0) {
      // If user has a number typed and taps an operator, prefix with '=' or just append operator
      newText = newText + ' ' + sym + ' ';
    } else {
      newText = (newText ? newText + ' ' : '=') + sym + ' ';
    }
    setSyncedText(newText);
    const evalRes = evaluateFormula(newText);
    if (evalRes.isFormula && evalRes.success && evalRes.result !== null) {
      setPreview(evalRes.result);
      setIsFormula(true);
      onChange(evalRes.result, newText);
    }
  };

  return (
    <div className="relative">
      <div className="relative flex items-center">
        {prefix && (
          <span className="absolute left-2.5 text-slate-400 text-xs font-bold pointer-events-none select-none">
            {prefix}
          </span>
        )}
        <input
          type="text"
          inputMode="text"
          disabled={disabled}
          value={text}
          onChange={handleTextChange}
          onBlur={e => handleBlurOrCommit(e.currentTarget.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowHelper(true)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className={`${prefix ? 'pl-6' : 'pl-2.5'} pr-7 py-1.5 rounded-lg border border-slate-300 bg-white font-bold text-sm text-right focus:ring-2 focus:ring-emerald-500 focus:outline-none transition ${className}`}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setShowHelper(!showHelper)}
          title="Formula Calculator (e.g. =100 x 32)"
          className="absolute right-1.5 text-slate-400 hover:text-emerald-600 p-0.5 rounded transition"
        >
          <Calculator className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Formula Preview Chip */}
      {preview !== null && isFormula && (
        <div className="absolute right-0 top-full mt-1 z-20 bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-lg flex items-center gap-1.5 animate-fadeIn">
          <span>= ₹ {preview.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          <button
            type="button"
            onMouseDown={e => {
              e.preventDefault();
              handleBlurOrCommit();
            }}
            className="hover:bg-emerald-800 rounded p-0.5"
            title="Apply Formula Result"
          >
            <Check className="w-3 h-3 text-emerald-200" />
          </button>
        </div>
      )}

      {/* Quick Mobile Operator Buttons Helper */}
      {showHelper && !disabled && (
        <div className="absolute right-0 bottom-full mb-1 z-20 bg-slate-900/90 text-white text-xs px-2 py-1 rounded-lg shadow-xl flex items-center gap-1 backdrop-blur-sm animate-fadeIn">
          <span className="text-[10px] text-slate-300 mr-1 select-none">e.g. =100 x 32</span>
          <button
            type="button"
            onMouseDown={e => {
              e.preventDefault();
              insertSymbol('x');
            }}
            className="px-1.5 py-0.5 bg-slate-700 hover:bg-emerald-600 rounded text-[11px] font-bold"
          >
            ×
          </button>
          <button
            type="button"
            onMouseDown={e => {
              e.preventDefault();
              insertSymbol('+');
            }}
            className="px-1.5 py-0.5 bg-slate-700 hover:bg-emerald-600 rounded text-[11px] font-bold"
          >
            +
          </button>
          <button
            type="button"
            onMouseDown={e => {
              e.preventDefault();
              insertSymbol('-');
            }}
            className="px-1.5 py-0.5 bg-slate-700 hover:bg-emerald-600 rounded text-[11px] font-bold"
          >
            -
          </button>
          <button
            type="button"
            onMouseDown={e => {
              e.preventDefault();
              insertSymbol('/');
            }}
            className="px-1.5 py-0.5 bg-slate-700 hover:bg-emerald-600 rounded text-[11px] font-bold"
          >
            ÷
          </button>
        </div>
      )}
    </div>
  );
};

