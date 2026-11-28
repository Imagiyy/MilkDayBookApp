import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Language, Member } from '../types';
import { Search, ChevronDown, UserPlus, Check } from 'lucide-react';

interface MemberSelectProps {
  members: Member[];
  selectedMemberId?: number;
  selectedMemberNo: string;
  selectedMemberName: string;
  disabled?: boolean;
  language: Language;
  onSelect: (member: Member) => void;
  onRequestAddNew: (searchQuery: string) => void;
}

export const MemberSelect: React.FC<MemberSelectProps> = ({
  members,
  selectedMemberId,
  selectedMemberNo,
  selectedMemberName,
  disabled,
  language,
  onSelect,
  onRequestAddNew,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click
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

  // Auto-focus search input when opening
  useEffect(() => {
    if (open) {
      setQuery('');
      setHighlightIndex(0);
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = members.filter(m => m.active || m.id === selectedMemberId);
    if (!q) return list;
    return list.filter(
      m =>
        m.memberNo.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        (m.phone && m.phone.toLowerCase().includes(q)) ||
        (m.bankAccountNo && m.bankAccountNo.toLowerCase().includes(q))
    );
  }, [members, query, selectedMemberId]);

  const hasSelection = Boolean(selectedMemberNo || selectedMemberName);

  const handleSelectMember = (member: Member) => {
    onSelect(member);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex(i => Math.min(i + 1, Math.max(0, filteredMembers.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex(i => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredMembers[highlightIndex]) {
        handleSelectMember(filteredMembers[highlightIndex]);
      } else {
        setOpen(false);
        onRequestAddNew(query);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(o => !o)}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left text-xs transition ${
          hasSelection
            ? 'border-cyan-300 bg-white text-slate-800 hover:border-cyan-400'
            : 'border-slate-300 bg-white text-slate-400 hover:border-cyan-400'
        } disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-cyan-500`}
        title={
          language === 'ta'
            ? 'பெயர் அல்லது உறுப்பினர் எண் மூலம் தேடவும்'
            : 'Search or select member by No. or Name'
        }
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {hasSelection ? (
            <>
              <span className="font-mono font-bold text-[11px] bg-cyan-100 text-cyan-900 px-1.5 py-0.5 rounded shrink-0">
                {selectedMemberNo}
              </span>
              <span className="font-semibold text-slate-800 truncate">{selectedMemberName}</span>
            </>
          ) : (
            <>
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">
                {language === 'ta'
                  ? 'உறுப்பினர் எண் / பெயர் தேடுக...'
                  : 'Select / Search Member (No. or Name)...'}
              </span>
            </>
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && !disabled && (
        <div className="absolute left-0 right-0 mt-1 z-40 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden min-w-[240px]">
          {/* Search input */}
          <div className="p-2 border-b border-slate-100 bg-slate-50 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={e => {
                setQuery(e.target.value);
                setHighlightIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                language === 'ta'
                  ? 'எண் அல்லது பெயர் தட்டச்சு செய்க...'
                  : 'Type Member No or Name...'
              }
              className="w-full text-xs bg-transparent text-slate-800 placeholder:text-slate-400 focus:outline-none font-medium"
            />
          </div>

          {/* Options List */}
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-50">
            {filteredMembers.length > 0 ? (
              filteredMembers.map((m, idx) => {
                const isSelected =
                  (selectedMemberId && m.id === selectedMemberId) ||
                  (selectedMemberNo && m.memberNo.toLowerCase() === selectedMemberNo.toLowerCase());
                const isHighlighted = idx === highlightIndex;

                return (
                  <button
                    key={m.id ?? m.memberNo}
                    type="button"
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => handleSelectMember(m)}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition ${
                      isHighlighted ? 'bg-cyan-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-[11px] bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded shrink-0">
                        {m.memberNo}
                      </span>
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-800 block truncate">{m.name}</span>
                        {m.bankAccountNo && (
                          <span className="text-[10px] text-slate-400 font-mono block truncate">
                            {m.bankName ? `${m.bankName} · ` : ''}A/C {m.bankAccountNo}
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-cyan-700 shrink-0" />}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-3 text-center text-xs text-slate-500">
                {members.length === 0
                  ? language === 'ta'
                    ? 'இன்னும் உறுப்பினர்கள் சேர்க்கப்படவில்லை.'
                    : 'No society members added yet.'
                  : language === 'ta'
                  ? 'பொருந்தும் உறுப்பினர் இல்லை.'
                  : 'No matching member found.'}
              </div>
            )}
          </div>

          {/* Inline Add New Member Action */}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onRequestAddNew(query);
            }}
            className="w-full px-3 py-2 bg-cyan-50 hover:bg-cyan-100 border-t border-cyan-200 text-cyan-800 font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>
              {query.trim()
                ? `${language === 'ta' ? '+ புதிய உறுப்பினர் சேர்க்க' : '+ Add New Member'}: "${query.trim()}"`
                : language === 'ta'
                ? '+ புதிய உறுப்பினர் சேர்க்க'
                : '+ Add New Member'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

