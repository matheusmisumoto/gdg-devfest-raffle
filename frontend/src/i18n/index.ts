import { FeedbackNotice, ParticipantStatus } from '../types';
import { Translations } from './types';

export { I18nProvider, normalizeLocale, useI18n } from './I18nContext';
export { SUPPORTED_LOCALES } from './types';
export type { Locale, Translations } from './types';

export function getStatusLabel(status: ParticipantStatus, t: Translations): string {
    switch (status) {
        case 'winner':
            return t.status.winner;
        case 'absent':
            return t.status.absent;
        case 'participant':
        default:
            return t.status.participant;
    }
}

export function getStatusBadgeLabel(status: ParticipantStatus, t: Translations): string {
    switch (status) {
        case 'winner':
            return t.status.winnerBadge;
        case 'absent':
            return t.status.absentBadge;
        case 'participant':
        default:
            return t.status.participantBadge;
    }
}

export function formatFeedbackNotice(feedback: FeedbackNotice, t: Translations): string {
    if ('message' in feedback) {
        return feedback.message;
    }
    switch (feedback.key) {
        case 'nativeReplaced':
            return t.feedback.nativeReplaced(feedback.count);
        case 'nativeLoaded':
            return t.feedback.nativeLoaded(feedback.count);
        case 'importedFile':
            return t.feedback.importedFile(feedback.fileName, feedback.count);
        case 'noEligibleWinner':
            return t.feedback.noEligibleWinner;
        case 'markedAbsent':
            return t.feedback.markedAbsent(feedback.name);
        case 'statusesReset':
            return t.feedback.statusesReset;
        case 'listCleared':
            return t.feedback.listCleared;
    }
}
