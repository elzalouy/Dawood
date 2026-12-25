import { useSyncExternalStore } from 'react';
import ar from './locales/ar.json';
import en from './locales/en.json';

export type Locale = 'en' | 'ar';
export type Direction = 'ltr' | 'rtl';

const STORAGE_KEY = 'dawood.locale';
const DEFAULT_LOCALE: Locale = 'en';

const catalogs: Record<Locale, unknown> = { en, ar };

type Listener = () => void;

const listeners = new Set<Listener>();

let currentLocale: Locale = readStoredLocale();

function isLocale(value: string | null): value is Locale {
  return value === 'en' || value === 'ar';
}

function readStoredLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Ignore private-mode storage errors and keep the default.
  }
  return DEFAULT_LOCALE;
}

function lookup(catalog: unknown, key: string): string | undefined {
  const parts = key.split('.');
  let node: unknown = catalog;
  for (const part of parts) {
    if (!node || typeof node !== 'object' || !(part in node)) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) =>
    vars[name] === undefined ? `{${name}}` : String(vars[name]),
  );
}

function translateKey(key: string, vars?: Record<string, string | number>): string | undefined {
  const translated = lookup(catalogs[currentLocale], key) ?? lookup(catalogs.en, key);
  return translated === undefined ? undefined : interpolate(translated, vars);
}

function translateErrorMessage(message: string): string | undefined {
  const current = catalogs[currentLocale] as { errors?: { messages?: Record<string, string> } };
  const fallback = catalogs.en as { errors?: { messages?: Record<string, string> } };
  return current.errors?.messages?.[message] ?? fallback.errors?.messages?.[message];
}

export function getLocale(): Locale {
  return currentLocale;
}

export function getDirection(locale: Locale = currentLocale): Direction {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function applyDocumentLocale(locale: Locale = currentLocale) {
  if (typeof document === 'undefined') return;
  const dir = getDirection(locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  document.documentElement.setAttribute('dir', dir);
  document.body?.setAttribute('dir', dir);
  const title = translateKey('app.title');
  if (title) document.title = title;
}

export function t(key: string, vars?: Record<string, string | number>): string {
  return translateKey(key, vars) ?? key;
}

export function tStatus(status: string): string {
  return translateKey(`status.${status}`) ?? status.replaceAll('_', ' ');
}

export function tRole(role: string): string {
  return translateKey(`roles.${role}`) ?? role;
}

export function tNav(key: string): string {
  return t(`nav.${key}`);
}

export function tError(err: unknown, fallbackKey = 'common.actionFailed'): string {
  const message = err instanceof Error ? err.message : '';
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : undefined;

  if (message) {
    const byMessage = translateErrorMessage(message);
    if (byMessage) return byMessage;

    const leadMove = message.match(/^Cannot move lead from ([A-Z_]+) to ([A-Z_]+)$/);
    if (leadMove) return t('errors.leadMove', { from: tStatus(leadMove[1]), to: tStatus(leadMove[2]) });

    const workerMove = message.match(/^Worker cannot move ([A-Z_]+) to ([A-Z_]+)$/);
    if (workerMove) return t('errors.workerMove', { from: tStatus(workerMove[1]), to: tStatus(workerMove[2]) });

    if (/must be an email/i.test(message)) return t('errors.invalidEmail');
    if (/must be longer than or equal to 8/i.test(message)) return t('errors.passwordMin');
    if (/should not exist/i.test(message)) return t('errors.unexpectedField');
    if (/must be a string|should not be empty|must be a UUID/i.test(message)) return t('errors.invalidField');

    const requestFailed = message.match(/^Request failed \((\d+)\)$/);
    if (requestFailed) return t('common.requestFailed', { status: requestFailed[1] });
    const downloadFailed = message.match(/^Download failed \((\d+)\)$/);
    if (downloadFailed) return t('common.downloadFailed');
  }

  if (code === 'UNAUTHENTICATED' && message === 'Invalid session') return t('errors.INVALID_SESSION');
  if (code === 'FORBIDDEN' && message === 'Role is not allowed') return t('errors.ROLE_NOT_ALLOWED');

  if (code) {
    const byCode = translateKey(`errors.${code}`);
    if (byCode) return byCode;
  }

  return message || t(fallbackKey);
}

export function setLocale(locale: Locale) {
  if (!isLocale(locale) || locale === currentLocale) {
    applyDocumentLocale(locale);
    return;
  }
  currentLocale = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Keep the in-memory locale even if storage is blocked.
  }
  applyDocumentLocale(locale);
  listeners.forEach((listener) => listener());
}

export function subscribeLocale(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initI18n() {
  currentLocale = readStoredLocale();
  applyDocumentLocale(currentLocale);
}

export function useI18n() {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, () => DEFAULT_LOCALE);
  return {
    locale,
    dir: getDirection(locale),
    t,
    tStatus,
    tRole,
    tNav,
    tError,
    setLocale,
  };
}

initI18n();
