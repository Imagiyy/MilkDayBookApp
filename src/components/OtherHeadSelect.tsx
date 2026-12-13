import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Language } from '../types';
import { ChevronDown, Check, X } from 'lucide-react';

interface OtherHeadSelectProps {
  value: string;
  options: string[];
  disabled?: boolean;
  placeholder?: string;
  hasError?: boolean;
  theme?: 'emerald' | 'red';
  language: Language;
  onChange: (value: string) => void;
}

/**
 * Editable combobox for Other Credit Receipts (C17) and Other Debit Payments (D29).
 * Shows a dropdown list of previously entered items across all days while still allowing
 * typing a brand-new item description.
 */
export const OtherHeadSelect: React.FC<OtherHeadSelectProps> = ({
  value,
  options,
  disabled,
  placeholder,
  hasError,
  theme = 'emerald',
  language,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [showAllOptions, setShowAllOptions] = useState(true);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const filteredOptions = useMemo(() => {
    if (showAllOptions) return options;
    const q = value.trim().toLowerCase();
    if (!q) return options;
    return options.filter(opt => opt.toLowerCase().includes(q));
  }, [options, value, showAllOptions]);

  const isEmerald = theme === 'emerald';
  const focusRingClass = hasError
    ? 'border-red-400 bg-red-50 focus:ring-red-400'
    : isEmerald
    ? 'border-slate-300 bg-white focus:ring-emerald-500'
    : 'border-slate-300 bg-white focus:ring-red-500';
  const activeOptionBg = isEmerald ? 'bg-emerald-50 text-emerald-950' : 'bg-red-50 text-red-950';
  const badgeColor = isEmerald ? 'text-emerald-700' : 'text-red-700';

  const handleSelectOption = (option: string) => {
    onChange(option);
    setOpen(false);
    setHighlightIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setHighlightIndex(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      if (!open && options.length > 0) {
        setOpen(true);
        setShowAllOptions(true);
        setHighlightIndex(0);
        e.preventDefault();
        return;
      }
      if (filteredOptions.length > 0) {
        e.preventDefault();
        setHighlightIndex(i => Math.min(i + 1, filteredOptions.length - 1));
      }
    } else if (e.key === 'ArrowUp') {
      if (open && filteredOptions.length > 0) {
        e.preventDefault();
        setHighlightIndex(i => Math.max(i - 1, -1));
      }
    } else if (e.key === 'Enter' && open && highlightIndex >= 0 && filteredOptions[highlightIndex]) {
      e.preventDefault();
      handleSelectOption(filteredOptions[highlightIndex]);
    }
  };

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0">
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={value}
          onFocus={() => {
            if (!disabled && options.length > 0) {
              setShowAllOptions(true);
              setHighlightIndex(-1);
              setOpen(true);
            }
          }}
          onChange={e => {
            onChange(e.target.value);
            if (!disabled && options.length > 0) {
              setShowAllOptions(false);
              setHighlightIndex(-1);
              setOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`w-full pl-3 ${value && !disabled ? 'pr-14' : 'pr-9'} py-1.5 rounded-lg text-xs font-semibold border focus:ring-2 focus:outline-none ${focusRingClass}`}
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {value && !disabled && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                if (options.length > 0) {
                  setShowAllOptions(true);
                  setOpen(true);
                }
                inputRef.current?.focus();
              }}
              title={language === 'ta' ? 'அழி' : 'Clear'}
              aria-label={language === 'ta' ? 'அழி' : 'Clear'}
              className="p-1 text-slate-400 hover:text-slate-600 rounded transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (disabled) return;
              setShowAllOptions(true);
              setHighlightIndex(-1);
              setOpen(o => !o);
            }}
            title={
              language === 'ta'
                ? 'முன்பு உள்ளிட்ட இனங்களின் பட்டியல்'
                : 'Choose from previously entered items'
            }
            aria-label={
              language === 'ta'
                ? 'முன்பு உள்ளிட்ட இனங்களின் பட்டியல்'
                : 'Choose from previously entered items'
            }
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition disabled:opacity-40"
          >
            <ChevronDown className={`w-4 h-4 transition ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && !disabled && (
        <div className="absolute left-0 right-0 mt-1 z-40 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <span>
              {language === 'ta'
                ? `முன்பு உள்ளிட்ட இனங்கள் (${options.length})`
                : `Saved Items Across Days (${options.length})`}
            </span>
            {!showAllOptions && value.trim() && (
              <button
                type="button"
                onClick={() => setShowAllOptions(true)}
                className={`font-semibold normal-case hover:underline ${badgeColor}`}
              >
                {language === 'ta' ? 'அனைத்தும் காட்டு' : 'Show all'}
              </button>
            )}
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-slate-50">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt, idx) => {
                const isSelected = value.trim().toLowerCase() === opt.toLowerCase();
                const isHighlighted = idx === highlightIndex;
                return (
                  <button
                    key={opt}
                    type="button"
                    onMouseDown={e => {
                      e.preventDefault();
                      handleSelectOption(opt);
                    }}
                    className={`w-full px-3 py-2 text-left text-xs font-semibold flex items-center justify-between gap-2 transition ${
                      isHighlighted || isSelected
                        ? activeOptionBg
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                    {isSelected && <Check className={`w-3.5 h-3.5 shrink-0 ${badgeColor}`} />}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-2.5 text-[11px] text-slate-500">
                {options.length === 0
                  ? language === 'ta'
                    ? 'இதுவரை சேமித்த இனங்கள் இல்லை. புதிய பெயரை தட்டச்சு செய்து சேமிக்கவும்.'
                    : 'No saved items yet. Type a description and save to reuse it on future days.'
                  : language === 'ta'
                  ? 'புதிய இனம் — சேமித்தவுடன் எல்லா நாட்களின் பட்டியலிலும் சேர்க்கப்படும்.'
                  : 'New custom item — will appear in this dropdown after saving.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

