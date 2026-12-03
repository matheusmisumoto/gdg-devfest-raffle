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
    return (
        <>
            {/* Official 4-Color Google Brand Top Stripe */}
            <div className="brand-stripe" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
            </div>

            {/* Branded Top Header with View Switcher & Fullscreen Toggle */}
            <header className="devfest-header">
                <div className="brand-lockup">
                    <div className="gdg-brackets" aria-hidden="true">
                        <span className="bracket-left">&lt;</span>
                        <span className="bracket-slash">/</span>
                        <span className="bracket-right">&gt;</span>
                    </div>
                    <div className="brand-titles">
                        <div className="brand-title-row">
                            <h1 className="brand-name">DevFest</h1>
                            <span className="year-pill">2026</span>
                        </div>
                        <p className="brand-subtitle">Google Developer Groups • Live Event Raffle</p>
                    </div>
                </div>

                <div className="header-controls">
                    {/* View Navigation Switcher */}
                    <nav className="nav-tabs" aria-label="Main navigation">
                        <button
                            type="button"
                            className={`nav-tab ${activeView === 'stage' ? 'active' : ''}`}
                            onClick={() => onSelectView('stage')}
                        >
                            <span>🎯</span>
                            <span>Raffle Stage</span>
                        </button>
                        <button
                            type="button"
                            className={`nav-tab ${activeView === 'settings' ? 'active' : ''}`}
                            onClick={() => onSelectView('settings')}
                        >
                            <span>⚙️</span>
                            <span>Settings</span>
                        </button>
                    </nav>

                    {/* Stage Fullscreen Button (US-1.3) */}
                    <button
                        type="button"
                        className={`fullscreen-btn ${isFullscreen ? 'active' : ''}`}
                        onClick={onToggleFullscreen}
                        title="Toggle Stage Fullscreen Mode (Wails Window Runtime)"
                    >
                        <span>{isFullscreen ? '🗗' : '⛶'}</span>
                        <span>{isFullscreen ? 'Exit Stage' : 'Stage Mode'}</span>
                    </button>
                </div>
            </header>
        </>
    );
}
