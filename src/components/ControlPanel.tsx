import { useEffect, useState } from 'react';
import type { DrawMode } from '../domain/types';

interface ControlPanelProps {
  ballCount: number;
  startNumber: number;
  drawMode: DrawMode;
  drawnCount: number;
  disabled: boolean;
  onApplyConfig: (nextBallCount: number, nextStartNumber: number) => void;
  onChangeDrawMode: (mode: DrawMode) => void;
  onRefillAll: () => void;
}

const PRESET_COUNTS = [10, 20, 30, 40, 50, 100];
const MIN_BALLS = 1;
const MAX_BALLS = 200;

export function ControlPanel({
  ballCount,
  startNumber,
  drawMode,
  drawnCount,
  disabled,
  onApplyConfig,
  onChangeDrawMode,
  onRefillAll,
}: ControlPanelProps) {
  const [draftCount, setDraftCount] = useState<string>(String(ballCount));
  const [draftStart, setDraftStart] = useState<string>(String(startNumber));

  useEffect(() => {
    setDraftCount(String(ballCount));
  }, [ballCount]);

  useEffect(() => {
    setDraftStart(String(startNumber));
  }, [startNumber]);

  const parsedCount = Math.max(
    MIN_BALLS,
    Math.min(MAX_BALLS, Math.floor(Number(draftCount) || ballCount))
  );
  const parsedStart = Math.max(
    0,
    Math.min(9999, Math.floor(Number(draftStart) || 0))
  );

  const hasPendingChange = parsedCount !== ballCount || parsedStart !== startNumber;

  const commitCountImmediate = (nextCount: number) => {
    const clamped = Math.max(MIN_BALLS, Math.min(MAX_BALLS, nextCount));
    setDraftCount(String(clamped));
    onApplyConfig(clamped, parsedStart);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setDraftCount(String(parsedCount));
    setDraftStart(String(parsedStart));
    onApplyConfig(parsedCount, parsedStart);
  };

  return (
    <section className="panel-card" aria-label="號碼球設定">
      <div className="panel-header">
        <h2 className="panel-title">號碼球裝填設定</h2>
        <span className="panel-range-pill">
          範圍 {parsedStart} ~ {parsedStart + parsedCount - 1}
        </span>
      </div>

      <form className="config-form" onSubmit={handleSubmitForm}>
        <div className="config-grid">
          <div className="field-group">
            <label htmlFor="ball-count-input" className="field-label">
              號碼球總數（1–200 顆）
            </label>
            <div className="stepper-row">
              <button
                type="button"
                className="stepper-btn"
                disabled={disabled || parsedCount <= MIN_BALLS}
                onClick={() => commitCountImmediate(parsedCount - 1)}
                aria-label="減少 1 顆號碼球"
              >
                −
              </button>
              <input
                id="ball-count-input"
                type="number"
                min={MIN_BALLS}
                max={MAX_BALLS}
                value={draftCount}
                disabled={disabled}
                onChange={(e) => setDraftCount(e.target.value)}
                onBlur={() => {
                  setDraftCount(String(parsedCount));
                  if (drawnCount === 0 && hasPendingChange) {
                    onApplyConfig(parsedCount, parsedStart);
                  }
                }}
                className="number-input"
              />
              <button
                type="button"
                className="stepper-btn"
                disabled={disabled || parsedCount >= MAX_BALLS}
                onClick={() => commitCountImmediate(parsedCount + 1)}
                aria-label="增加 1 顆號碼球"
              >
                +
              </button>
            </div>
          </div>

          <div className="field-group field-group--compact">
            <label htmlFor="start-number-input" className="field-label">
              起始號碼
            </label>
            <input
              id="start-number-input"
              type="number"
              min={0}
              max={9999}
              value={draftStart}
              disabled={disabled}
              onChange={(e) => setDraftStart(e.target.value)}
              onBlur={() => {
                setDraftStart(String(parsedStart));
                if (drawnCount === 0 && hasPendingChange) {
                  onApplyConfig(parsedCount, parsedStart);
                }
              }}
              className="number-input"
            />
          </div>
        </div>

        {/* One-click quick ball count presets */}
        <div className="preset-row" role="group" aria-label="常用球數快速選擇">
          {PRESET_COUNTS.map((count) => {
            const active = ballCount === count && !hasPendingChange;
            return (
              <button
                key={count}
                type="button"
                disabled={disabled}
                className={`preset-chip${active ? ' preset-chip--active' : ''}`}
                onClick={() => commitCountImmediate(count)}
              >
                {count} 顆
              </button>
            );
          })}
        </div>

        {hasPendingChange && (
          <button type="submit" disabled={disabled} className="apply-config-btn">
            套用新設定並重新裝填 {parsedCount} 顆球
          </button>
        )}
      </form>

      {/* Draw mode + Refill row */}
      <div className="panel-divider" />

      <div className="mode-and-reset-row">
        <div className="segmented-toggle" role="radiogroup" aria-label="抽球規則">
          <button
            type="button"
            role="radio"
            aria-checked={drawMode === 'no-repeat'}
            disabled={disabled}
            className={`seg-btn${drawMode === 'no-repeat' ? ' seg-btn--active' : ''}`}
            onClick={() => onChangeDrawMode('no-repeat')}
          >
            抽出不放回
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={drawMode === 'with-replacement'}
            disabled={disabled}
            className={`seg-btn${drawMode === 'with-replacement' ? ' seg-btn--active' : ''}`}
            onClick={() => onChangeDrawMode('with-replacement')}
          >
            放回可重複
          </button>
        </div>

        <button
          type="button"
          className="refill-btn"
          disabled={disabled}
          onClick={onRefillAll}
        >
          ↻ 重新裝球
        </button>
      </div>
    </section>
  );
}
