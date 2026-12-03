import { Events, Window } from '@wailsio/runtime';
import { useEffect, useMemo, useRef, useState } from 'react';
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
} from '../bindings/devfest-raffle-app/app';
import type { Participant as BoundParticipant } from '../bindings/devfest-raffle-app/models';
import '../bindings/events';
import './App.css';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Settings } from './components/Settings';
import { ActiveView, FeedbackNotice, Participant, ParticipantStatus } from './types';

export type { Participant, ParticipantStatus } from './types';

function normalizeParticipants(list: BoundParticipant[] | null | undefined): Participant[] {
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
 * US-1.3: Stage Fullscreen Mode (Window.* Runtime) & External Links (Browser.OpenURL)
 * US-2.1: Upload Participants via Native File Picker or Drag-and-Drop (.csv / .txt)
 */
function App() {
    const [activeView, setActiveView] = useState<ActiveView>('stage');
    const [participants, setParticipants] = useState<Participant[]>([]);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

    // US-2.1 & US-2.2 Upload and Persistence state
    const [replaceOnImport, setReplaceOnImport] = useState<boolean>(false);
    const [isUploading, setIsUploading] = useState<boolean>(false);
    const [storagePath, setStoragePath] = useState<string>('');
    const [feedback, setFeedback] = useState<FeedbackNotice | null>(null);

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
    const mainScrollRef = useRef<HTMLElement | null>(null);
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
            const currentlyFullscreen = await Window.IsFullscreen();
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

        // Wails Talk Concept: Subscribing to Go Backend & Native Menu Events via Events.On
        const unsubscribers: Array<() => void> = [];
        try {
            unsubscribers.push(
                Events.On(Events.Types.Common.WindowFullscreen, () => {
                    setIsFullscreen(true);
                }),
                Events.On(Events.Types.Common.WindowUnFullscreen, () => {
                    setIsFullscreen(false);
                }),
                Events.On('raffle:updated', (ev) => {
                    const normalized = normalizeParticipants(ev.data);
                    if (isDrawingRef.current) {
                        pendingParticipantsRef.current = normalized;
                        return;
                    }
                    setParticipants(normalized);
                }),
                Events.On('menu:draw-winner', () => {
                    setActiveView('stage');
                    menuActionsRef.current.drawWinner();
                }),
                Events.On('menu:import-file', () => {
                    setActiveView('settings');
                    menuActionsRef.current.importFile();
                }),
                Events.On('menu:navigate', (ev) => {
                    const targetView = ev.data;
                    if (targetView === 'stage' || targetView === 'settings') {
                        setActiveView(targetView);
                    }
                }),
                Events.On('menu:reset-statuses', () => {
                    menuActionsRef.current.resetStatuses();
                }),
                Events.On('menu:toggle-fullscreen', () => {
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
            const currentlyFullscreen = await Window.IsFullscreen();
            if (currentlyFullscreen) {
                await Window.UnFullscreen();
                setIsFullscreen(false);
            } else {
                await Window.Fullscreen();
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

    // US-2.1: Native OS File Picker Upload (Calls Go's UploadParticipantsFromFile -> Dialog.OpenFile)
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
            // Call Go's crypto/rand DrawWinner() via Wails v3 service binding
            const drawn = await DrawWinner();
            if (!drawn) {
                throw new Error('No eligible winner returned from draw');
            }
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

    useEffect(() => {
        mainScrollRef.current?.scrollTo({ top: 0 });
    }, [activeView]);

    return (
        <div className="app-shell">
            <Header
                activeView={activeView}
                onSelectView={setActiveView}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
            />

            {/* Main Content Area: Switches between Raffle Stage and Settings */}
            <main ref={mainScrollRef} className="stage-main">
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
                            <h2 className="stage-headline">DevFest Raffle Stage</h2>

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
                    <Settings
                        participants={participants}
                        counts={counts}
                        storagePath={storagePath}
                        replaceOnImport={replaceOnImport}
                        onChangeReplaceOnImport={setReplaceOnImport}
                        isUploading={isUploading}
                        feedback={feedback}
                        onDismissFeedback={() => setFeedback(null)}
                        onNativeFileUpload={handleNativeFileUpload}
                        onImportFile={importFileObject}
                        onStatusChange={handleStatusChange}
                        onResetAllStatuses={handleResetAllStatuses}
                        onClearAllParticipants={handleClearAllParticipants}
                    />
                )}
            </main>

            <Footer />
        </div>
    );
}

export default App;
