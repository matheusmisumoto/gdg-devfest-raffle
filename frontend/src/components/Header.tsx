import devfestMark from '../assets/devfest-mark.svg';
import { useI18n } from '../i18n';
import { ActiveView } from '../types';

interface HeaderProps {
    activeView: ActiveView;
    onSelectView: (view: ActiveView) => void;
    isFullscreen: boolean;
    onToggleFullscreen: () => void;
}

export function Header({
    activeView,
    onSelectView,
    isFullscreen,
    onToggleFullscreen,
}: HeaderProps) {
    const { t } = useI18n();

    return (
        <>
            {/* Official 4-Color Google Brand Top Stripe */}
            <div className="brand-stripe" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
            </div>

            {/* Branded Top Header with Official DevFest Logo, View Switcher & Fullscreen Toggle */}
            <header className="devfest-header">
                <div className="brand-lockup">
                    <img
                        src={devfestMark}
                        alt=""
                        aria-hidden="true"
                        className="devfest-logo-mark"
                    />
                    <div className="brand-titles">
                        <div className="brand-title-row">
                            <h1 className="brand-name">DevFest</h1>
                        </div>
                        <p className="brand-subtitle">{t.header.brandSubtitle}</p>
                    </div>
                </div>

                <div className="header-controls">
                    {/* View Navigation Switcher */}
                    <nav className="nav-tabs" aria-label={t.header.navAriaLabel}>
                        <button
                            type="button"
                            className={`nav-tab ${activeView === 'stage' ? 'active' : ''}`}
                            onClick={() => onSelectView('stage')}
                        >
                            <span>🎯</span>
                            <span>{t.header.navStage}</span>
                        </button>
                        <button
                            type="button"
                            className={`nav-tab ${activeView === 'settings' ? 'active' : ''}`}
                            onClick={() => onSelectView('settings')}
                        >
                            <span>⚙️</span>
                            <span>{t.header.navSettings}</span>
                        </button>
                    </nav>

                    {/* Stage Fullscreen Button (US-1.3) */}
                    <button
                        type="button"
                        className={`fullscreen-btn ${isFullscreen ? 'active' : ''}`}
                        onClick={onToggleFullscreen}
                        title={t.header.fullscreenTitle}
                    >
                        <span>{isFullscreen ? '🗗' : '⛶'}</span>
                        <span>{isFullscreen ? t.header.exitStage : t.header.stageMode}</span>
                    </button>
                </div>
            </header>
        </>
    );
}
