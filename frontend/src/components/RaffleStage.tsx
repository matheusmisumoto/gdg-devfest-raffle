import { formatFeedbackNotice, getStatusBadgeLabel, useI18n } from '../i18n';
import { FeedbackNotice, Participant, ParticipantCounts } from '../types';

interface RaffleStageProps {
    totalParticipants: number;
    counts: ParticipantCounts;
    isDrawing: boolean;
    rollingParticipant: Participant | null;
    currentWinner: Participant | null;
    drawnHistory: Participant[];
    feedback: FeedbackNotice | null;
    onDismissFeedback: () => void;
    onDrawWinner: () => void;
    onMarkWinnerAbsent: () => void;
    onOpenSettings: () => void;
}

export function RaffleStage({
    totalParticipants,
    counts,
    isDrawing,
    rollingParticipant,
    currentWinner,
    drawnHistory,
    feedback,
    onDismissFeedback,
    onDrawWinner,
    onMarkWinnerAbsent,
    onOpenSettings,
}: RaffleStageProps) {
    const { t } = useI18n();

    return (
        <section className="devfest-card" aria-label={t.stage.sectionAriaLabel}>
            <div className="card-window-bar">
                <div className="window-dots" aria-hidden="true">
                    <span className="window-dot blue" />
                    <span className="window-dot red" />
                    <span className="window-dot yellow" />
                    <span className="window-dot green" />
                </div>
                <span>{t.stage.windowBar}</span>
            </div>

            <div className="card-body">
                <span className="stage-tag">
                    &lt;RaffleStage eligible={counts.eligible} winners={counts.winners} /&gt;
                </span>
                <h2 className="stage-headline">{t.stage.headline}</h2>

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

                {/* Name Randomizer & Absent Stage Display */}
                {isDrawing && rollingParticipant ? (
                    <div className="raffle-stage-box rolling" aria-live="polite">
                        <span className="reel-status-pill">{t.stage.pillRandomizing}</span>
                        <div className="reel-name">{rollingParticipant.name}</div>
                    </div>
                ) : currentWinner && currentWinner.status === 'winner' ? (
                    <div className="raffle-stage-box winner-revealed" aria-live="polite">
                        <span className="reel-status-pill winner">{t.stage.pillWinner}</span>
                        <div className="reel-name">{currentWinner.name}</div>
                    </div>
                ) : currentWinner && currentWinner.status === 'absent' ? (
                    <div className="raffle-stage-box absent-revealed" aria-live="polite">
                        <span className="reel-status-pill absent">{t.stage.pillAbsent}</span>
                        <div className="reel-name absent">{currentWinner.name}</div>
                        <p className="stage-description">
                            {counts.eligible > 0
                                ? t.stage.absentWithPool(currentWinner.name)
                                : t.stage.absentPoolEmpty(currentWinner.name)}
                        </p>
                    </div>
                ) : (
                    <div className="raffle-stage-box">
                        <span className="reel-status-pill">
                            {totalParticipants === 0
                                ? t.stage.pillAwaitingList
                                : counts.eligible === 0
                                ? t.stage.pillAllCompleted
                                : t.stage.pillReady}
                        </span>
                        <p className="stage-description">
                            {totalParticipants === 0
                                ? t.stage.emptyListDesc
                                : counts.eligible === 0
                                ? t.stage.allCompletedDesc
                                : t.stage.eligiblePoolDesc(counts.eligible)}
                        </p>
                    </div>
                )}

                {/* Stage CTA Actions */}
                <div className="stage-actions-row">
                    {totalParticipants === 0 ? (
                        <button
                            type="button"
                            className="devfest-btn secondary"
                            onClick={onOpenSettings}
                        >
                            <span>📂</span>
                            <span>{t.stage.ctaGoToSettingsUpload}</span>
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                className="devfest-btn draw-cta"
                                onClick={onDrawWinner}
                                disabled={isDrawing || counts.eligible === 0}
                            >
                                <span>🎰</span>
                                <span>
                                    {isDrawing
                                        ? t.stage.ctaDrawing
                                        : currentWinner?.status === 'absent'
                                        ? t.stage.ctaDrawReplacement
                                        : currentWinner?.status === 'winner'
                                        ? t.stage.ctaDrawNext
                                        : t.stage.ctaDraw}
                                </span>
                            </button>

                            {currentWinner && currentWinner.status === 'winner' && !isDrawing && (
                                <button
                                    type="button"
                                    className="devfest-btn absent-cta"
                                    onClick={onMarkWinnerAbsent}
                                    title={t.stage.ctaMarkAbsentTitle}
                                >
                                    <span>🚫</span>
                                    <span>{t.stage.ctaMarkAbsent}</span>
                                </button>
                            )}
                        </>
                    )}

                    {totalParticipants > 0 && counts.eligible === 0 && !isDrawing && (
                        <button
                            type="button"
                            className="devfest-btn secondary"
                            onClick={onOpenSettings}
                        >
                            <span>⚙️</span>
                            <span>{t.stage.ctaManageInSettings}</span>
                        </button>
                    )}
                </div>

                {/* Session Winners Strip */}
                {drawnHistory.length > 0 && (
                    <div className="session-history" aria-label={t.stage.historyAriaLabel}>
                        <span className="session-history-label">
                            {t.stage.historyLabel(drawnHistory.length)}
                        </span>
                        <div className="session-history-chips">
                            {drawnHistory.map((item) => (
                                <span
                                    key={item.id}
                                    className={`history-chip ${item.status}`}
                                    title={t.stage.historyChipTitle(
                                        getStatusBadgeLabel(item.status, t)
                                    )}
                                >
                                    <span>{item.status === 'winner' ? '🏆' : '🚫'}</span>
                                    <span>{item.name}</span>
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
