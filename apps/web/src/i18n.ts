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
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const translated = lookup(catalogs[currentLocale], key) ?? lookup(catalogs.en, key) ?? key;
  return interpolate(translated, vars);
}

export function tStatus(status: string): string {
  return t(`status.${status}`);
}

export function tRole(role: string): string {
  return t(`roles.${role}`);
}

export function tNav(key: string): string {
  return t(`nav.${key}`);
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
    setLocale,
  };
}

initI18n();
