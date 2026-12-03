import { BrowserOpenURL } from '../../wailsjs/runtime/runtime';

// Wails Talk Concept: Opening External Links in the OS Default Browser
function openExternalLink(url: string) {
    try {
        BrowserOpenURL(url);
    } catch {
        window.open(url, '_blank', 'noopener,noreferrer');
    }
}

export function Footer() {
    return (
        <footer className="devfest-footer">
            <span>Google Developer Groups • DevFest 2026</span>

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
                    title="Opens in system default browser via Wails BrowserOpenURL"
                >
                    <span>🌐</span>
                    <span>GDG DevFest</span>
                    <span>↗</span>
                </button>
                <button
                    type="button"
                    className="footer-link-btn"
                    onClick={() => openExternalLink('https://wails.io')}
                    title="Opens in system default browser via Wails BrowserOpenURL"
                >
                    <span>⚡</span>
                    <span>Powered by Wails v2</span>
                    <span>↗</span>
                </button>
            </div>
        </footer>
    );
}
