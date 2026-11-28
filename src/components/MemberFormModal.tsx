import React, { useState, useEffect } from 'react';
import { Language, Member } from '../types';
import { createMember, updateMember } from '../data/db';
import { UserPlus, X, Landmark, Save, AlertCircle } from 'lucide-react';

interface MemberFormModalProps {
  isOpen: boolean;
  societyId: number;
  initialMember?: Member | null;
  prefillQuery?: string;
  language: Language;
  onSaved: (member: Member) => void;
  onClose: () => void;
}

export const MemberFormModal: React.FC<MemberFormModalProps> = ({
  isOpen,
  societyId,
  initialMember,
  prefillQuery,
  language,
  onSaved,
  onClose,
}) => {
  const [memberNo, setMemberNo] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialMember) {
      setMemberNo(initialMember.memberNo || '');
      setName(initialMember.name || '');
      setPhone(initialMember.phone || '');
      setBankName(initialMember.bankName || '');
      setBankAccountNo(initialMember.bankAccountNo || '');
      setIfscCode(initialMember.ifscCode || '');
      setActive(initialMember.active !== false);
    } else {
      const q = (prefillQuery || '').trim();
      const looksLikeCode = /^[A-Za-z]?\d+[A-Za-z0-9-]*$/.test(q);
      setMemberNo(looksLikeCode ? q : '');
      setName(!looksLikeCode ? q : '');
      setPhone('');
      setBankName('');
      setBankAccountNo('');
      setIfscCode('');
      setActive(true);
    }
  }, [isOpen, initialMember, prefillQuery]);

  if (!isOpen) return null;

  const isEdit = Boolean(initialMember?.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const saved = isEdit
        ? await updateMember(initialMember!.id!, {
            memberNo,
            name,
            phone,
            bankName,
            bankAccountNo,
            ifscCode,
            active,
          })
        : await createMember({
            societyId,
            memberNo,
            name,
            phone,
            bankName,
            bankAccountNo,
            ifscCode,
            active,
          });
      onSaved(saved);
    } catch (err: any) {
      setError(err.message || 'Failed to save member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-fadeIn">
        {/* Header */}
        <div className="px-5 py-3.5 bg-cyan-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-cyan-200" />
            <div>
              <h3 className="font-bold text-sm sm:text-base leading-tight">
                {isEdit
                  ? language === 'ta'
                    ? 'உறுப்பினர் விவரத்தைத் திருத்து'
                    : 'Edit Society Member'
                  : language === 'ta'
                  ? 'புதிய பால் உறுப்பினர் சேர்க்க'
                  : 'Add New Society Member'}
              </h3>
              <p className="text-[11px] text-cyan-100">
                {language === 'ta'
                  ? 'உறுப்பினர் எண், பெயர் மற்றும் வங்கி விவரங்கள்'
                  : 'Member No, Name & optional Bank Payment details'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-cyan-700 text-cyan-100 hover:text-white transition"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {language === 'ta' ? 'உறுப்பினர் எண் *' : 'Member No *'}
              </label>
              <input
                type="text"
                required
                autoFocus
                value={memberNo}
                onChange={e => setMemberNo(e.target.value)}
                placeholder="e.g. 001"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold text-sm focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {language === 'ta' ? 'உறுப்பினர் பெயர் *' : 'Member Name *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={language === 'ta' ? 'எ.கா. முத்துக்குமார்' : 'e.g. Muthukumar S'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold text-sm focus:ring-2 focus:ring-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Bank Details Section */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Landmark className="w-4 h-4 text-emerald-600" />
              <span>
                {language === 'ta'
                  ? 'வங்கி & தொடர்பு விவரம் (வங்கி பட்டுவாடாவிற்கு)'
                  : 'Bank & Contact Details (For Bank Payout PDF)'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === 'ta' ? 'வங்கி பெயர்' : 'Bank Name'}
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={e => setBankName(e.target.value)}
                  placeholder="e.g. SBI / Indian Bank"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === 'ta' ? 'தொலைபேசி' : 'Phone'}
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {language === 'ta' ? 'கணக்கு எண்' : 'Bank A/C No'}
                </label>
                <input
                  type="text"
                  value={bankAccountNo}
                  onChange={e => setBankAccountNo(e.target.value)}
                  placeholder="Account Number"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  IFSC Code
                </label>
                <input
                  type="text"
                  value={ifscCode}
                  onChange={e => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="e.g. SBIN0001234"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono uppercase focus:ring-2 focus:ring-cyan-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {isEdit && (
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={e => setActive(e.target.checked)}
                className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
              />
              <span>
                {language === 'ta' ? 'செயலில் உள்ள உறுப்பினர் (Active Member)' : 'Active Member'}
              </span>
            </label>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              {language === 'ta' ? 'ரத்து செய்' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? language === 'ta'
                    ? 'சேமிக்கிறது...'
                    : 'Saving...'
                  : language === 'ta'
                  ? 'உறுப்பினரைச் சேமி'
                  : 'Save Member'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

