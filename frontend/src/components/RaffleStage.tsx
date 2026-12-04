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
    return (
        <section className="devfest-card" aria-label="Raffle Stage">
            <div className="card-window-bar">
                <div className="window-dots" aria-hidden="true">
                    <span className="window-dot blue" />
                    <span className="window-dot red" />
                    <span className="window-dot yellow" />
                    <span className="window-dot green" />
                </div>
                <span>raffle_stage.go — DevFest 2026 Edition</span>
            </div>

            <div className="card-body">
                <span className="stage-tag">
                    &lt;RaffleStage eligible={counts.eligible} winners={counts.winners} /&gt;
                </span>
                <h2 className="stage-headline">DevFest Raffle Stage</h2>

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

                {/* Name Randomizer & Absent Stage Display */}
                {isDrawing && rollingParticipant ? (
                    <div className="raffle-stage-box rolling" aria-live="polite">
                        <span className="reel-status-pill">🎲 Randomizing...</span>
                        <div className="reel-name">{rollingParticipant.name}</div>
                    </div>
                ) : currentWinner && currentWinner.status === 'winner' ? (
                    <div className="raffle-stage-box winner-revealed" aria-live="polite">
                        <span className="reel-status-pill winner">🎉 Round Winner!</span>
                        <div className="reel-name">{currentWinner.name}</div>
                    </div>
                ) : currentWinner && currentWinner.status === 'absent' ? (
                    <div className="raffle-stage-box absent-revealed" aria-live="polite">
                        <span className="reel-status-pill absent">🚫 Marked Absent</span>
                        <div className="reel-name absent">{currentWinner.name}</div>
                        <p className="stage-description">
                            {counts.eligible > 0
                                ? `${currentWinner.name} is not present and has been excluded from future rounds. Draw a replacement winner below!`
                                : `${currentWinner.name} was marked absent. No eligible participants remain in the pool.`}
                        </p>
                    </div>
                ) : (
                    <div className="raffle-stage-box">
                        <span className="reel-status-pill">
                            {totalParticipants === 0
                                ? 'Awaiting Participant List'
                                : counts.eligible === 0
                                ? 'All Rounds Completed'
                                : 'Ready to Draw'}
                        </span>
                        <p className="stage-description">
                            {totalParticipants === 0
                                ? 'No participants loaded yet. Open Settings to upload your attendee list and start the raffle!'
                                : counts.eligible === 0
                                ? 'No eligible participants left in the pool. You can reset statuses in Settings to run another raffle.'
                                : `${counts.eligible} eligible ${
                                      counts.eligible === 1 ? 'participant is' : 'participants are'
                                  } in the pool for the next draw.`}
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
                            <span>Go to Settings to Upload Participants</span>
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
                                        ? 'Drawing Winner...'
                                        : currentWinner?.status === 'absent'
                                        ? 'Draw Replacement Winner'
                                        : currentWinner?.status === 'winner'
                                        ? 'Draw Next Round Winner'
                                        : 'Draw Winner'}
                                </span>
                            </button>

                            {currentWinner && currentWinner.status === 'winner' && !isDrawing && (
                                <button
                                    type="button"
                                    className="devfest-btn absent-cta"
                                    onClick={onMarkWinnerAbsent}
                                    title="Mark this round's winner as absent so they cannot participate in future rounds"
                                >
                                    <span>🚫</span>
                                    <span>Mark Winner as Absent</span>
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
                            <span>Manage / Reset in Settings</span>
                        </button>
                    )}
                </div>

                {/* Session Winners Strip */}
                {drawnHistory.length > 0 && (
                    <div className="session-history" aria-label="Previous round results">
                        <span className="session-history-label">
                            Round History ({drawnHistory.length})
                        </span>
                        <div className="session-history-chips">
                            {drawnHistory.map((item) => (
                                <span
                                    key={item.id}
                                    className={`history-chip ${item.status}`}
                                    title={`Status: ${item.status}`}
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
