import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
    ClearParticipants,
    DrawWinner,
    GetParticipants,
    GetStoragePath,
    ImportParticipants,
    MarkAsAbsent,
    ResetStatuses,
    UpdateParticipantStatus,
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
    status: ParticipantStatus;
    updatedAt: string;
}

type ActiveView = 'stage' | 'settings';
type StatusFilter = 'all' | ParticipantStatus;

interface FeedbackNotice {
    type: 'success' | 'error';
    message: string;
}

function normalizeParticipants(list: main.Participant[] | null | undefined): Participant[] {
    if (!Array.isArray(list)) return [];
    return list.map((p) => ({
        id: p.id,
        name: p.name,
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

    // US-3.1 Search & Status Filter state
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

    // US-4.1 Name Randomizer Stage state
    const [isDrawing, setIsDrawing] = useState<boolean>(false);
    const [rollingParticipant, setRollingParticipant] = useState<Participant | null>(null);
    const [currentWinnerId, setCurrentWinnerId] = useState<string | null>(null);
    const [pendingWinnerId, setPendingWinnerId] = useState<string | null>(null);
    const [roundHistoryIds, setRoundHistoryIds] = useState<string[]>([]);
    const isDrawingRef = useRef<boolean>(false);
    const pendingParticipantsRef = useRef<Participant[] | null>(null);
    const drawTimersRef = useRef<number[]>([]);
    const fullscreenSyncTimersRef = useRef<number[]>([]);
    const fullscreenTransitionUntilRef = useRef<number>(0);
    const menuActionsRef = useRef<{
        drawWinner: () => void;
        importFile: () => void;
        resetStatuses: () => void;
        toggleFullscreen: () => void;
    }>({
        drawWinner: () => {},
        importFile: () => {},
        resetStatuses: () => {},
        toggleFullscreen: () => {},
    });

    async function syncFullscreenState() {
        try {
            const currentlyFullscreen = await WindowIsFullscreen();
            setIsFullscreen(currentlyFullscreen);
        } catch {
            setIsFullscreen(Boolean(document.fullscreenElement));
        }
    }

    function scheduleFullscreenSync(delays: number[]) {
        fullscreenSyncTimersRef.current.forEach((id) => window.clearTimeout(id));
        fullscreenSyncTimersRef.current = delays.map((delay) =>
            window.setTimeout(() => {
                void syncFullscreenState();
            }, delay)
        );
    }

    // Load initial participants & storage path from Go backend & subscribe to Wails events
    useEffect(() => {
        void syncFullscreenState();

        // Keep fullscreen state synced when exiting/entering fullscreen via OS controls (Esc, green traffic-light button, Ctrl+Cmd+F)
        const handleResize = () => {
            if (Date.now() < fullscreenTransitionUntilRef.current) {
                return;
            }
            scheduleFullscreenSync([0, 150, 450, 800]);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                fullscreenTransitionUntilRef.current = 0;
                scheduleFullscreenSync([50, 200, 500, 900]);
            }
        };

        const handleFullscreenChange = () => {
            fullscreenTransitionUntilRef.current = 0;
            scheduleFullscreenSync([0, 150]);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('keydown', handleKeyDown);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

        GetParticipants()
            .then((list) => setParticipants(normalizeParticipants(list)))
            .catch(() => {});

        GetStoragePath()
            .then(setStoragePath)
            .catch(() => {});

        // Wails Talk Concept: Subscribing to Go Backend & Native Menu Events via EventsOn
        const unsubscribers: Array<() => void> = [];
        try {
            unsubscribers.push(
                EventsOn('raffle:updated', (updated: main.Participant[]) => {
                    const normalized = normalizeParticipants(updated);
                    if (isDrawingRef.current) {
                        pendingParticipantsRef.current = normalized;
                        return;
                    }
                    setParticipants(normalized);
                }),
                EventsOn('menu:draw-winner', () => {
                    setActiveView('stage');
                    menuActionsRef.current.drawWinner();
                }),
                EventsOn('menu:import-file', () => {
                    setActiveView('settings');
                    menuActionsRef.current.importFile();
                }),
                EventsOn('menu:navigate', (targetView: string) => {
                    if (targetView === 'stage' || targetView === 'settings') {
                        setActiveView(targetView);
                    }
                }),
                EventsOn('menu:reset-statuses', () => {
                    menuActionsRef.current.resetStatuses();
                }),
                EventsOn('menu:toggle-fullscreen', () => {
                    menuActionsRef.current.toggleFullscreen();
                })
            );
        } catch {
            // Safe fallback outside Wails runtime
        }

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
            unsubscribers.forEach((unsub) => unsub());
            drawTimersRef.current.forEach((id) => window.clearTimeout(id));
            fullscreenSyncTimersRef.current.forEach((id) => window.clearTimeout(id));
        };
    }, []);

    // Wails Talk Concept: Controlling the Native OS Window from React
    async function handleToggleFullscreen() {
        fullscreenTransitionUntilRef.current = Date.now() + 700;
        try {
            const currentlyFullscreen = await WindowIsFullscreen();
            if (currentlyFullscreen) {
                WindowUnfullscreen();
                setIsFullscreen(false);
            } else {
                WindowFullscreen();
                setIsFullscreen(true);
            }
            scheduleFullscreenSync([750]);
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

    // US-3.2: Manual Status Override for a single participant
    async function handleStatusChange(participantId: string, newStatus: ParticipantStatus) {
        setFeedback(null);
        try {
            const updated = await UpdateParticipantStatus(participantId, newStatus);
            setParticipants(normalizeParticipants(updated));
        } catch (err) {
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    // US-3.2: Reset all participants back to eligible "participant" status (triggers native OS confirmation)
    async function handleResetAllStatuses() {
        if (isDrawingRef.current) {
            return;
        }
        setFeedback(null);
        try {
            const updated = await ResetStatuses();
            const normalized = normalizeParticipants(updated);
            setParticipants(normalized);
            if (normalized.every((p) => p.status === 'participant')) {
                setCurrentWinnerId(null);
                setRoundHistoryIds([]);
            }
            setFeedback({
                type: 'success',
                message: 'All participant statuses are ready as eligible participants.',
            });
        } catch (err) {
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    // US-3.2: Clear entire participant list (triggers native OS confirmation)
    async function handleClearAllParticipants() {
        if (isDrawingRef.current) {
            return;
        }
        setFeedback(null);
        try {
            const updated = await ClearParticipants();
            const normalized = normalizeParticipants(updated);
            setParticipants(normalized);
            if (normalized.length === 0) {
                setCurrentWinnerId(null);
                setRoundHistoryIds([]);
                setFeedback({
                    type: 'success',
                    message: 'Cleared participant list.',
                });
            }
        } catch (err) {
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    // US-4.1: Trigger Name Randomizer with slot-reel shuffle animation
    async function handleDrawWinner() {
        const eligiblePool = participants.filter((p) => p.status === 'participant');
        if (isDrawing || isDrawingRef.current || eligiblePool.length === 0) {
            return;
        }

        setFeedback(null);
        isDrawingRef.current = true;
        pendingParticipantsRef.current = null;
        setIsDrawing(true);
        setCurrentWinnerId(null);
        setPendingWinnerId(null);
        setRollingParticipant(eligiblePool[Math.floor(Math.random() * eligiblePool.length)]);
        drawTimersRef.current.forEach((id) => window.clearTimeout(id));
        drawTimersRef.current = [];

        try {
            // Call Go's crypto/rand DrawWinner() via Wails binding
            const drawn = await DrawWinner();
            const winner: Participant = {
                id: drawn.id,
                name: drawn.name,
                status: (drawn.status as ParticipantStatus) || 'winner',
                updatedAt: drawn.updatedAt,
            };
            setPendingWinnerId(winner.id);

            // Build easing slot-reel delays (~1.75s total) cycling through eligible names
            const stepDelays = [
                55, 55, 60, 65, 70, 75, 85, 95, 110, 125, 145, 170, 205, 245, 290,
            ];
            let cumulative = 0;

            stepDelays.forEach((delay, index) => {
                cumulative += delay;
                const timerId = window.setTimeout(() => {
                    const pick =
                        eligiblePool[(index + Math.floor(Math.random() * eligiblePool.length)) % eligiblePool.length];
                    setRollingParticipant(pick);
                }, cumulative);
                drawTimersRef.current.push(timerId);
            });

            const revealTimerId = window.setTimeout(async () => {
                isDrawingRef.current = false;
                const bufferedParticipants = pendingParticipantsRef.current;
                pendingParticipantsRef.current = null;

                setRollingParticipant(null);
                setPendingWinnerId(null);
                setCurrentWinnerId(winner.id);
                setRoundHistoryIds((prev) => [winner.id, ...prev.filter((id) => id !== winner.id)]);
                setParticipants((prev) =>
                    bufferedParticipants ?? prev.map((p) => (p.id === winner.id ? winner : p))
                );
                setIsDrawing(false);

                try {
                    const refreshed = await GetParticipants();
                    if (!isDrawingRef.current) {
                        setParticipants(normalizeParticipants(refreshed));
                    }
                } catch {
                    // Already updated from buffered snapshot / drawn winner
                }
            }, cumulative + 180);

            drawTimersRef.current.push(revealTimerId);
        } catch (err) {
            isDrawingRef.current = false;
            pendingParticipantsRef.current = null;
            setIsDrawing(false);
            setRollingParticipant(null);
            setPendingWinnerId(null);
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    // US-5.1: Mark current round's winner as absent (excludes them from future rounds)
    async function handleMarkCurrentWinnerAbsent() {
        if (!currentWinner || currentWinner.status !== 'winner' || isDrawing) {
            return;
        }

        setFeedback(null);
        try {
            const absentName = currentWinner.name;
            const updated = await MarkAsAbsent(currentWinner.id);
            setParticipants(normalizeParticipants(updated));
            setFeedback({
                type: 'success',
                message: `Marked "${absentName}" as absent — excluded from future rounds. Ready to draw a replacement winner!`,
            });
        } catch (err) {
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    // Keep native menu action handlers up to date with latest React state
    menuActionsRef.current = {
        drawWinner: () => {
            void handleDrawWinner();
        },
        importFile: () => {
            void handleNativeFileUpload();
        },
        resetStatuses: () => {
            void handleResetAllStatuses();
        },
        toggleFullscreen: () => {
            void handleToggleFullscreen();
        },
    };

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

    // Active round winner & drawn history resolved against live participant statuses
    const currentWinner = useMemo(
        () => participants.find((p) => p.id === currentWinnerId) || null,
        [participants, currentWinnerId]
    );

    const drawnHistory = useMemo(() => {
        const hiddenId = isDrawing ? pendingWinnerId : null;
        const fromSession = roundHistoryIds
            .filter((id) => id !== hiddenId)
            .map((id) => participants.find((p) => p.id === id))
            .filter((p): p is Participant => Boolean(p && p.status !== 'participant'));

        // Include any persisted winners/absent from disk not yet in session order
        const seenIds = new Set(fromSession.map((p) => p.id));
        const fromDisk = participants.filter(
            (p) => p.status !== 'participant' && !seenIds.has(p.id) && p.id !== hiddenId
        );
        return [...fromSession, ...fromDisk];
    }, [participants, roundHistoryIds, isDrawing, pendingWinnerId]);

    // US-3.1: Filter participants by search query (name) and status pill
    const filteredParticipants = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return participants.filter((p) => {
            if (statusFilter !== 'all' && p.status !== statusFilter) {
                return false;
            }
            if (!query) {
                return true;
            }
            return p.name.toLowerCase().includes(query);
        });
    }, [participants, searchQuery, statusFilter]);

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
                            <span className="stage-tag">
                                &lt;RaffleStage eligible={counts.eligible} winners={counts.winners} /&gt;
                            </span>
                            <h2 className="stage-headline">DevFest 2026 Raffle Stage</h2>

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

                            {/* US-4.1 & US-5.1: Name Randomizer & Absent Stage Display */}
                            {isDrawing && rollingParticipant ? (
                                <div className="raffle-stage-box rolling" aria-live="polite">
                                    <span className="reel-status-pill">🎲 Randomizing...</span>
                                    <div className="reel-name">{rollingParticipant.name}</div>
                                </div>
                            ) : currentWinner && currentWinner.status === 'winner' ? (
                                <div className="raffle-stage-box winner-revealed" aria-live="polite">
                                    <span className="reel-status-pill winner">🎉 Round Winner!</span>
                                    <div className="reel-name">{currentWinner.name}</div>
                                </div>
                            ) : currentWinner && currentWinner.status === 'absent' ? (
                                <div className="raffle-stage-box absent-revealed" aria-live="polite">
                                    <span className="reel-status-pill absent">🚫 Marked Absent</span>
                                    <div className="reel-name absent">{currentWinner.name}</div>
                                    <p className="stage-description">
                                        {counts.eligible > 0
                                            ? `${currentWinner.name} is not present and has been excluded from future rounds. Draw a replacement winner below!`
                                            : `${currentWinner.name} was marked absent. No eligible participants remain in the pool.`}
                                    </p>
                                </div>
                            ) : (
                                <div className="raffle-stage-box">
                                    <span className="reel-status-pill">
                                        {participants.length === 0
                                            ? 'Awaiting Participant List'
                                            : counts.eligible === 0
                                            ? 'All Rounds Completed'
                                            : 'Ready to Draw'}
                                    </span>
                                    <p className="stage-description">
                                        {participants.length === 0
                                            ? 'No participants loaded yet. Open Settings to upload your attendee list and start the raffle!'
                                            : counts.eligible === 0
                                            ? 'No eligible participants left in the pool. You can reset statuses in Settings to run another raffle.'
                                            : `${counts.eligible} eligible ${
                                                  counts.eligible === 1 ? 'participant is' : 'participants are'
                                              } in the pool for the next draw.`}
                                    </p>
                                </div>
                            )}

                            {/* Stage CTA Actions */}
                            <div className="stage-actions-row">
                                {participants.length === 0 ? (
                                    <button
                                        type="button"
                                        className="devfest-btn secondary"
                                        onClick={() => setActiveView('settings')}
                                    >
                                        <span>📂</span>
                                        <span>Go to Settings to Upload Participants</span>
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            className="devfest-btn draw-cta"
                                            onClick={handleDrawWinner}
                                            disabled={isDrawing || counts.eligible === 0}
                                        >
                                            <span>🎰</span>
                                            <span>
                                                {isDrawing
                                                    ? 'Drawing Winner...'
                                                    : currentWinner?.status === 'absent'
                                                    ? 'Draw Replacement Winner'
                                                    : currentWinner?.status === 'winner'
                                                    ? 'Draw Next Round Winner'
                                                    : 'Draw Winner'}
                                            </span>
                                        </button>

                                        {currentWinner && currentWinner.status === 'winner' && !isDrawing && (
                                            <button
                                                type="button"
                                                className="devfest-btn absent-cta"
                                                onClick={handleMarkCurrentWinnerAbsent}
                                                title="Mark this round's winner as absent so they cannot participate in future rounds"
                                            >
                                                <span>🚫</span>
                                                <span>Mark Winner as Absent</span>
                                            </button>
                                        )}
                                    </>
                                )}

                                {participants.length > 0 && counts.eligible === 0 && !isDrawing && (
                                    <button
                                        type="button"
                                        className="devfest-btn secondary"
                                        onClick={() => setActiveView('settings')}
                                    >
                                        <span>⚙️</span>
                                        <span>Manage / Reset in Settings</span>
                                    </button>
                                )}
                            </div>

                            {/* Session Winners Strip */}
                            {drawnHistory.length > 0 && (
                                <div className="session-history" aria-label="Previous round results">
                                    <span className="session-history-label">
                                        Round History ({drawnHistory.length})
                                    </span>
                                    <div className="session-history-chips">
                                        {drawnHistory.map((item) => (
                                            <span
                                                key={item.id}
                                                className={`history-chip ${item.status}`}
                                                title={`Status: ${item.status}`}
                                            >
                                                <span>{item.status === 'winner' ? '🏆' : '🚫'}</span>
                                                <span>{item.name}</span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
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
                                            <strong>Supported formats:</strong> One participant name per line (
                                            <code>.txt</code> or <code>.csv</code>).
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

                                {/* US-3.1: Participant Directory Panel (View, Search & Filter by Status) */}
                                <div className="directory-panel">
                                    <div className="directory-header-row">
                                        <h3 className="directory-title">
                                            <span>👥</span>
                                            <span>Participant Directory</span>
                                        </h3>
                                        <div className="directory-header-actions">
                                            <span className="code-pill blue">
                                                Showing {filteredParticipants.length} of {participants.length}
                                            </span>
                                            <button
                                                type="button"
                                                className="bulk-action-btn reset"
                                                onClick={handleResetAllStatuses}
                                                disabled={
                                                    participants.length === 0 ||
                                                    (counts.winners === 0 && counts.absent === 0)
                                                }
                                                title="Reset all winners & absent participants back to eligible (Wails runtime.MessageDialog)"
                                            >
                                                <span>↺</span>
                                                <span>Reset All Statuses</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="bulk-action-btn clear"
                                                onClick={handleClearAllParticipants}
                                                disabled={participants.length === 0}
                                                title="Remove all participants from the list (Wails runtime.MessageDialog)"
                                            >
                                                <span>🗑️</span>
                                                <span>Clear List</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Search & Status Filter Toolbar */}
                                    <div className="directory-toolbar">
                                        <div className="search-box">
                                            <input
                                                type="text"
                                                className="search-input"
                                                placeholder="Search participants by name..."
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                                aria-label="Search participants"
                                            />
                                            {searchQuery && (
                                                <button
                                                    type="button"
                                                    className="search-clear-btn"
                                                    onClick={() => setSearchQuery('')}
                                                    title="Clear search"
                                                >
                                                    ✕
                                                </button>
                                            )}
                                        </div>

                                        <div className="filter-pills" role="group" aria-label="Filter by participant status">
                                            <button
                                                type="button"
                                                className={`filter-pill-btn all ${statusFilter === 'all' ? 'active' : ''}`}
                                                onClick={() => setStatusFilter('all')}
                                            >
                                                <span>All</span>
                                                <span className="filter-count">{participants.length}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className={`filter-pill-btn participant ${statusFilter === 'participant' ? 'active' : ''}`}
                                                onClick={() => setStatusFilter('participant')}
                                            >
                                                <span>Participant</span>
                                                <span className="filter-count">{counts.eligible}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className={`filter-pill-btn winner ${statusFilter === 'winner' ? 'active' : ''}`}
                                                onClick={() => setStatusFilter('winner')}
                                            >
                                                <span>Winner</span>
                                                <span className="filter-count">{counts.winners}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className={`filter-pill-btn absent ${statusFilter === 'absent' ? 'active' : ''}`}
                                                onClick={() => setStatusFilter('absent')}
                                            >
                                                <span>Absent</span>
                                                <span className="filter-count">{counts.absent}</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Participants Table or Empty State */}
                                    {participants.length === 0 ? (
                                        <div className="directory-empty">
                                            <h4 className="directory-empty-title">No Participants Loaded Yet</h4>
                                            <p className="directory-empty-text">
                                                Upload a <code>.csv</code> or <code>.txt</code> attendee list above (such as{' '}
                                                <code>sample-participants.csv</code>) to view everyone here.
                                            </p>
                                        </div>
                                    ) : filteredParticipants.length === 0 ? (
                                        <div className="directory-empty">
                                            <h4 className="directory-empty-title">No Matching Participants</h4>
                                            <p className="directory-empty-text">
                                                No participants match your current search or status filter.
                                            </p>
                                            <button
                                                type="button"
                                                className="devfest-btn secondary"
                                                onClick={() => {
                                                    setSearchQuery('');
                                                    setStatusFilter('all');
                                                }}
                                            >
                                                Reset Filters
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="table-container">
                                            <table className="participants-table" aria-label="Participants list">
                                                <thead>
                                                    <tr>
                                                        <th className="col-index">#</th>
                                                        <th>Participant Name</th>
                                                        <th>Status</th>
                                                        <th>Change Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {filteredParticipants.map((p, idx) => (
                                                        <tr key={p.id}>
                                                            <td className="col-index">{idx + 1}</td>
                                                            <td className="participant-name-cell">{p.name}</td>
                                                            <td>
                                                                <span className={`status-badge ${p.status}`}>
                                                                    <span className="status-badge-dot" />
                                                                    <span>{p.status}</span>
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <select
                                                                    className="status-select"
                                                                    value={p.status}
                                                                    aria-label={`Change status for ${p.name}`}
                                                                    onChange={(e) =>
                                                                        handleStatusChange(
                                                                            p.id,
                                                                            e.target.value as ParticipantStatus
                                                                        )
                                                                    }
                                                                >
                                                                    <option value="participant">participant</option>
                                                                    <option value="winner">winner</option>
                                                                    <option value="absent">absent</option>
                                                                </select>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </section>
                )}
            </main>

            {/* Branded Footer with Shortcut Hints (US-6.1) & External Community Links via Wails BrowserOpenURL (US-1.3) */}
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
