import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
    GetParticipants,
    GetStoragePath,
    ImportParticipants,
    UploadParticipantsFromFile,
} from '../wailsjs/go/main/App';
import { main } from '../wailsjs/go/models';
import {
    BrowserOpenURL,
    EventsOn,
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

interface FeedbackNotice {
    type: 'success' | 'error';
    message: string;
}

function normalizeParticipants(list: main.Participant[] | null | undefined): Participant[] {
    if (!Array.isArray(list)) return [];
    return list.map((p) => ({
        id: p.id,
        name: p.name,
        detail: p.detail,
        status: (p.status as ParticipantStatus) || 'participant',
        updatedAt: p.updatedAt,
    }));
}

/**
 * DevFest 2026 Raffle App
 * US-1.1: Official GDG DevFest 2026 Brand Identity & Stage Layout Shell
 * US-1.2: View Navigation (Raffle Stage vs. Settings) & Live Status Counters
 * US-1.3: Stage Fullscreen Mode (Window* Runtime) & External Links (BrowserOpenURL)
 * US-2.1: Upload Participants via Native File Picker or Drag-and-Drop (.csv / .txt)
 */
function App() {
    const [activeView, setActiveView] = useState<ActiveView>('stage');
    const [participants, setParticipants] = useState<Participant[]>([]);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

    // US-2.1 & US-2.2 Upload and Persistence state
    const [replaceOnImport, setReplaceOnImport] = useState<boolean>(false);
    const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
    const [isUploading, setIsUploading] = useState<boolean>(false);
    const [storagePath, setStoragePath] = useState<string>('');
    const [feedback, setFeedback] = useState<FeedbackNotice | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    // Load initial participants & storage path from Go backend & subscribe to Wails "raffle:updated" event
    useEffect(() => {
        WindowIsFullscreen()
            .then(setIsFullscreen)
            .catch(() => {});

        GetParticipants()
            .then((list) => setParticipants(normalizeParticipants(list)))
            .catch(() => {});

        GetStoragePath()
            .then(setStoragePath)
            .catch(() => {});

        // Wails Talk Concept: Subscribing to Go Backend Events via EventsOn
        let unsubscribe: (() => void) | undefined;
        try {
            unsubscribe = EventsOn('raffle:updated', (updated: main.Participant[]) => {
                setParticipants(normalizeParticipants(updated));
            });
        } catch {
            // Safe fallback outside Wails runtime
        }

        return () => {
            if (unsubscribe) unsubscribe();
        };
    }, []);

    // Wails Talk Concept: Controlling the Native OS Window from React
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
    function handleOpenExternalLink(url: string) {
        try {
            BrowserOpenURL(url);
        } catch {
            window.open(url, '_blank', 'noopener,noreferrer');
        }
    }

    // US-2.1: Native OS File Picker Upload (Calls Go's UploadParticipantsFromFile -> runtime.OpenFileDialog)
    async function handleNativeFileUpload() {
        setFeedback(null);
        setIsUploading(true);
        try {
            const beforeCount = participants.length;
            const updated = await UploadParticipantsFromFile(replaceOnImport);
            const normalized = normalizeParticipants(updated);
            setParticipants(normalized);

            if (normalized.length !== beforeCount || replaceOnImport) {
                setFeedback({
                    type: 'success',
                    message: replaceOnImport
                        ? `Replaced list with ${normalized.length} participants from native file picker.`
                        : `Loaded participant list (${normalized.length} total participants).`,
                });
            }
        } catch (err) {
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        } finally {
            setIsUploading(false);
        }
    }

    // US-2.1: Browser File Input / Drag-and-Drop Upload (Calls Go's ImportParticipants)
    async function importFileObject(file: File) {
        setFeedback(null);
        setIsUploading(true);
        try {
            const text = await file.text();
            const updated = await ImportParticipants(text, replaceOnImport);
            const normalized = normalizeParticipants(updated);
            setParticipants(normalized);
            setFeedback({
                type: 'success',
                message: `Successfully imported "${file.name}" (${normalized.length} total participants).`,
            });
        } catch (err) {
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    }

    function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (file) {
            void importFileObject(file);
        }
    }

    function handleDragOver(e: DragEvent<HTMLDivElement>) {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingFile(true);
    }

    function handleDragLeave(e: DragEvent<HTMLDivElement>) {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingFile(false);
    }

    function handleDrop(e: DragEvent<HTMLDivElement>) {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) {
            void importFileObject(file);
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
                                    : `${counts.eligible} eligible participants are ready in the pool for the next draw.`}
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

                            <div className="settings-layout">
                                {feedback && (
                                    <div className={`feedback-banner ${feedback.type}`} role="status">
                                        <span>
                                            {feedback.type === 'success' ? '✅ ' : '⚠️ '}
                                            {feedback.message}
                                        </span>
                                        <button
                                            type="button"
                                            className="banner-dismiss"
                                            onClick={() => setFeedback(null)}
                                        >
                                            Dismiss
                                        </button>
                                    </div>
                                )}

                                {/* US-2.1: Upload Participants Panel */}
                                <div className="upload-panel">
                                    <div className="upload-header-row">
                                        <h3 className="upload-title">
                                            <span>📥</span>
                                            <span>Upload Participant List (.csv or .txt)</span>
                                        </h3>

                                        <div className="import-mode-toggle" role="group" aria-label="Import mode">
                                            <button
                                                type="button"
                                                className={`mode-btn ${!replaceOnImport ? 'active' : ''}`}
                                                onClick={() => setReplaceOnImport(false)}
                                            >
                                                + Append to List
                                            </button>
                                            <button
                                                type="button"
                                                className={`mode-btn ${replaceOnImport ? 'active' : ''}`}
                                                onClick={() => setReplaceOnImport(true)}
                                            >
                                                ↻ Replace List
                                            </button>
                                        </div>
                                    </div>

                                    <div className="upload-actions-grid">
                                        {/* Option 1: Wails Native OS File Dialog */}
                                        <div className="native-picker-box">
                                            <div>
                                                <span className="box-badge">Wails runtime.OpenFileDialog</span>
                                                <h4 className="box-heading">Native OS File Picker</h4>
                                                <p className="box-text">
                                                    Opens the native macOS/Windows/Linux file dialog directly from Go and reads
                                                    your attendee file from disk.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                className="devfest-btn primary"
                                                onClick={handleNativeFileUpload}
                                                disabled={isUploading}
                                            >
                                                <span>🗂️</span>
                                                <span>
                                                    {isUploading
                                                        ? 'Importing...'
                                                        : 'Choose .CSV / .TXT via Native Dialog'}
                                                </span>
                                            </button>
                                        </div>

                                        {/* Option 2: Drag & Drop or Browser File Input */}
                                        <div
                                            className={`dropzone-box ${isDraggingFile ? 'dragging' : ''}`}
                                            onDragOver={handleDragOver}
                                            onDragLeave={handleDragLeave}
                                            onDrop={handleDrop}
                                            onClick={() => fileInputRef.current?.click()}
                                            role="button"
                                            tabIndex={0}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                    e.preventDefault();
                                                    fileInputRef.current?.click();
                                                }
                                            }}
                                        >
                                            <span className="box-badge green">Drag &amp; Drop / Browse</span>
                                            <h4 className="box-heading">Drop .CSV or .TXT File Here</h4>
                                            <p className="box-text">
                                                Or click to browse from your computer. New entries default to{' '}
                                                <strong>participant</strong> status.
                                            </p>
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept=".csv,.txt,text/csv,text/plain"
                                                className="hidden-file-input"
                                                onChange={handleFileInputChange}
                                            />
                                        </div>
                                    </div>

                                    <div className="format-hint">
                                        <span>
                                            <strong>Supported formats:</strong> One name per line (<code>.txt</code>) or{' '}
                                            <code>Name, Track / Role</code> columns (<code>.csv</code>).
                                        </span>
                                        <span>
                                            Currently loaded: <strong>{participants.length}</strong> participants
                                        </span>
                                    </div>

                                    {storagePath && (
                                        <div className="persistence-bar" title="Automatic local JSON persistence via Go os.UserConfigDir()">
                                            <span>💾 Auto-saved locally to disk:</span>
                                            <code className="persistence-path">{storagePath}</code>
                                        </div>
                                    )}
                                </div>
                            </div>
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
