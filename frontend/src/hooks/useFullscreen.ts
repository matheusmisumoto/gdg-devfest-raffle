import { Events, Window } from '@wailsio/runtime';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Custom hook encapsulating Wails v3 native window fullscreen state & OS transition listeners.
 */
export function useFullscreen() {
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const syncTimersRef = useRef<number[]>([]);
    const transitionUntilRef = useRef<number>(0);

    const syncFullscreenState = useCallback(async () => {
        try {
            const currentlyFullscreen = await Window.IsFullscreen();
            setIsFullscreen(currentlyFullscreen);
        } catch {
            setIsFullscreen(Boolean(document.fullscreenElement));
        }
    }, []);

    const scheduleSync = useCallback(
        (delays: number[]) => {
            syncTimersRef.current.forEach((id) => window.clearTimeout(id));
            syncTimersRef.current = delays.map((delay) =>
                window.setTimeout(() => {
                    void syncFullscreenState();
                }, delay)
            );
        },
        [syncFullscreenState]
    );

    useEffect(() => {
        void syncFullscreenState();

        const handleResize = () => {
            if (Date.now() < transitionUntilRef.current) return;
            scheduleSync([0, 150, 450, 800]);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                transitionUntilRef.current = 0;
                scheduleSync([50, 200, 500, 900]);
            }
        };

        const handleDomFullscreen = () => {
            transitionUntilRef.current = 0;
            scheduleSync([0, 150]);
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('keydown', handleKeyDown);
        document.addEventListener('fullscreenchange', handleDomFullscreen);
        document.addEventListener('webkitfullscreenchange', handleDomFullscreen);

        const unsubscribers: Array<() => void> = [];
        try {
            unsubscribers.push(
                Events.On(Events.Types.Common.WindowFullscreen, () => setIsFullscreen(true)),
                Events.On(Events.Types.Common.WindowUnFullscreen, () => setIsFullscreen(false))
            );
        } catch {
            // Safe fallback outside Wails runtime
        }

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('fullscreenchange', handleDomFullscreen);
            document.removeEventListener('webkitfullscreenchange', handleDomFullscreen);
            unsubscribers.forEach((unsub) => unsub());
            syncTimersRef.current.forEach((id) => window.clearTimeout(id));
        };
    }, [scheduleSync, syncFullscreenState]);

    // Wails Talk Concept: Controlling the Native OS Window from React
    const toggleFullscreen = useCallback(async () => {
        transitionUntilRef.current = Date.now() + 700;
        try {
            const currentlyFullscreen = await Window.IsFullscreen();
            if (currentlyFullscreen) {
                await Window.UnFullscreen();
                setIsFullscreen(false);
            } else {
                await Window.Fullscreen();
                setIsFullscreen(true);
            }
            scheduleSync([750]);
        } catch {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
                setIsFullscreen(true);
            } else {
                await document.exitFullscreen();
                setIsFullscreen(false);
            }
        }
    }, [scheduleSync]);

    return { isFullscreen, toggleFullscreen };
}
