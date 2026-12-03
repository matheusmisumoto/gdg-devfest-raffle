export type ParticipantStatus = 'participant' | 'winner' | 'absent';

export interface Participant {
    id: string;
    name: string;
    status: ParticipantStatus;
    updatedAt: string;
}

export type ActiveView = 'stage' | 'settings';
export type StatusFilter = 'all' | ParticipantStatus;

export interface FeedbackNotice {
    type: 'success' | 'error';
    message: string;
}

export interface ParticipantCounts {
    eligible: number;
    winners: number;
    absent: number;
}
