import { formatBallNumber, type DrawnRecord, type GachaponPhase } from '../domain/types';

interface ResultStageProps {
  lastRecord: DrawnRecord | null;
  phase: GachaponPhase;
  totalBalls: number;
  remainingCount: number;
  startNumber: number;
  endNumber: number;
  autoSpotlight: boolean;
  onToggleAutoSpotlight: () => void;
  onOpenSpotlight: () => void;
}

export function ResultStage({
  lastRecord,
  phase,
  totalBalls,
  remainingCount,
  startNumber,
  endNumber,
  autoSpotlight,
  onToggleAutoSpotlight,
  onOpenSpotlight,
}: ResultStageProps) {
  const isDrawing = phase === 'pulling' || phase === 'tumbling' || phase === 'dispensing';
  const isFreshReveal = phase === 'revealed' && lastRecord !== null;

  return (
    <section className="result-stage-card" aria-label="最新抽出號碼看板">
      {/* Classic thin airmail diagonal header trim */}
      <div className="airmail-ribbon" aria-hidden="true" />

      <div className="result-card-header">
        <div className="result-eyebrow-group">
          <span className="postal-badge-dot" aria-hidden="true" />
          <span className="result-eyebrow">最新抽出號碼</span>
          {lastRecord && !isDrawing && (
            <span className="result-order-tag">第 {lastRecord.drawIndex} 抽</span>
          )}
        </div>

        <div className="result-header-actions">
          <label className="auto-spotlight-toggle" title="開獎後自動放大全螢幕特寫">
            <input
              type="checkbox"
              checked={autoSpotlight}
              onChange={onToggleAutoSpotlight}
            />
            <span>開獎彈出特寫</span>
          </label>
          {lastRecord && (
            <button
              type="button"
              className="spotlight-btn"
              onClick={onOpenSpotlight}
            >
              全螢幕特寫
            </button>
          )}
        </div>
      </div>

      {/* Perforated Postage Stamp Display Frame */}
      <div
        className={`stamp-display-frame${isFreshReveal ? ' stamp-display-frame--stamped' : ''}${
          isDrawing ? ' stamp-display-frame--rolling' : ''
        }`}
        role="status"
        aria-live="assertive"
      >
        {/* Decorative postmark seal */}
        {lastRecord && !isDrawing && (
          <div className="postmark-seal" aria-hidden="true">
            <span className="postmark-seal-top">郵政扭蛋</span>
            <span className="postmark-seal-mid">NO.{lastRecord.drawIndex}</span>
            <span className="postmark-seal-bot">{lastRecord.timestamp}</span>
          </div>
        )}

        {isDrawing ? (
          <div className="stamp-drawing-state">
            <div className="stamp-spinner-capsules" aria-hidden="true">
              <span className="mini-cap mini-cap--1" />
              <span className="mini-cap mini-cap--2" />
              <span className="mini-cap mini-cap--3" />
            </div>
            <div className="stamp-drawing-label">
              {phase === 'pulling'
                ? '拉下紅色郵箱手柄…'
                : phase === 'tumbling'
                  ? '號碼球高速攪拌中…'
                  : '號碼球正在掉出投遞口…'}
            </div>
          </div>
        ) : lastRecord ? (
          <div className="stamp-number-wrap" key={lastRecord.id}>
            <div className="stamp-number-prefix">BALL NUMBER</div>
            <div className="stamp-number-hero">
              {formatBallNumber(lastRecord.number, endNumber)}
            </div>
            <div className="stamp-capsule-meta">
              <span
                className="stamp-capsule-swatch"
                style={{ backgroundColor: lastRecord.theme.top }}
                aria-hidden="true"
              />
              <span>
                {lastRecord.theme.name}扭蛋・號碼 {lastRecord.number} 號
              </span>
            </div>
          </div>
        ) : (
          <div className="stamp-empty-state">
            <div className="stamp-empty-num">--</div>
            <div className="stamp-empty-text">
              已裝填 <strong>{totalBalls}</strong> 顆號碼球（
              {formatBallNumber(startNumber, endNumber)} ~ {formatBallNumber(endNumber, endNumber)}）
            </div>
            <div className="stamp-empty-sub">往下拉動扭蛋機右側紅色手柄開始抽號</div>
          </div>
        )}
      </div>

      {/* Concise pool progress bar */}
      <div className="pool-meter">
        <div className="pool-meter-row">
          <span className="pool-meter-label">郵箱球池狀態</span>
          <span className="pool-meter-value">
            剩餘 <strong>{remainingCount}</strong> / {totalBalls} 顆
          </span>
        </div>
        <div className="pool-progress-track" aria-hidden="true">
          <div
            className="pool-progress-fill"
            style={{
              width: `${totalBalls > 0 ? Math.round((remainingCount / totalBalls) * 100) : 0}%`,
            }}
          />
        </div>
      </div>
    </section>
  );
}
