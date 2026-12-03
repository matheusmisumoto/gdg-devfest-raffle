import { ChangeEvent, DragEvent, useMemo, useRef, useState } from 'react';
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
        <section className="devfest-card" aria-label="Settings and Participants">
            <div className="card-window-bar">
                <div className="window-dots" aria-hidden="true">
                    <span className="window-dot blue" />
                    <span className="window-dot red" />
                    <span className="window-dot yellow" />
                    <span className="window-dot green" />
                </div>
                <span>settings_participants.go — Participant Management</span>
            </div>

            <div className="card-body">
                <span className="stage-tag yellow">&lt;Settings total={participants.length} /&gt;</span>
                <h2 className="stage-headline">Participants &amp; Settings</h2>

                <div className="settings-layout">
                    {feedback && (
                        <div className={`feedback-banner ${feedback.type}`} role="status">
                            <span>
                                {feedback.type === 'success' ? '✅ ' : '⚠️ '}
                                {feedback.message}
                            </span>
                            <button
                                type="button"
                                className="banner-dismiss"
                                onClick={onDismissFeedback}
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    {/* US-2.1: Upload Participants Panel */}
                    <div className="upload-panel">
                        <div className="upload-header-row">
                            <h3 className="upload-title">
                                <span>📥</span>
                                <span>Upload Participant List (.csv or .txt)</span>
                            </h3>

                            <div className="import-mode-toggle" role="group" aria-label="Import mode">
                                <button
                                    type="button"
                                    className={`mode-btn ${!replaceOnImport ? 'active' : ''}`}
                                    onClick={() => onChangeReplaceOnImport(false)}
                                >
                                    + Append to List
                                </button>
                                <button
                                    type="button"
                                    className={`mode-btn ${replaceOnImport ? 'active' : ''}`}
                                    onClick={() => onChangeReplaceOnImport(true)}
                                >
                                    ↻ Replace List
                                </button>
                            </div>
                        </div>

                        <div className="upload-actions-grid">
                            {/* Option 1: Wails Native OS File Dialog */}
                            <div className="native-picker-box">
                                <div>
                                    <span className="box-badge">Wails runtime.OpenFileDialog</span>
                                    <h4 className="box-heading">Native OS File Picker</h4>
                                    <p className="box-text">
                                        Opens the native macOS/Windows/Linux file dialog directly from Go and reads
                                        your attendee file from disk.
                                    </p>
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
                                            ? 'Importing...'
                                            : 'Choose .CSV / .TXT via Native Dialog'}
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
                                <span className="box-badge green">Drag &amp; Drop / Browse</span>
                                <h4 className="box-heading">Drop .CSV or .TXT File Here</h4>
                                <p className="box-text">
                                    Or click to browse from your computer. New entries default to{' '}
                                    <strong>participant</strong> status.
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
                                <strong>Supported formats:</strong> One participant name per line (
                                <code>.txt</code> or <code>.csv</code>).
                            </span>
                            <span>
                                Currently loaded: <strong>{participants.length}</strong> participants
                            </span>
                        </div>

                        {storagePath && (
                            <div className="persistence-bar" title="Automatic local JSON persistence via Go os.UserConfigDir()">
                                <span>💾 Auto-saved locally to disk:</span>
                                <code className="persistence-path">{storagePath}</code>
                            </div>
                        )}
                    </div>

                    {/* US-3.1: Participant Directory Panel (View, Search & Filter by Status) */}
                    <div className="directory-panel">
                        <div className="directory-header-row">
                            <h3 className="directory-title">
                                <span>👥</span>
                                <span>Participant Directory</span>
                            </h3>
                            <div className="directory-header-actions">
                                <span className="code-pill blue">
                                    Showing {filteredParticipants.length} of {participants.length}
                                </span>
                                <button
                                    type="button"
                                    className="bulk-action-btn reset"
                                    onClick={onResetAllStatuses}
                                    disabled={
                                        participants.length === 0 ||
                                        (counts.winners === 0 && counts.absent === 0)
                                    }
                                    title="Reset all winners & absent participants back to eligible (Wails runtime.MessageDialog)"
                                >
                                    <span>↺</span>
                                    <span>Reset All Statuses</span>
                                </button>
                                <button
                                    type="button"
                                    className="bulk-action-btn clear"
                                    onClick={onClearAllParticipants}
                                    disabled={participants.length === 0}
                                    title="Remove all participants from the list (Wails runtime.MessageDialog)"
                                >
                                    <span>🗑️</span>
                                    <span>Clear List</span>
                                </button>
                            </div>
                        </div>

                        {/* Search & Status Filter Toolbar */}
                        <div className="directory-toolbar">
                            <div className="search-box">
                                <input
                                    type="text"
                                    className="search-input"
                                    placeholder="Search participants by name..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    aria-label="Search participants"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        className="search-clear-btn"
                                        onClick={() => setSearchQuery('')}
                                        title="Clear search"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            <div className="filter-pills" role="group" aria-label="Filter by participant status">
                                <button
                                    type="button"
                                    className={`filter-pill-btn all ${statusFilter === 'all' ? 'active' : ''}`}
                                    onClick={() => setStatusFilter('all')}
                                >
                                    <span>All</span>
                                    <span className="filter-count">{participants.length}</span>
                                </button>
                                <button
                                    type="button"
                                    className={`filter-pill-btn participant ${statusFilter === 'participant' ? 'active' : ''}`}
                                    onClick={() => setStatusFilter('participant')}
                                >
                                    <span>Participant</span>
                                    <span className="filter-count">{counts.eligible}</span>
                                </button>
                                <button
                                    type="button"
                                    className={`filter-pill-btn winner ${statusFilter === 'winner' ? 'active' : ''}`}
                                    onClick={() => setStatusFilter('winner')}
                                >
                                    <span>Winner</span>
                                    <span className="filter-count">{counts.winners}</span>
                                </button>
                                <button
                                    type="button"
                                    className={`filter-pill-btn absent ${statusFilter === 'absent' ? 'active' : ''}`}
                                    onClick={() => setStatusFilter('absent')}
                                >
                                    <span>Absent</span>
                                    <span className="filter-count">{counts.absent}</span>
                                </button>
                            </div>
                        </div>

                        {/* Participants Table or Empty State */}
                        {participants.length === 0 ? (
                            <div className="directory-empty">
                                <h4 className="directory-empty-title">No Participants Loaded Yet</h4>
                                <p className="directory-empty-text">
                                    Upload a <code>.csv</code> or <code>.txt</code> attendee list above (such as{' '}
                                    <code>sample-participants.csv</code>) to view everyone here.
                                </p>
                            </div>
                        ) : filteredParticipants.length === 0 ? (
                            <div className="directory-empty">
                                <h4 className="directory-empty-title">No Matching Participants</h4>
                                <p className="directory-empty-text">
                                    No participants match your current search or status filter.
                                </p>
                                <button
                                    type="button"
                                    className="devfest-btn secondary"
                                    onClick={() => {
                                        setSearchQuery('');
                                        setStatusFilter('all');
                                    }}
                                >
                                    Reset Filters
                                </button>
                            </div>
                        ) : (
                            <div className="table-container">
                                <table className="participants-table" aria-label="Participants list">
                                    <thead>
                                        <tr>
                                            <th className="col-index">#</th>
                                            <th>Participant Name</th>
                                            <th>Status</th>
                                            <th>Change Status</th>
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
                                                        <span>{p.status}</span>
                                                    </span>
                                                </td>
                                                <td>
                                                    <select
                                                        className="status-select"
                                                        value={p.status}
                                                        aria-label={`Change status for ${p.name}`}
                                                        onChange={(e) =>
                                                            onStatusChange(
                                                                p.id,
                                                                e.target.value as ParticipantStatus
                                                            )
                                                        }
                                                    >
                                                        <option value="participant">participant</option>
                                                        <option value="winner">winner</option>
                                                        <option value="absent">absent</option>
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
