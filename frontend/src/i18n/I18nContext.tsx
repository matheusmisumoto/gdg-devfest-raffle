import { Events } from '@wailsio/runtime';
import {
    ReactNode,
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';
import { InitLocale, SetLocale } from '../../bindings/devfest-raffle-app/app';
import { en } from './en';
import { ptBR } from './pt-BR';
import { Locale, Translations } from './types';

const STORAGE_KEY = 'devfest-raffle:locale';

const DICTIONARIES: Record<Locale, Translations> = {
    en,
    'pt-BR': ptBR,
};

export function normalizeLocale(raw?: string | null): Locale {
    if (!raw) return 'en';
    const cleaned = raw.trim().toLowerCase().replace(/_/g, '-');
    if (cleaned === 'pt' || cleaned.startsWith('pt-')) {
        return 'pt-BR';
    }
    return 'en';
}

function readStoredLocale(): Locale | null {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return null;
        return normalizeLocale(raw);
    } catch {
        return null;
    }
}

function writeStoredLocale(locale: Locale): void {
    try {
        window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
        // Ignore storage errors in restricted environments
    }
}

function detectBrowserLocale(): string {
    if (typeof navigator === 'undefined') {
        return 'en';
    }
    if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
        for (const candidate of navigator.languages) {
            const lower = candidate.trim().toLowerCase();
            if (lower.startsWith('pt') || lower.startsWith('en')) {
                return candidate;
            }
        }
        return navigator.languages[0];
    }
    return navigator.language || 'en';
}

function resolveInitialClientLocale(): { locale: Locale; preferredHint: string } {
    const stored = readStoredLocale();
    if (stored) {
        return { locale: stored, preferredHint: stored };
    }
    const browserHint = detectBrowserLocale();
    return { locale: normalizeLocale(browserHint), preferredHint: browserHint };
}

interface I18nContextValue {
    locale: Locale;
    setLocale: (next: Locale) => void;
    t: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
    const initial = useMemo(() => resolveInitialClientLocale(), []);
    const [locale, setLocaleState] = useState<Locale>(initial.locale);

    const t = DICTIONARIES[locale];

    // Keep <html lang> and document.title synced with active locale
    useEffect(() => {
        document.documentElement.lang = locale;
        document.title = t.meta.documentTitle;
    }, [locale, t]);

    // Sync initial locale with Go backend (settings.json) and listen for native menu changes
    useEffect(() => {
        InitLocale(initial.preferredHint)
            .then((resolved) => {
                const normalized = normalizeLocale(resolved);
                setLocaleState(normalized);
                writeStoredLocale(normalized);
            })
            .catch(() => {
                // Safe fallback outside Wails runtime (browser/server preview)
            });

        let unsubscribe: (() => void) | null = null;
        try {
            unsubscribe = Events.On('locale:changed', (ev) => {
                const normalized = normalizeLocale(ev.data);
                setLocaleState(normalized);
                writeStoredLocale(normalized);
            });
        } catch {
            // Safe fallback outside Wails runtime
        }

        return () => {
            unsubscribe?.();
        };
    }, [initial.preferredHint]);

    const setLocale = useCallback((next: Locale) => {
        const normalized = normalizeLocale(next);
        setLocaleState(normalized);
        writeStoredLocale(normalized);
        SetLocale(normalized).catch(() => {
            // Safe fallback outside Wails runtime
        });
    }, []);

    const value = useMemo<I18nContextValue>(
        () => ({
            locale,
            setLocale,
            t,
        }),
        [locale, setLocale, t]
    );

    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
    const ctx = useContext(I18nContext);
    if (!ctx) {
        throw new Error('useI18n must be used within an I18nProvider');
    }
    return ctx;
}
