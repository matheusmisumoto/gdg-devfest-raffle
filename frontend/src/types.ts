export type ParticipantStatus = 'participant' | 'winner' | 'absent';

export interface Participant {
    id: string;
    name: string;
    status: ParticipantStatus;
    updatedAt: string;
}

export type ActiveView = 'stage' | 'settings';
export type StatusFilter = 'all' | ParticipantStatus;

export type FeedbackNotice =
    | { type: 'success' | 'error'; message: string }
    | { type: 'success'; key: 'nativeReplaced'; count: number }
    | { type: 'success'; key: 'nativeLoaded'; count: number }
    | { type: 'success'; key: 'importedFile'; fileName: string; count: number }
    | { type: 'error'; key: 'noEligibleWinner' }
    | { type: 'success'; key: 'markedAbsent'; name: string }
    | { type: 'success'; key: 'statusesReset' }
    | { type: 'success'; key: 'listCleared' };

export interface ParticipantCounts {
    eligible: number;
    winners: number;
    absent: number;
}
