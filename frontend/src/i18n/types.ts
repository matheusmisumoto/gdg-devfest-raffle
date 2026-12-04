export type Locale = 'en' | 'pt-BR';

export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'pt-BR'] as const;

export interface Translations {
    meta: {
        documentTitle: string;
    };
    common: {
        dismiss: string;
    };
    status: {
        all: string;
        participant: string;
        winner: string;
        absent: string;
        participantBadge: string;
        winnerBadge: string;
        absentBadge: string;
    };
    header: {
        brandSubtitle: string;
        navAriaLabel: string;
        navStage: string;
        navSettings: string;
        fullscreenTitle: string;
        stageMode: string;
        exitStage: string;
    };
    stage: {
        sectionAriaLabel: string;
        windowBar: string;
        headline: string;
        pillRandomizing: string;
        pillWinner: string;
        pillAbsent: string;
        pillAwaitingList: string;
        pillAllCompleted: string;
        pillReady: string;
        absentWithPool: (name: string) => string;
        absentPoolEmpty: (name: string) => string;
        emptyListDesc: string;
        allCompletedDesc: string;
        eligiblePoolDesc: (count: number) => string;
        ctaGoToSettingsUpload: string;
        ctaDrawing: string;
        ctaDrawReplacement: string;
        ctaDrawNext: string;
        ctaDraw: string;
        ctaMarkAbsent: string;
        ctaMarkAbsentTitle: string;
        ctaManageInSettings: string;
        historyAriaLabel: string;
        historyLabel: (count: number) => string;
        historyChipTitle: (statusLabel: string) => string;
    };
    settings: {
        sectionAriaLabel: string;
        windowBar: string;
        headline: string;
        languageTitle: string;
        languageSubtitle: string;
        languageGroupAriaLabel: string;
        languageOptionEN: string;
        languageOptionPTBR: string;
        uploadTitle: string;
        importModeAriaLabel: string;
        appendMode: string;
        replaceMode: string;
        nativePickerBadge: string;
        nativePickerHeading: string;
        nativePickerText: string;
        nativePickerImporting: string;
        nativePickerBtn: string;
        dropzoneBadge: string;
        dropzoneHeading: string;
        dropzoneTextPrefix: string;
        dropzoneTextSuffix: string;
        supportedFormatsLabel: string;
        supportedFormatsPrefix: string;
        supportedFormatsOr: string;
        supportedFormatsSuffix: string;
        currentlyLoadedPrefix: string;
        currentlyLoadedUnit: (count: number) => string;
        persistenceTitle: string;
        persistenceLabel: string;
        directoryTitle: string;
        showingCount: (shown: number, total: number) => string;
        resetAllBtn: string;
        resetAllTitle: string;
        clearListBtn: string;
        clearListTitle: string;
        searchPlaceholder: string;
        searchAriaLabel: string;
        clearSearchTitle: string;
        filterGroupAriaLabel: string;
        emptyDirectoryTitle: string;
        emptyDirectoryPrefix: string;
        emptyDirectoryOr: string;
        emptyDirectoryMiddle: string;
        emptyDirectorySuffix: string;
        noMatchesTitle: string;
        noMatchesText: string;
        resetFiltersBtn: string;
        tableAriaLabel: string;
        colParticipantName: string;
        colStatus: string;
        colChangeStatus: string;
        changeStatusAriaLabel: (name: string) => string;
    };
    footer: {
        shortcutsAriaLabel: string;
        shortcutDraw: string;
        shortcutImport: string;
        shortcutSettings: string;
        shortcutReset: string;
        externalLinkTitle: string;
        poweredByWails: string;
    };
    feedback: {
        nativeReplaced: (count: number) => string;
        nativeLoaded: (count: number) => string;
        importedFile: (fileName: string, count: number) => string;
        noEligibleWinner: string;
        markedAbsent: (name: string) => string;
        statusesReset: string;
        listCleared: string;
    };
}
