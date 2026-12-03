import { Browser } from '@wailsio/runtime';

// Wails Talk Concept: Opening External Links in the OS Default Browser
function openExternalLink(url: string) {
    Browser.OpenURL(url).catch(() => {
        window.open(url, '_blank', 'noopener,noreferrer');
    });
}

export function Footer() {
    return (
        <footer className="devfest-footer">
            <div className="shortcut-hints" aria-label="Native menu keyboard shortcuts">
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+D</kbd> Draw
                </span>
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+O</kbd> Import
                </span>
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+,</kbd> Settings
                </span>
                <span className="shortcut-chip">
                    <kbd>⌘/Ctrl+R</kbd> Reset
                </span>
            </div>

            <div className="footer-links">
                <button
                    type="button"
                    className="footer-link-btn"
                    onClick={() => openExternalLink('https://developers.google.com/community/devfest')}
                    title="Opens in system default browser via Wails Browser.OpenURL"
                >
                    <span>🌐</span>
                    <span>GDG DevFest</span>
                    <span>↗</span>
                </button>
                <button
                    type="button"
                    className="footer-link-btn"
                    onClick={() => openExternalLink('https://v3.wails.io')}
                    title="Opens in system default browser via Wails Browser.OpenURL"
                >
                    <span>⚡</span>
                    <span>Powered by Wails v3</span>
                    <span>↗</span>
                </button>
            </div>
        </footer>
    );
}
