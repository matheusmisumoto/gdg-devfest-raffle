import { Events } from '@wailsio/runtime';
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
import { RaffleStage } from './components/RaffleStage';
import { Settings } from './components/Settings';
import { useFullscreen } from './hooks/useFullscreen';
import { ActiveView, FeedbackNotice, Participant, ParticipantStatus } from './types';
import { runSlotReelAnimation } from './utils/slotReel';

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
 * DevFest 2026 Raffle App — Main Application Coordinator
 * Connects Wails v3 Go Service Bindings & Events with React UI Views.
 */
function App() {
    const [activeView, setActiveView] = useState<ActiveView>('stage');
    const [participants, setParticipants] = useState<Participant[]>([]);
    const { isFullscreen, toggleFullscreen } = useFullscreen();

    // Upload & Persistence state
    const [replaceOnImport, setReplaceOnImport] = useState<boolean>(false);
    const [isUploading, setIsUploading] = useState<boolean>(false);
    const [storagePath, setStoragePath] = useState<string>('');
    const [feedback, setFeedback] = useState<FeedbackNotice | null>(null);

    // Raffle Stage state
    const [isDrawing, setIsDrawing] = useState<boolean>(false);
    const [rollingParticipant, setRollingParticipant] = useState<Participant | null>(null);
    const [currentWinnerId, setCurrentWinnerId] = useState<string | null>(null);
    const [roundHistoryIds, setRoundHistoryIds] = useState<string[]>([]);

    const mainScrollRef = useRef<HTMLElement | null>(null);
    const reelAbortRef = useRef<AbortController | null>(null);
    const menuActionsRef = useRef({
        drawWinner: () => {},
        importFile: () => {},
        resetStatuses: () => {},
        toggleFullscreen: () => {},
    });

    // 1. Load initial state from Go & subscribe to Wails v3 backend/menu events
    useEffect(() => {
        GetParticipants()
            .then((list) => setParticipants(normalizeParticipants(list)))
            .catch(() => {});

        GetStoragePath()
            .then(setStoragePath)
            .catch(() => {});

        const unsubscribers: Array<() => void> = [];
        try {
            unsubscribers.push(
                Events.On('raffle:updated', (ev) => {
                    setParticipants(normalizeParticipants(ev.data));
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
                    if (ev.data === 'stage' || ev.data === 'settings') {
                        setActiveView(ev.data);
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
            unsubscribers.forEach((unsub) => unsub());
            reelAbortRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        mainScrollRef.current?.scrollTo({ top: 0 });
    }, [activeView]);

    // 2. Native OS File Picker Upload (Calls Go's UploadParticipantsFromFile -> Dialog.OpenFile)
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

    // 3. Browser Drag-and-Drop / File Input Upload (Calls Go's ImportParticipants)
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

    // 4. Trigger Name Randomizer (Plays slot-reel shuffle, then calls Go's DrawWinner)
    async function handleDrawWinner() {
        const eligiblePool = participants.filter((p) => p.status === 'participant');
        if (isDrawing || eligiblePool.length === 0) {
            return;
        }

        setFeedback(null);
        setIsDrawing(true);
        setCurrentWinnerId(null);

        const abortController = new AbortController();
        reelAbortRef.current = abortController;

        try {
            await runSlotReelAnimation(
                eligiblePool,
                setRollingParticipant,
                abortController.signal
            );
            if (abortController.signal.aborted) {
                return;
            }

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

            setRollingParticipant(null);
            setCurrentWinnerId(winner.id);
            setRoundHistoryIds((prev) => [winner.id, ...prev.filter((id) => id !== winner.id)]);
            setParticipants((prev) => prev.map((p) => (p.id === winner.id ? winner : p)));
        } catch (err) {
            setRollingParticipant(null);
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        } finally {
            setIsDrawing(false);
        }
    }

    // 5. Mark Current Winner as Absent (Calls Go's MarkAsAbsent)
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

    // 6. Settings Directory Management Actions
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

    async function handleResetAllStatuses() {
        if (isDrawing) return;
        setFeedback(null);
        try {
            const updated = await ResetStatuses();
            const normalized = normalizeParticipants(updated);
            setParticipants(normalized);
            if (normalized.every((p) => p.status === 'participant')) {
                setCurrentWinnerId(null);
                setRoundHistoryIds([]);
                setFeedback({
                    type: 'success',
                    message: 'All participant statuses are ready as eligible participants.',
                });
            }
        } catch (err) {
            setFeedback({
                type: 'error',
                message: err instanceof Error ? err.message : String(err),
            });
        }
    }

    async function handleClearAllParticipants() {
        if (isDrawing) return;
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

    // Keep native menu action handlers synced with latest state
    menuActionsRef.current = {
        drawWinner: () => void handleDrawWinner(),
        importFile: () => void handleNativeFileUpload(),
        resetStatuses: () => void handleResetAllStatuses(),
        toggleFullscreen: () => void toggleFullscreen(),
    };

    // Derived counts & history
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

    const currentWinner = useMemo(
        () => participants.find((p) => p.id === currentWinnerId) || null,
        [participants, currentWinnerId]
    );

    const drawnHistory = useMemo(() => {
        const fromSession = roundHistoryIds
            .map((id) => participants.find((p) => p.id === id))
            .filter((p): p is Participant => Boolean(p && p.status !== 'participant'));

        const seenIds = new Set(fromSession.map((p) => p.id));
        const fromDisk = participants.filter(
            (p) => p.status !== 'participant' && !seenIds.has(p.id)
        );
        return [...fromSession, ...fromDisk];
    }, [participants, roundHistoryIds]);

    return (
        <div className="app-shell">
            <Header
                activeView={activeView}
                onSelectView={setActiveView}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
            />

            <main ref={mainScrollRef} className="stage-main">
                {activeView === 'stage' ? (
                    <RaffleStage
                        totalParticipants={participants.length}
                        counts={counts}
                        isDrawing={isDrawing}
                        rollingParticipant={rollingParticipant}
                        currentWinner={currentWinner}
                        drawnHistory={drawnHistory}
                        feedback={feedback}
                        onDismissFeedback={() => setFeedback(null)}
                        onDrawWinner={handleDrawWinner}
                        onMarkWinnerAbsent={handleMarkCurrentWinnerAbsent}
                        onOpenSettings={() => setActiveView('settings')}
                    />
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
