import { Translations } from './types';

export const en: Translations = {
    meta: {
        documentTitle: 'DevFest 2026 — Raffle',
    },
    common: {
        dismiss: 'Dismiss',
    },
    status: {
        all: 'All',
        participant: 'Participant',
        winner: 'Winner',
        absent: 'Absent',
        participantBadge: 'participant',
        winnerBadge: 'winner',
        absentBadge: 'absent',
    },
    header: {
        brandSubtitle: 'Google Developer Groups • Live Event Raffle',
        navAriaLabel: 'Main navigation',
        navStage: 'Raffle Stage',
        navSettings: 'Settings',
        fullscreenTitle: 'Toggle Stage Fullscreen Mode (Wails Window Runtime)',
        stageMode: 'Stage Mode',
        exitStage: 'Exit Stage',
    },
    stage: {
        sectionAriaLabel: 'Raffle Stage',
        windowBar: 'raffle_stage.go — DevFest 2026 Edition',
        headline: 'DevFest Raffle Stage',
        pillRandomizing: '🎲 Randomizing...',
        pillWinner: '🎉 Round Winner!',
        pillAbsent: '🚫 Marked Absent',
        pillAwaitingList: 'Awaiting Participant List',
        pillAllCompleted: 'All Rounds Completed',
        pillReady: 'Ready to Draw',
        absentWithPool: (name) =>
            `${name} is not present and has been excluded from future rounds. Draw a replacement winner below!`,
        absentPoolEmpty: (name) =>
            `${name} was marked absent. No eligible participants remain in the pool.`,
        emptyListDesc:
            'No participants loaded yet. Open Settings to upload your attendee list and start the raffle!',
        allCompletedDesc:
            'No eligible participants left in the pool. You can reset statuses in Settings to run another raffle.',
        eligiblePoolDesc: (count) =>
            `${count} eligible ${
                count === 1 ? 'participant is' : 'participants are'
            } in the pool for the next draw.`,
        ctaGoToSettingsUpload: 'Go to Settings to Upload Participants',
        ctaDrawing: 'Drawing Winner...',
        ctaDrawReplacement: 'Draw Replacement Winner',
        ctaDrawNext: 'Draw Next Round Winner',
        ctaDraw: 'Draw Winner',
        ctaMarkAbsent: 'Mark Winner as Absent',
        ctaMarkAbsentTitle:
            "Mark this round's winner as absent so they cannot participate in future rounds",
        ctaManageInSettings: 'Manage / Reset in Settings',
        historyAriaLabel: 'Previous round results',
        historyLabel: (count) => `Round History (${count})`,
        historyChipTitle: (statusLabel) => `Status: ${statusLabel}`,
    },
    settings: {
        sectionAriaLabel: 'Settings and Participants',
        windowBar: 'settings_participants.go — Participant Management',
        headline: 'Participants & Settings',
        languageTitle: 'Application Language',
        languageSubtitle:
            'Choose the display language for the stage, settings, and native OS menus/dialogs.',
        languageGroupAriaLabel: 'Application language',
        languageOptionEN: 'English (EN)',
        languageOptionPTBR: 'Português (PT-BR)',
        uploadTitle: 'Upload Participant List (.csv or .txt)',
        importModeAriaLabel: 'Import mode',
        appendMode: '+ Append to List',
        replaceMode: '↻ Replace List',
        nativePickerBadge: 'Wails Dialog.OpenFile',
        nativePickerHeading: 'Native OS File Picker',
        nativePickerText:
            'Opens the native macOS/Windows/Linux file dialog directly from Go and reads your attendee file from disk.',
        nativePickerImporting: 'Importing...',
        nativePickerBtn: 'Choose .CSV / .TXT via Native Dialog',
        dropzoneBadge: 'Drag & Drop / Browse',
        dropzoneHeading: 'Drop .CSV or .TXT File Here',
        dropzoneTextPrefix: 'Or click to browse from your computer. New entries default to ',
        dropzoneTextSuffix: ' status.',
        supportedFormatsLabel: 'Supported formats:',
        supportedFormatsPrefix: 'One participant name per line (',
        supportedFormatsOr: ' or ',
        supportedFormatsSuffix: ').',
        currentlyLoadedPrefix: 'Currently loaded: ',
        currentlyLoadedUnit: (count) => (count === 1 ? 'participant' : 'participants'),
        persistenceTitle: 'Automatic local JSON persistence via Go os.UserConfigDir()',
        persistenceLabel: '💾 Auto-saved locally to disk:',
        directoryTitle: 'Participant Directory',
        showingCount: (shown, total) => `Showing ${shown} of ${total}`,
        resetAllBtn: 'Reset All Statuses',
        resetAllTitle:
            'Reset all winners & absent participants back to eligible (Wails Dialog.Question)',
        clearListBtn: 'Clear List',
        clearListTitle: 'Remove all participants from the list (Wails Dialog.Question)',
        searchPlaceholder: 'Search participants by name...',
        searchAriaLabel: 'Search participants',
        clearSearchTitle: 'Clear search',
        filterGroupAriaLabel: 'Filter by participant status',
        emptyDirectoryTitle: 'No Participants Loaded Yet',
        emptyDirectoryPrefix: 'Upload a ',
        emptyDirectoryOr: ' or ',
        emptyDirectoryMiddle: ' attendee list above (such as ',
        emptyDirectorySuffix: ') to view everyone here.',
        noMatchesTitle: 'No Matching Participants',
        noMatchesText: 'No participants match your current search or status filter.',
        resetFiltersBtn: 'Reset Filters',
        tableAriaLabel: 'Participants list',
        colParticipantName: 'Participant Name',
        colStatus: 'Status',
        colChangeStatus: 'Change Status',
        changeStatusAriaLabel: (name) => `Change status for ${name}`,
    },
    footer: {
        shortcutsAriaLabel: 'Native menu keyboard shortcuts',
        shortcutDraw: 'Draw',
        shortcutImport: 'Import',
        shortcutSettings: 'Settings',
        shortcutReset: 'Reset',
        externalLinkTitle: 'Opens in system default browser via Wails Browser.OpenURL',
        poweredByWails: 'Powered by Wails v3',
    },
    feedback: {
        nativeReplaced: (count) =>
            `Replaced list with ${count} ${
                count === 1 ? 'participant' : 'participants'
            } from native file picker.`,
        nativeLoaded: (count) =>
            `Loaded participant list (${count} total ${
                count === 1 ? 'participant' : 'participants'
            }).`,
        importedFile: (fileName, count) =>
            `Successfully imported "${fileName}" (${count} total ${
                count === 1 ? 'participant' : 'participants'
            }).`,
        noEligibleWinner: 'No eligible winner returned from draw',
        markedAbsent: (name) =>
            `Marked "${name}" as absent — excluded from future rounds. Ready to draw a replacement winner!`,
        statusesReset: 'All participant statuses are ready as eligible participants.',
        listCleared: 'Cleared participant list.',
    },
};
