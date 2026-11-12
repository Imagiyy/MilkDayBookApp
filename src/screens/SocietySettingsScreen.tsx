import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { SocietySettings } from '../types';
import { Settings, Save, Shield, Building2, UserCheck, Phone } from 'lucide-react';
import { SocietyModal } from '../components/SocietyModal';

export const SocietySettingsScreen: React.FC = () => {
  const {
    t,
    language,
    currentSociety,
    societySettings,
    updateSocietySettings,
  } = useApp();

  const [isSocietyModalOpen, setIsSocietyModalOpen] = useState(false);
  const [formData, setFormData] = useState<SocietySettings>({
    societyNameTa: '',
    societyNameEn: '',
    registrationNumber: '',
    addressTa: '',
    addressEn: '',
    presidentName: '',
    secretaryName: '',
    contactNumber: '',
    usePin: false,
    appPin: '',
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (societySettings) {
      setFormData(societySettings);
    }
  }, [societySettings]);

  const handleChange = (field: keyof SocietySettings, val: any) => {
    setFormData(prev => ({ ...prev, [field]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSocietySettings(formData);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-3 sm:p-4 pb-24">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Top Banner */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                {t('settingsTitle')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize society credentials printed on day book reports and annual balance sheets.
              </p>
            </div>
          </div>
        </div>

        {/* Active Society Card & Switcher */}
        <div className="bg-emerald-50/80 rounded-2xl border border-emerald-300 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
              {t('currentSociety')}
            </span>
            <h3 className="font-bold text-base text-emerald-950 mt-0.5">
              {language === 'ta'
                ? (currentSociety?.societyNameTa || currentSociety?.societyNameEn)
                : (currentSociety?.societyNameEn || currentSociety?.societyNameTa)}
            </h3>
            {currentSociety?.registrationNumber && (
              <span className="text-xs text-emerald-700 block mt-0.5 font-mono">
                Reg: {currentSociety.registrationNumber}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsSocietyModalOpen(true)}
            className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition shrink-0"
          >
            <Building2 className="w-4 h-4" />
            <span>{t('switchSociety')} / {t('addSociety')}</span>
          </button>
        </div>

        {/* Society Details Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <Building2 className="w-5 h-5 text-emerald-600" />
            Society Identification
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('societyNameTa')} *
              </label>
              <input
                type="text"
                value={formData.societyNameTa}
                onChange={e => handleChange('societyNameTa', e.target.value)}
                placeholder="எ.கா. பால் உற்பத்தியாளர்கள் கூட்டுறவு சங்கம்"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('societyNameEn')} *
              </label>
              <input
                type="text"
                value={formData.societyNameEn}
                onChange={e => handleChange('societyNameEn', e.target.value)}
                placeholder="e.g. Milk Producers Co-op Society Ltd"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('regNo')}
              </label>
              <input
                type="text"
                value={formData.registrationNumber}
                onChange={e => handleChange('registrationNumber', e.target.value)}
                placeholder="e.g. MPCS / TN / 1234"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('contactNumber')}
              </label>
              <input
                type="text"
                value={formData.contactNumber}
                onChange={e => handleChange('contactNumber', e.target.value)}
                placeholder="e.g. +91 98765 43210"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('societyAddress')} (Tamil)
              </label>
              <textarea
                rows={2}
                value={formData.addressTa}
                onChange={e => handleChange('addressTa', e.target.value)}
                placeholder="சங்க முகவரி"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('societyAddress')} (English)
              </label>
              <textarea
                rows={2}
                value={formData.addressEn}
                onChange={e => handleChange('addressEn', e.target.value)}
                placeholder="Society address in English"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Office Bearers Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <UserCheck className="w-5 h-5 text-emerald-600" />
            Office Bearers Signatories
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('secretaryName')}
              </label>
              <input
                type="text"
                value={formData.secretaryName}
                onChange={e => handleChange('secretaryName', e.target.value)}
                placeholder="Secretary Name"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('presidentName')}
              </label>
              <input
                type="text"
                value={formData.presidentName}
                onChange={e => handleChange('presidentName', e.target.value)}
                placeholder="President Name"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Security PIN Section */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-base text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
            <Shield className="w-5 h-5 text-emerald-600" />
            Security & Authentication
          </h3>

          <div className="flex items-center justify-between">
            <div>
              <span className="text-sm font-semibold text-slate-800 block">
                {t('enablePin')}
              </span>
              <span className="text-xs text-slate-500">
                Optional passkey before editing day records.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.usePin}
                onChange={e => handleChange('usePin', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>

          {formData.usePin && (
            <div className="max-w-xs">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t('securityPin')} (4 Digits)
              </label>
              <input
                type="password"
                maxLength={4}
                value={formData.appPin || ''}
                onChange={e => handleChange('appPin', e.target.value)}
                placeholder="••••"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-center tracking-widest font-mono text-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl shadow-md shadow-emerald-200 transition active:scale-95 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? t('saving') : t('saveSettings')}</span>
          </button>
        </div>
      </form>

      <footer className="mt-6 pb-2 text-center text-xs text-slate-500">
        <a
          href="https://github.com/Imagiyy"
          target="_blank"
          rel="noopener noreferrer"
          className="transition-colors hover:text-emerald-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
        >
          Created by Imagiyy
        </a>
      </footer>

      <SocietyModal
        isOpen={isSocietyModalOpen}
        onClose={() => setIsSocietyModalOpen(false)}
      />
    </div>
  );
};

