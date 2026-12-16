import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { HistoryBoard } from './components/HistoryBoard';
import { MailboxGachapon } from './components/MailboxGachapon';
import { ResultStage } from './components/ResultStage';
import { SpotlightModal } from './components/SpotlightModal';
import {
  getThemeForBall,
  type DrawMode,
  type DrawnRecord,
  type GachaponPhase,
} from './domain/types';
import { soundEngine } from './services/soundEngine';

const STORAGE_KEY = 'red-mailbox-gachapon:v1';

interface SavedConfig {
  ballCount: number;
  startNumber: number;
  drawMode: DrawMode;
  soundEnabled: boolean;
  autoSpotlight: boolean;
}

function loadSavedConfig(): SavedConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw) as Partial<SavedConfig>;
    return {
      ballCount:
        typeof parsed.ballCount === 'number' && parsed.ballCount >= 1 && parsed.ballCount <= 200
          ? Math.floor(parsed.ballCount)
          : 30,
      startNumber:
        typeof parsed.startNumber === 'number' && parsed.startNumber >= 0 && parsed.startNumber <= 9999
          ? Math.floor(parsed.startNumber)
          : 1,
      drawMode: parsed.drawMode === 'with-replacement' ? 'with-replacement' : 'no-repeat',
      soundEnabled: parsed.soundEnabled !== false,
      autoSpotlight: parsed.autoSpotlight === true,
    };
  } catch {
    return {
      ballCount: 30,
      startNumber: 1,
      drawMode: 'no-repeat',
      soundEnabled: true,
      autoSpotlight: false,
    };
  }
}

function buildBallPool(ballCount: number, startNumber: number): number[] {
  return Array.from({ length: ballCount }, (_, idx) => startNumber + idx);
}

function pickFairIndex(length: number): number {
  if (length <= 1) return 0;
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    const maxUnbiased = Math.floor(0xffffffff / length) * length;
    let value = 0;
    do {
      window.crypto.getRandomValues(arr);
      value = arr[0];
    } while (value >= maxUnbiased);
    return value % length;
  }
  return Math.floor(Math.random() * length);
}

function formatNowTime(): string {
  const d = new Date();
  return d.toLocaleTimeString('zh-TW', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function App() {
  const initialConfig = useMemo(() => loadSavedConfig(), []);
  const [ballCount, setBallCount] = useState<number>(initialConfig.ballCount);
  const [startNumber, setStartNumber] = useState<number>(initialConfig.startNumber);
  const [drawMode, setDrawMode] = useState<DrawMode>(initialConfig.drawMode);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialConfig.soundEnabled);
  const [autoSpotlight, setAutoSpotlight] = useState<boolean>(initialConfig.autoSpotlight);

  const [remainingBalls, setRemainingBalls] = useState<number[]>(() =>
    buildBallPool(initialConfig.ballCount, initialConfig.startNumber)
  );
  const [history, setHistory] = useState<DrawnRecord[]>([]);
  const [phase, setPhase] = useState<GachaponPhase>('idle');
  const [pendingRecord, setPendingRecord] = useState<DrawnRecord | null>(null);
  const [spotlightRecord, setSpotlightRecord] = useState<DrawnRecord | null>(null);
  const [refillBurstId, setRefillBurstId] = useState<number>(0);

  const timersRef = useRef<number[]>([]);
  const autoSpotlightRef = useRef<boolean>(autoSpotlight);
  autoSpotlightRef.current = autoSpotlight;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    soundEngine.setEnabled(soundEnabled);
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ballCount,
          startNumber,
          drawMode,
          soundEnabled,
          autoSpotlight,
        })
      );
    } catch {
      // ignore storage quota failures
    }
  }, [ballCount, startNumber, drawMode, soundEnabled, autoSpotlight]);

  const isBusy = phase === 'pulling' || phase === 'tumbling' || phase === 'dispensing';
  const canDraw = !isBusy && remainingBalls.length > 0;
  const endNumber = startNumber + ballCount - 1;
  const lastRecord = history[0] ?? null;

  const triggerDraw = useCallback(() => {
    if (isBusy || remainingBalls.length === 0) return;

    clearTimers();

    // Fairly choose the winning ball upfront so chute capsule & reveal stay 100% consistent
    const chosenIdx = pickFairIndex(remainingBalls.length);
    const chosenNumber = remainingBalls[chosenIdx];
    const nextRecord: DrawnRecord = {
      id: `${Date.now()}-${chosenNumber}-${history.length + 1}`,
      drawIndex: history.length + 1,
      number: chosenNumber,
      theme: getThemeForBall(chosenNumber),
      timestamp: formatNowTime(),
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    setPendingRecord(nextRecord);
    setPhase('pulling');
    soundEngine.playLeverClick(0.95);

    const pullDuration = reducedMotion ? 80 : 340;
    const tumbleDuration = reducedMotion ? 120 : 1080;
    const dispenseDuration = reducedMotion ? 120 : 720;

    // Step 2: Spring release & vigorous ball tumbling inside glass dome
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('tumbling');
        soundEngine.playSpringRelease();
        soundEngine.playTumbleRattle(tumbleDuration - 80);
      }, pullDuration)
    );

    // Step 3: Remove drawn ball from dome (in no-repeat mode) & drop capsule out of chute
    timersRef.current.push(
      window.setTimeout(() => {
        if (drawMode === 'no-repeat') {
          setRemainingBalls((prev) => {
            const idx = prev.indexOf(chosenNumber);
            if (idx === -1) return prev;
            const copy = [...prev];
            copy.splice(idx, 1);
            return copy;
          });
        }
        setPhase('dispensing');
        soundEngine.playChuteDrop();
      }, pullDuration + tumbleDuration)
    );

    // Step 4: Capsule cracks open & stamps the drawn number prominently on the Reveal Stage
    timersRef.current.push(
      window.setTimeout(() => {
        setHistory((prev) => [nextRecord, ...prev]);
        setPhase('revealed');
        soundEngine.playRevealChime();
        if (autoSpotlightRef.current) {
          setSpotlightRecord(nextRecord);
        }
      }, pullDuration + tumbleDuration + dispenseDuration)
    );
  }, [clearTimers, drawMode, history.length, isBusy, remainingBalls]);

  // Keyboard shortcut: Spacebar to pull the red mailbox lever
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (spotlightRecord) return;
      if (canDraw) {
        e.preventDefault();
        triggerDraw();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canDraw, spotlightRecord, triggerDraw]);

  const handleApplyConfig = (nextCount: number, nextStart: number) => {
    clearTimers();
    setPhase('idle');
    setPendingRecord(null);
    setSpotlightRecord(null);
    setBallCount(nextCount);
    setStartNumber(nextStart);
    setRemainingBalls(buildBallPool(nextCount, nextStart));
    setHistory([]);
    setRefillBurstId((n) => n + 1);
    soundEngine.playRefillCascade();
  };

  const handleRefillAll = () => {
    clearTimers();
    setPhase('idle');
    setPendingRecord(null);
    setSpotlightRecord(null);
    setRemainingBalls(buildBallPool(ballCount, startNumber));
    setHistory([]);
    setRefillBurstId((n) => n + 1);
    soundEngine.playRefillCascade();
  };

  const handleChangeDrawMode = (mode: DrawMode) => {
    setDrawMode(mode);
    if (mode === 'with-replacement' && remainingBalls.length < ballCount) {
      setRemainingBalls(buildBallPool(ballCount, startNumber));
      setRefillBurstId((n) => n + 1);
      soundEngine.playRefillCascade();
    }
  };

  return (
    <div className="app-viewport">
      {/* Subtle architectural brass frame & ambient studio light */}
      <div className="studio-spotlight" aria-hidden="true" />

      <header className="top-bar">
        <div className="brand-lockup">
          <div className="postal-emblem" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
              <rect
                x="3"
                y="6"
                width="22"
                height="16"
                rx="2.5"
                stroke="#FAF5E8"
                strokeWidth="2"
              />
              <path
                d="M4.5 7.8L14 15.2L23.5 7.8"
                stroke="#DFB354"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">紅郵箱扭蛋抽號機</h1>
            <p className="brand-sub">復古鑄鐵紅郵箱 × 動態物理號碼球拉桿扭蛋</p>
          </div>
        </div>

        <div className="top-bar-actions">
          <button
            type="button"
            className={`sound-pill${soundEnabled ? ' sound-pill--on' : ''}`}
            aria-pressed={soundEnabled}
            onClick={() => setSoundEnabled((prev) => !prev)}
          >
            {soundEnabled ? '🔊 機械音效：開' : '🔇 機械音效：關'}
          </button>
        </div>
      </header>

      <main className="main-stage-grid">
        {/* Left: Interactive Red Cast-Iron Mailbox Gachapon Machine */}
        <MailboxGachapon
          remainingBalls={remainingBalls}
          maxNumber={endNumber}
          phase={phase}
          canDraw={canDraw}
          pendingRecord={pendingRecord}
          refillBurstId={refillBurstId}
          onTriggerDraw={triggerDraw}
        />

        {/* Right: Prominent Drawn Number Reveal Stage + Ball Count Controls + Draw History */}
        <div className="right-console-column">
          <ResultStage
            lastRecord={lastRecord}
            phase={phase}
            totalBalls={ballCount}
            remainingCount={remainingBalls.length}
            startNumber={startNumber}
            endNumber={endNumber}
            autoSpotlight={autoSpotlight}
            onToggleAutoSpotlight={() => setAutoSpotlight((v) => !v)}
            onOpenSpotlight={() => {
              if (lastRecord) setSpotlightRecord(lastRecord);
            }}
          />

          <ControlPanel
            ballCount={ballCount}
            startNumber={startNumber}
            drawMode={drawMode}
            drawnCount={history.length}
            disabled={isBusy}
            onApplyConfig={handleApplyConfig}
            onChangeDrawMode={handleChangeDrawMode}
            onRefillAll={handleRefillAll}
          />

          <HistoryBoard
            history={history}
            endNumber={endNumber}
            disabled={isBusy}
            onSelectRecord={(rec) => setSpotlightRecord(rec)}
            onClearHistory={handleRefillAll}
          />
        </div>
      </main>

      <SpotlightModal
        record={spotlightRecord}
        endNumber={endNumber}
        canDrawNext={remainingBalls.length > 0 && !isBusy}
        onClose={() => setSpotlightRecord(null)}
        onDrawNext={triggerDraw}
      />
    </div>
  );
}

export default App;
