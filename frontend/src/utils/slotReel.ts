import { Participant } from '../types';

const REEL_STEP_DELAYS_MS = [
    55, 55, 60, 65, 70, 75, 85, 95, 110, 125, 145, 170, 205, 245, 290,
];

/**
 * Plays a ~1.9s decelerating slot-reel name shuffle across eligible participants
 * before resolving so the final winner can be revealed on stage.
 */
export function runSlotReelAnimation(
    eligiblePool: Participant[],
    onTick: (candidate: Participant) => void,
    signal?: AbortSignal
): Promise<void> {
    if (eligiblePool.length === 0) {
        return Promise.resolve();
    }

    onTick(eligiblePool[Math.floor(Math.random() * eligiblePool.length)]);

    return new Promise((resolve) => {
        const timerIds: number[] = [];
        const clearAll = () => timerIds.forEach((id) => window.clearTimeout(id));

        if (signal) {
            signal.addEventListener(
                'abort',
                () => {
                    clearAll();
                    resolve();
                },
                { once: true }
            );
        }

        let cumulative = 0;
        REEL_STEP_DELAYS_MS.forEach((delay, index) => {
            cumulative += delay;
            const id = window.setTimeout(() => {
                const pick =
                    eligiblePool[
                        (index + Math.floor(Math.random() * eligiblePool.length)) %
                            eligiblePool.length
                    ];
                onTick(pick);
            }, cumulative);
            timerIds.push(id);
        });

        const finalId = window.setTimeout(() => {
            resolve();
        }, cumulative + 180);
        timerIds.push(finalId);
    });
}
