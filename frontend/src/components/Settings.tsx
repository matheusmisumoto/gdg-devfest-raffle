import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';
import { formatFeedbackNotice, getStatusBadgeLabel, useI18n } from '../i18n';
import {
    FeedbackNotice,
    Participant,
    ParticipantCounts,
    ParticipantStatus,
    StatusFilter,
} from '../types';

interface SettingsProps {
    participants: Participant[];
    counts: ParticipantCounts;
    storagePath: string;
    replaceOnImport: boolean;
    onChangeReplaceOnImport: (replace: boolean) => void;
    isUploading: boolean;
    feedback: FeedbackNotice | null;
    onDismissFeedback: () => void;
    onNativeFileUpload: () => void;
    onImportFile: (file: File) => Promise<void>;
    onStatusChange: (participantId: string, newStatus: ParticipantStatus) => void;
    onResetAllStatuses: () => void;
    onClearAllParticipants: () => void;
}

export function Settings({
    participants,
    counts,
    storagePath,
    replaceOnImport,
    onChangeReplaceOnImport,
    isUploading,
    feedback,
    onDismissFeedback,
    onNativeFileUpload,
    onImportFile,
    onStatusChange,
    onResetAllStatuses,
    onClearAllParticipants,
}: SettingsProps) {
    const { locale, setLocale, t } = useI18n();
    const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const fileInputRef = useRef<HTMLInputElement | null>(null);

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

    async function handleSelectedFile(file: File) {
        try {
            await onImportFile(file);
        } finally {
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    }

    function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (file) {
            void handleSelectedFile(file);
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
            void handleSelectedFile(file);
        }
    }

    return (
        <section className="devfest-card" aria-label={t.settings.sectionAriaLabel}>
            <div className="card-window-bar">
                <div className="window-dots" aria-hidden="true">
                    <span className="window-dot blue" />
                    <span className="window-dot red" />
                    <span className="window-dot yellow" />
                    <span className="window-dot green" />
                </div>
                <span>{t.settings.windowBar}</span>
            </div>

            <div className="card-body">
                <h2 className="stage-headline">{t.settings.headline}</h2>

                <div className="settings-layout">
                    {feedback && (
                        <div className={`feedback-banner ${feedback.type}`} role="status">
                            <span>
                                {feedback.type === 'success' ? '✅ ' : '⚠️ '}
                                {formatFeedbackNotice(feedback, t)}
                            </span>
                            <button
                                type="button"
                                className="banner-dismiss"
                                onClick={onDismissFeedback}
                            >
                                {t.common.dismiss}
                            </button>
                        </div>
                    )}

                    {/* Application Language Preference Panel */}
                    <div className="language-panel">
                        <div className="language-panel-info">
                            <h3 className="upload-title">
                                <span>🌐</span>
                                <span>{t.settings.languageTitle}</span>
                            </h3>
                            <p className="language-subtitle">{t.settings.languageSubtitle}</p>
                        </div>

                        <div
                            className="import-mode-toggle"
                            role="group"
                            aria-label={t.settings.languageGroupAriaLabel}
                        >
                            <button
                                type="button"
                                className={`mode-btn ${locale === 'en' ? 'active' : ''}`}
                                aria-pressed={locale === 'en'}
                                onClick={() => setLocale('en')}
                            >
                                {t.settings.languageOptionEN}
                            </button>
                            <button
                                type="button"
                                className={`mode-btn ${locale === 'pt-BR' ? 'active' : ''}`}
                                aria-pressed={locale === 'pt-BR'}
                                onClick={() => setLocale('pt-BR')}
                            >
                                {t.settings.languageOptionPTBR}
                            </button>
                        </div>
                    </div>

                    {/* US-2.1: Upload Participants Panel */}
                    <div className="upload-panel">
                        <div className="upload-header-row">
                            <h3 className="upload-title">
                                <span>📥</span>
                                <span>{t.settings.uploadTitle}</span>
                            </h3>

                            <div
                                className="import-mode-toggle"
                                role="group"
                                aria-label={t.settings.importModeAriaLabel}
                            >
                                <button
                                    type="button"
                                    className={`mode-btn ${!replaceOnImport ? 'active' : ''}`}
                                    onClick={() => onChangeReplaceOnImport(false)}
                                >
                                    {t.settings.appendMode}
                                </button>
                                <button
                                    type="button"
                                    className={`mode-btn ${replaceOnImport ? 'active' : ''}`}
                                    onClick={() => onChangeReplaceOnImport(true)}
                                >
                                    {t.settings.replaceMode}
                                </button>
                            </div>
                        </div>

                        <div className="upload-actions-grid">
                            {/* Option 1: Wails Native OS File Dialog */}
                            <div className="native-picker-box">
                                <div>
                                    <span className="box-badge">{t.settings.nativePickerBadge}</span>
                                    <h4 className="box-heading">{t.settings.nativePickerHeading}</h4>
                                    <p className="box-text">{t.settings.nativePickerText}</p>
                                </div>
                                <button
                                    type="button"
                                    className="devfest-btn primary"
                                    onClick={onNativeFileUpload}
                                    disabled={isUploading}
                                >
                                    <span>🗂️</span>
                                    <span>
                                        {isUploading
                                            ? t.settings.nativePickerImporting
                                            : t.settings.nativePickerBtn}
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
                                <span className="box-badge green">{t.settings.dropzoneBadge}</span>
                                <h4 className="box-heading">{t.settings.dropzoneHeading}</h4>
                                <p className="box-text">
                                    {t.settings.dropzoneTextPrefix}
                                    <strong>{t.status.participantBadge}</strong>
                                    {t.settings.dropzoneTextSuffix}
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
                                <strong>{t.settings.supportedFormatsLabel}</strong>{' '}
                                {t.settings.supportedFormatsPrefix}
                                <code>.txt</code>
                                {t.settings.supportedFormatsOr}
                                <code>.csv</code>
                                {t.settings.supportedFormatsSuffix}
                            </span>
                            <span>
                                {t.settings.currentlyLoadedPrefix}
                                <strong>{participants.length}</strong>{' '}
                                {t.settings.currentlyLoadedUnit(participants.length)}
                            </span>
                        </div>

                        {storagePath && (
                            <div className="persistence-bar" title={t.settings.persistenceTitle}>
                                <span>{t.settings.persistenceLabel}</span>
                                <code className="persistence-path">{storagePath}</code>
                            </div>
                        )}
                    </div>

                    {/* US-3.1: Participant Directory Panel (View, Search & Filter by Status) */}
                    <div className="directory-panel">
                        <div className="directory-header-row">
                            <h3 className="directory-title">
                                <span>👥</span>
                                <span>{t.settings.directoryTitle}</span>
                            </h3>
                            <div className="directory-header-actions">
                                <span className="code-pill blue">
                                    {t.settings.showingCount(
                                        filteredParticipants.length,
                                        participants.length
                                    )}
                                </span>
                                <button
                                    type="button"
                                    className="bulk-action-btn reset"
                                    onClick={onResetAllStatuses}
                                    disabled={
                                        participants.length === 0 ||
                                        (counts.winners === 0 && counts.absent === 0)
                                    }
                                    title={t.settings.resetAllTitle}
                                >
                                    <span>↺</span>
                                    <span>{t.settings.resetAllBtn}</span>
                                </button>
                                <button
                                    type="button"
                                    className="bulk-action-btn clear"
                                    onClick={onClearAllParticipants}
                                    disabled={participants.length === 0}
                                    title={t.settings.clearListTitle}
                                >
                                    <span>🗑️</span>
                                    <span>{t.settings.clearListBtn}</span>
                                </button>
                            </div>
                        </div>

                        {/* Search & Status Filter Toolbar */}
                        <div className="directory-toolbar">
                            <div className="search-box">
                                <input
                                    type="text"
                                    className="search-input"
                                    placeholder={t.settings.searchPlaceholder}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    aria-label={t.settings.searchAriaLabel}
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        className="search-clear-btn"
                                        onClick={() => setSearchQuery('')}
                                        title={t.settings.clearSearchTitle}
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            <div
                                className="filter-pills"
                                role="group"
                                aria-label={t.settings.filterGroupAriaLabel}
                            >
                                <button
                                    type="button"
                                    className={`filter-pill-btn all ${
                                        statusFilter === 'all' ? 'active' : ''
                                    }`}
                                    onClick={() => setStatusFilter('all')}
                                >
                                    <span>{t.status.all}</span>
                                    <span className="filter-count">{participants.length}</span>
                                </button>
                                <button
                                    type="button"
                                    className={`filter-pill-btn participant ${
                                        statusFilter === 'participant' ? 'active' : ''
                                    }`}
                                    onClick={() => setStatusFilter('participant')}
                                >
                                    <span>{t.status.participant}</span>
                                    <span className="filter-count">{counts.eligible}</span>
                                </button>
                                <button
                                    type="button"
                                    className={`filter-pill-btn winner ${
                                        statusFilter === 'winner' ? 'active' : ''
                                    }`}
                                    onClick={() => setStatusFilter('winner')}
                                >
                                    <span>{t.status.winner}</span>
                                    <span className="filter-count">{counts.winners}</span>
                                </button>
                                <button
                                    type="button"
                                    className={`filter-pill-btn absent ${
                                        statusFilter === 'absent' ? 'active' : ''
                                    }`}
                                    onClick={() => setStatusFilter('absent')}
                                >
                                    <span>{t.status.absent}</span>
                                    <span className="filter-count">{counts.absent}</span>
                                </button>
                            </div>
                        </div>

                        {/* Participants Table or Empty State */}
                        {participants.length === 0 ? (
                            <div className="directory-empty">
                                <h4 className="directory-empty-title">
                                    {t.settings.emptyDirectoryTitle}
                                </h4>
                                <p className="directory-empty-text">
                                    {t.settings.emptyDirectoryPrefix}
                                    <code>.csv</code>
                                    {t.settings.emptyDirectoryOr}
                                    <code>.txt</code>
                                    {t.settings.emptyDirectoryMiddle}
                                    <code>sample-participants.csv</code>
                                    {t.settings.emptyDirectorySuffix}
                                </p>
                            </div>
                        ) : filteredParticipants.length === 0 ? (
                            <div className="directory-empty">
                                <h4 className="directory-empty-title">
                                    {t.settings.noMatchesTitle}
                                </h4>
                                <p className="directory-empty-text">{t.settings.noMatchesText}</p>
                                <button
                                    type="button"
                                    className="devfest-btn secondary"
                                    onClick={() => {
                                        setSearchQuery('');
                                        setStatusFilter('all');
                                    }}
                                >
                                    {t.settings.resetFiltersBtn}
                                </button>
                            </div>
                        ) : (
                            <div className="table-container">
                                <table
                                    className="participants-table"
                                    aria-label={t.settings.tableAriaLabel}
                                >
                                    <thead>
                                        <tr>
                                            <th className="col-index">#</th>
                                            <th>{t.settings.colParticipantName}</th>
                                            <th>{t.settings.colStatus}</th>
                                            <th>{t.settings.colChangeStatus}</th>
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
                                                        <span>
                                                            {getStatusBadgeLabel(p.status, t)}
                                                        </span>
                                                    </span>
                                                </td>
                                                <td>
                                                    <select
                                                        className="status-select"
                                                        value={p.status}
                                                        aria-label={t.settings.changeStatusAriaLabel(
                                                            p.name
                                                        )}
                                                        onChange={(e) =>
                                                            onStatusChange(
                                                                p.id,
                                                                e.target.value as ParticipantStatus
                                                            )
                                                        }
                                                    >
                                                        <option value="participant">
                                                            {t.status.participantBadge}
                                                        </option>
                                                        <option value="winner">
                                                            {t.status.winnerBadge}
                                                        </option>
                                                        <option value="absent">
                                                            {t.status.absentBadge}
                                                        </option>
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
    );
}
