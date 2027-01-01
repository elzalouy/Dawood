import { useI18n, type Locale } from './i18n';

const OPTIONS: { locale: Locale; labelKey: 'language.english' | 'language.arabic' }[] = [
  { locale: 'en', labelKey: 'language.english' },
  { locale: 'ar', labelKey: 'language.arabic' },
];

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('language.switch')}
      style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}
    >
      {OPTIONS.map((option) => {
        const selected = locale === option.locale;
        return (
          <button
            key={option.locale}
            type="button"
            aria-pressed={selected}
            aria-label={option.locale === 'ar' ? t('language.switchToArabic') : t('language.switchToEnglish')}
            onClick={() => setLocale(option.locale)}
            style={{
              border: selected ? '1px solid currentColor' : '1px solid transparent',
              background: 'transparent',
              color: 'inherit',
              cursor: 'pointer',
              padding: '0.5rem 0.65rem',
              minHeight: '2.75rem',
              font: 'inherit',
              fontWeight: selected ? 600 : 400,
            }}
          >
            {t(option.labelKey)}
          </button>
        );
      })}
    </div>
  );
}

export default LanguageSwitcher;
