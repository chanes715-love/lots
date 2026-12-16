import { useEffect } from 'react';
import { formatBallNumber, type DrawnRecord } from '../domain/types';

interface SpotlightModalProps {
  record: DrawnRecord | null;
  endNumber: number;
  machineTitle: string;
  canDrawNext: boolean;
  onClose: () => void;
  onDrawNext: () => void;
}

export function SpotlightModal({
  record,
  endNumber,
  machineTitle,
  canDrawNext,
  onClose,
  onDrawNext,
}: SpotlightModalProps) {
  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  return (
    <div
      className="spotlight-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`抽出號碼 ${record.number} 號特寫`}
      onClick={onClose}
    >
      <div
        className="spotlight-stamp-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="airmail-ribbon" aria-hidden="true" />

        <div className="spotlight-top-bar">
          <span className="spotlight-seq-pill">
            {machineTitle}・第 {record.drawIndex} 抽
          </span>
          <button
            type="button"
            className="spotlight-close-btn"
            onClick={onClose}
            aria-label="關閉特寫"
          >
            ✕
          </button>
        </div>

        <div className="spotlight-body">
          <div
            className="spotlight-capsule-icon"
            style={{
              ['--cap-top' as string]: record.theme.top,
              ['--cap-top-light' as string]: record.theme.topLight,
              ['--cap-bottom' as string]: record.theme.bottom,
            }}
            aria-hidden="true"
          />
          <div className="spotlight-label">開出號碼</div>
          <div className="spotlight-giant-number">
            {formatBallNumber(record.number, endNumber)}
          </div>
          <div className="spotlight-sub">
            {record.theme.name}扭蛋・開獎時間 {record.timestamp}
          </div>
        </div>

        <div className="spotlight-actions">
          <button type="button" className="spotlight-secondary-btn" onClick={onClose}>
            返回扭蛋機
          </button>
          {canDrawNext && (
            <button
              type="button"
              className="spotlight-primary-btn"
              onClick={() => {
                onClose();
                onDrawNext();
              }}
            >
              ⬇ 再抽下一顆
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
