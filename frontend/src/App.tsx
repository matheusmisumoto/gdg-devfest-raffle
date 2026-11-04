import { useEffect, useMemo, useState } from 'react';
import {
    BrowserOpenURL,
    WindowFullscreen,
    WindowIsFullscreen,
    WindowUnfullscreen,
} from '../wailsjs/runtime/runtime';
import './App.css';

export type ParticipantStatus = 'participant' | 'winner' | 'absent';

export interface Participant {
    id: string;
    name: string;
    detail?: string;
    status: ParticipantStatus;
    updatedAt: string;
}

type ActiveView = 'stage' | 'settings';

/**
 * DevFest 2026 Raffle App
 * US-1.1: Official GDG DevFest 2026 Brand Identity & Stage Layout Shell
 * US-1.2: View Navigation (Raffle Stage vs. Settings) & Live Status Counters
 * US-1.3: Stage Fullscreen Mode (Window* Runtime) & External Links (BrowserOpenURL)
 */
function App() {
    const [activeView, setActiveView] = useState<ActiveView>('stage');
    const [participants] = useState<Participant[]>([]);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

    // Wails Talk Concept: Querying Native Window State on Mount
    useEffect(() => {
        WindowIsFullscreen()
            .then(setIsFullscreen)
            .catch(() => {
                // Safe fallback when previewing in a standard browser outside Wails
            });
    }, []);

    // Wails Talk Concept: Controlling the Native OS Window from React
    // Uses Wails' built-in Window runtime APIs without writing any custom Go code.
    async function handleToggleFullscreen() {
        try {
            const currentlyFullscreen = await WindowIsFullscreen();
            if (currentlyFullscreen) {
                WindowUnfullscreen();
                setIsFullscreen(false);
            } else {
                WindowFullscreen();
                setIsFullscreen(true);
            }
        } catch {
            // Fallback for standard browser dev mode
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
                setIsFullscreen(true);
            } else {
                await document.exitFullscreen();
                setIsFullscreen(false);
            }
        }
    }

    // Wails Talk Concept: Opening External Links in the OS Default Browser
    // Regular <a href="..."> would navigate the app's WebView; BrowserOpenURL delegates to the OS.
    function handleOpenExternalLink(url: string) {
        try {
            BrowserOpenURL(url);
        } catch {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    }

    // Derive live counts for each participant status
    const counts = useMemo(() => {
        return participants.reduce(
            (acc, p) => {
                if (p.status === 'participant') acc.eligible += 1;
                else if (p.status === 'winner') acc.winners += 1;
                else if (p.status === 'absent') acc.absent += 1;
                return acc;
            },
            { eligible: 0, winners: 0, absent: 0 }
        );
    }, [participants]);

    return (
        <div className="app-shell">
            {/* Official 4-Color Google Brand Top Stripe */}
            <div className="brand-stripe" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
            </div>

            {/* Branded Top Header with Live Counters, View Switcher & Fullscreen Toggle */}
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
                    {/* Live Status Counters */}
                    <div className="status-counters" aria-label="Participant status counts">
                        <div className="counter-pill eligible" title="Eligible participants for the next draw">
                            <span className="counter-dot" />
                            <span>Eligible</span>
                            <span className="counter-value">{counts.eligible}</span>
                        </div>
                        <div className="counter-pill winners" title="Participants who won a raffle round">
                            <span className="counter-dot" />
                            <span>Winners</span>
                            <span className="counter-value">{counts.winners}</span>
                        </div>
                        <div className="counter-pill absent" title="Participants marked absent">
                            <span className="counter-dot" />
                            <span>Absent</span>
                            <span className="counter-value">{counts.absent}</span>
                        </div>
                    </div>

                    {/* View Navigation Switcher */}
                    <nav className="nav-tabs" aria-label="Main navigation">
                        <button
                            type="button"
                            className={`nav-tab ${activeView === 'stage' ? 'active' : ''}`}
                            onClick={() => setActiveView('stage')}
                        >
                            <span>🎯</span>
                            <span>Raffle Stage</span>
                        </button>
                        <button
                            type="button"
                            className={`nav-tab ${activeView === 'settings' ? 'active' : ''}`}
                            onClick={() => setActiveView('settings')}
                        >
                            <span>⚙️</span>
                            <span>Settings</span>
                        </button>
                    </nav>

                    {/* Stage Fullscreen Button (US-1.3) */}
                    <button
                        type="button"
                        className={`fullscreen-btn ${isFullscreen ? 'active' : ''}`}
                        onClick={handleToggleFullscreen}
                        title="Toggle Stage Fullscreen Mode (Wails Window Runtime)"
                    >
                        <span>{isFullscreen ? '🗗' : '⛶'}</span>
                        <span>{isFullscreen ? 'Exit Stage' : 'Stage Mode'}</span>
                    </button>
                </div>
            </header>

            {/* Main Content Area: Switches between Raffle Stage and Settings */}
            <main className="stage-main">
                {activeView === 'stage' ? (
                    <section className="devfest-card" aria-label="Raffle Stage">
                        <div className="card-window-bar">
                            <div className="window-dots" aria-hidden="true">
                                <span className="window-dot blue" />
                                <span className="window-dot red" />
                                <span className="window-dot yellow" />
                                <span className="window-dot green" />
                            </div>
                            <span>raffle_stage.go — DevFest 2026 Edition</span>
                        </div>

                        <div className="card-body">
                            <span className="stage-tag">&lt;RaffleStage eligible={counts.eligible} /&gt;</span>
                            <h2 className="stage-headline">DevFest 2026 Raffle Stage</h2>
                            <p className="stage-description">
                                {counts.eligible === 0
                                    ? 'No eligible participants loaded yet. Open Settings to upload your attendee list and start the raffle!'
                                    : `${counts.eligible} participants are ready in the pool for the next draw.`}
                            </p>

                            {counts.eligible === 0 && (
                                <button
                                    type="button"
                                    className="devfest-btn secondary"
                                    onClick={() => setActiveView('settings')}
                                >
                                    <span>📂</span>
                                    <span>Go to Settings to Upload Participants</span>
                                </button>
                            )}
                        </div>
                    </section>
                ) : (
                    <section className="devfest-card" aria-label="Settings and Participants">
                        <div className="card-window-bar">
                            <div className="window-dots" aria-hidden="true">
                                <span className="window-dot blue" />
                                <span className="window-dot red" />
                                <span className="window-dot yellow" />
                                <span className="window-dot green" />
                            </div>
                            <span>settings_participants.go — Participant Management</span>
                        </div>

                        <div className="card-body">
                            <span className="stage-tag yellow">&lt;Settings total={participants.length} /&gt;</span>
                            <h2 className="stage-headline">Participants &amp; Settings</h2>
                            <p className="stage-description">
                                Upload your DevFest 2026 attendee list (.csv or .txt) and manage participant statuses
                                (participant, winner, or absent).
                            </p>

                            <button
                                type="button"
                                className="devfest-btn primary"
                                onClick={() => setActiveView('stage')}
                            >
                                <span>🎯</span>
                                <span>Back to Raffle Stage</span>
                            </button>
                        </div>
                    </section>
                )}
            </main>

            {/* Branded Footer with External Community Links via Wails BrowserOpenURL (US-1.3) */}
            <footer className="devfest-footer">
                <span>Google Developer Groups • DevFest 2026</span>
                <div className="footer-links">
                    <button
                        type="button"
                        className="footer-link-btn"
                        onClick={() => handleOpenExternalLink('https://developers.google.com/community/devfest')}
                        title="Opens in system default browser via Wails BrowserOpenURL"
                    >
                        <span>🌐</span>
                        <span>GDG DevFest</span>
                        <span>↗</span>
                    </button>
                    <button
                        type="button"
                        className="footer-link-btn"
                        onClick={() => handleOpenExternalLink('https://wails.io')}
                        title="Opens in system default browser via Wails BrowserOpenURL"
                    >
                        <span>⚡</span>
                        <span>Powered by Wails v2</span>
                        <span>↗</span>
                    </button>
                </div>
            </footer>
        </div>
    );
}

export default App;
