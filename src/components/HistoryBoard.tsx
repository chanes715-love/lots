import { useState } from 'react';
import { formatBallNumber, type DrawnRecord } from '../domain/types';

interface HistoryBoardProps {
  history: DrawnRecord[];
  endNumber: number;
  disabled: boolean;
  onSelectRecord: (record: DrawnRecord) => void;
  onClearHistory: () => void;
}

export function HistoryBoard({
  history,
  endNumber,
  disabled,
  onSelectRecord,
  onClearHistory,
}: HistoryBoardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (history.length === 0) return;
    const text = history
      .map((item) => `第${item.drawIndex}抽：${formatBallNumber(item.number, endNumber)}號`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="panel-card history-card" aria-label="已抽出號碼紀錄">
      <div className="panel-header">
        <div className="history-title-group">
          <h2 className="panel-title">已抽出號碼紀錄</h2>
          <span className="history-count-badge">{history.length} 顆</span>
          <span className="history-saved-badge" title="抽號紀錄與剩餘球池會自動保存在本機瀏覽器中，重新整理不會遺失">
            已自動保存
          </span>
        </div>

        {history.length > 0 && (
          <div className="history-actions">
            <button
              type="button"
              className="ghost-action-btn"
              onClick={handleCopy}
            >
              {copied ? '已複製 ✓' : '複製名單'}
            </button>
            <button
              type="button"
              className="ghost-action-btn ghost-action-btn--danger"
              disabled={disabled}
              onClick={onClearHistory}
            >
              清空重抽
            </button>
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <p className="history-empty-note">
          尚未抽出任何號碼球，拉下紅色手柄後抽出的號碼會依序記錄在這裡。
        </p>
      ) : (
        <ol className="history-chip-grid">
          {history.map((item, idx) => {
            const isLatest = idx === 0;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`history-ball-chip${isLatest ? ' history-ball-chip--latest' : ''}`}
                  style={{
                    ['--chip-accent' as string]: item.theme.top,
                  }}
                  onClick={() => onSelectRecord(item)}
                  title={`第 ${item.drawIndex} 抽・${item.number} 號（點擊放大檢視）`}
                >
                  <span className="history-ball-seq">#{item.drawIndex}</span>
                  <span className="history-ball-num">
                    {formatBallNumber(item.number, endNumber)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
