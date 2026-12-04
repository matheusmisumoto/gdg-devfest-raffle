import { Browser } from '@wailsio/runtime';
import { useI18n } from '../i18n';

// Wails Talk Concept: Opening External Links in the OS Default Browser
function openExternalLink(url: string) {
    Browser.OpenURL(url).catch(() => {
        window.open(url, '_blank', 'noopener,noreferrer');
    });
}

export function Footer() {
    const { t } = useI18n();

    return (
        <footer className="devfest-footer">
            <div className="shortcut-hints" aria-label={t.footer.shortcutsAriaLabel}>
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+D</kbd> {t.footer.shortcutDraw}
                </span>
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+O</kbd> {t.footer.shortcutImport}
                </span>
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+,</kbd> {t.footer.shortcutSettings}
                </span>
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+R</kbd> {t.footer.shortcutReset}
                </span>
            </div>

            <div className="footer-links">
                <button
                    type="button"
                    className="footer-link-btn"
                    onClick={() =>
                        openExternalLink('https://developers.google.com/community/devfest')
                    }
                    title={t.footer.externalLinkTitle}
                >
                    <span>🌐</span>
                    <span>GDG DevFest</span>
                    <span>↗</span>
                </button>
                <button
                    type="button"
                    className="footer-link-btn"
                    onClick={() => openExternalLink('https://v3.wails.io')}
                    title={t.footer.externalLinkTitle}
                >
                    <span>⚡</span>
                    <span>{t.footer.poweredByWails}</span>
                    <span>↗</span>
                </button>
            </div>
        </footer>
    );
}
