import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatBallNumber,
  getThemeForBall,
  type CapsuleTheme,
  type DrawnRecord,
  type GachaponPhase,
} from '../domain/types';
import { soundEngine } from '../services/soundEngine';

interface MailboxGachaponProps {
  remainingBalls: number[];
  maxNumber: number;
  phase: GachaponPhase;
  canDraw: boolean;
  pendingRecord: DrawnRecord | null;
  refillBurstId: number;
  onTriggerDraw: () => void;
}

interface BallParticle {
  ballNumber: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  vAngle: number;
  theme: CapsuleTheme;
}

// Logical coordinate space matched 1:1 with processed mailbox-body.png (472 x 1071)
const BODY_W = 472;
const BODY_H = 1071;
const GLOBE_CX = 236;
const GLOBE_CY = 382;
const GLOBE_RX = 200;
const GLOBE_RY = 138;
const MAX_VISIBLE_BALLS = 32;

const CONFETTI_COLORS = ['#E03128', '#DFB354', '#FAF5E8', '#3B82C4', '#2EA474', '#F49D37'];

function selectVisibleSample(remainingBalls: number[], maxVisible: number): number[] {
  if (remainingBalls.length <= maxVisible) {
    return remainingBalls;
  }
  const step = remainingBalls.length / maxVisible;
  const sample: number[] = [];
  for (let i = 0; i < maxVisible; i++) {
    sample.push(remainingBalls[Math.floor(i * step)]);
  }
  return sample;
}

function getBallRadius(visibleCount: number): number {
  if (visibleCount <= 8) return 40;
  if (visibleCount <= 12) return 36;
  if (visibleCount <= 18) return 31.5;
  if (visibleCount <= 24) return 28;
  if (visibleCount <= 30) return 25.5;
  return 24;
}

const ASSET_BASE = import.meta.env.BASE_URL;

export function MailboxGachapon({
  remainingBalls,
  maxNumber,
  phase,
  canDraw,
  pendingRecord,
  refillBurstId,
  onTriggerDraw,
}: MailboxGachaponProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<BallParticle[]>([]);
  const phaseRef = useRef<GachaponPhase>(phase);
  phaseRef.current = phase;
  const maxNumberRef = useRef<number>(maxNumber);
  maxNumberRef.current = maxNumber;

  // Interactive pull-down lever state (supports both drag-down and single click!)
  const [dragAngle, setDragAngle] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    maxAngle: number;
    midClickPlayed: boolean;
    triggered: boolean;
  }>({
    active: false,
    pointerId: -1,
    startY: 0,
    maxAngle: 0,
    midClickPlayed: false,
    triggered: false,
  });

  // Deterministic celebratory confetti vectors when capsule opens
  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 26 }, (_, idx) => {
        const angle = (idx / 26) * Math.PI * 2;
        const dist = 74 + (idx % 4) * 28;
        return {
          id: idx,
          color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
          tx: `${Math.round(Math.cos(angle) * dist)}px`,
          ty: `${Math.round(Math.sin(angle) * dist - 28)}px`,
          rot: `${(idx % 2 === 0 ? 1 : -1) * (150 + idx * 23)}deg`,
          w: idx % 3 === 0 ? 11 : 8,
          h: idx % 3 === 0 ? 6 : 8,
        };
      }),
    []
  );

  // Sync physical numbered capsules in the glass globe whenever remainingBalls or refillBurstId changes
  useEffect(() => {
    const visibleNumbers = selectVisibleSample(remainingBalls, MAX_VISIBLE_BALLS);
    const radius = getBallRadius(visibleNumbers.length);
    const existingByNumber = new Map<number, BallParticle>();
    for (const p of particlesRef.current) {
      existingByNumber.set(p.ballNumber, p);
    }

    const forceDropFromTop = refillBurstId > 0 && particlesRef.current.length === 0;
    const nextParticles: BallParticle[] = visibleNumbers.map((num, idx) => {
      const existing = existingByNumber.get(num);
      if (existing && !forceDropFromTop) {
        return { ...existing, r: radius };
      }
      const cols = Math.max(4, Math.min(8, Math.ceil(Math.sqrt(visibleNumbers.length * 1.4))));
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const spreadX = (col / Math.max(1, cols - 1) - 0.5) * 230;
      const jitterX = ((num * 37) % 15) - 7;
      const dropFromTop = refillBurstId > 0;
      return {
        ballNumber: num,
        x: GLOBE_CX + spreadX * 0.72 + jitterX,
        y: dropFromTop
          ? GLOBE_CY - 82 + (row % 3) * 22 - Math.random() * 20
          : GLOBE_CY + 72 - row * (radius * 1.55) + ((idx % 2) * 6 - 3),
        vx: (Math.random() - 0.5) * (dropFromTop ? 2.2 : 0.4),
        vy: dropFromTop ? 1.5 + Math.random() * 2.4 : 0.2,
        r: radius,
        angle: (Math.random() - 0.5) * 0.7,
        vAngle: (Math.random() - 0.5) * 0.05,
        theme: getThemeForBall(num),
      };
    });

    particlesRef.current = nextParticles;
  }, [remainingBalls, refillBurstId]);

  // Trigger dramatic refill cascade when user clicks Refill or changes total ball count
  useEffect(() => {
    if (refillBurstId === 0) return;
    particlesRef.current.forEach((p, idx) => {
      p.y = GLOBE_CY - 95 + (idx % 4) * 18;
      p.vx = (Math.random() - 0.5) * 3.4;
      p.vy = 2.5 + Math.random() * 2.6;
      p.vAngle = (Math.random() - 0.5) * 0.14;
    });
  }, [refillBurstId]);

  // 2D Canvas Physics & Crisp Numbered Capsule Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = BODY_W * dpr;
    canvas.height = BODY_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;

    const renderFrame = (time: number) => {
      const currentPhase = phaseRef.current;
      const isPulling = currentPhase === 'pulling';
      const isTumbling = currentPhase === 'tumbling';
      const isDispensing = currentPhase === 'dispensing';
      const balls = particlesRef.current;

      ctx.clearRect(0, 0, BODY_W, BODY_H);

      // Clip cleanly to the interior of the glass globe behind mailbox-body.png
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(GLOBE_CX, GLOBE_CY, GLOBE_RX + 4, GLOBE_RY + 4, 0, 0, Math.PI * 2);
      ctx.clip();

      // Subtle dark smoked-glass inner backing for contrast behind bright capsules
      const innerGrad = ctx.createRadialGradient(
        GLOBE_CX - 30,
        GLOBE_CY - 55,
        18,
        GLOBE_CX,
        GLOBE_CY + 20,
        GLOBE_RX + 25
      );
      innerGrad.addColorStop(0, 'rgba(32, 68, 55, 0.36)');
      innerGrad.addColorStop(0.65, 'rgba(13, 35, 27, 0.55)');
      innerGrad.addColorStop(1, 'rgba(7, 19, 15, 0.78)');
      ctx.fillStyle = innerGrad;
      ctx.fillRect(
        GLOBE_CX - GLOBE_RX - 10,
        GLOBE_CY - GLOBE_RY - 10,
        (GLOBE_RX + 10) * 2,
        (GLOBE_RY + 10) * 2
      );

      // Inner brass-floor reflection inside the bottom collar
      const bottomGlow = ctx.createRadialGradient(
        GLOBE_CX,
        GLOBE_CY + GLOBE_RY - 10,
        12,
        GLOBE_CX,
        GLOBE_CY + GLOBE_RY - 10,
        130
      );
      bottomGlow.addColorStop(0, 'rgba(223, 179, 84, 0.28)');
      bottomGlow.addColorStop(1, 'rgba(223, 179, 84, 0)');
      ctx.fillStyle = bottomGlow;
      ctx.fillRect(
        GLOBE_CX - GLOBE_RX,
        GLOBE_CY,
        GLOBE_RX * 2,
        GLOBE_RY + 10
      );

      // Physics step
      for (let i = 0; i < balls.length; i++) {
        const b = balls[i];
        if (isTumbling) {
          // Energetic vortex swirl + upward bursts
          const dx = b.x - GLOBE_CX;
          const dy = b.y - GLOBE_CY;
          b.vx += -dy * 0.022 + Math.cos(time * 0.017 + i * 1.1) * 1.45;
          b.vy += dx * 0.018 - 0.85 + Math.sin(time * 0.021 + i * 1.3) * 1.35;
          b.vAngle += ((i % 2 === 0 ? 1 : -1) * 0.024);
          b.vAngle = Math.max(-0.24, Math.min(0.24, b.vAngle));
        } else if (isPulling) {
          // Slight anticipatory tremble while pulling down the cast-iron lever
          b.vx += (Math.random() - 0.5) * 0.85;
          b.vy += 0.25 + (Math.random() - 0.5) * 0.55;
          b.vx *= 0.94;
          b.vy *= 0.94;
        } else if (isDispensing) {
          // Settling swirl as chosen capsule drops down the chute
          b.vy += 0.36;
          b.vx *= 0.94;
          b.vy *= 0.94;
          b.vAngle *= 0.92;
        } else {
          // Calm gravity settling into natural dome mound
          b.vy += 0.42;
          b.vx *= 0.91;
          b.vy *= 0.93;
          // Gently upright angle slightly so numbers stay readable while resting
          b.vAngle = b.vAngle * 0.86 - Math.sin(b.angle) * 0.012;
        }

        const maxSpeed = isTumbling ? 11.5 : 8.5;
        b.vx = Math.max(-maxSpeed, Math.min(maxSpeed, b.vx));
        b.vy = Math.max(-maxSpeed, Math.min(maxSpeed, b.vy));

        b.x += b.vx;
        b.y += b.vy;
        b.angle += b.vAngle;

        // Keep smoothly inside elliptical glass dome wall
        const maxRx = GLOBE_RX - b.r - 3;
        const maxRy = GLOBE_RY - b.r - 3;
        const nx = (b.x - GLOBE_CX) / maxRx;
        const ny = (b.y - GLOBE_CY) / maxRy;
        const distSq = nx * nx + ny * ny;
        if (distSq > 1) {
          const dist = Math.sqrt(distSq);
          const cxNorm = nx / dist;
          const cyNorm = ny / dist;
          b.x = GLOBE_CX + cxNorm * maxRx;
          b.y = GLOBE_CY + cyNorm * maxRy;

          // Reflect velocity along inward normal with energy damping
          const dot = b.vx * cxNorm + b.vy * cyNorm;
          if (dot > 0) {
            const bounce = isTumbling ? 0.72 : 0.34;
            b.vx -= (1 + bounce) * dot * cxNorm;
            b.vy -= (1 + bounce) * dot * cyNorm;
          }
          // Floor friction
          if (cyNorm > 0.4 && !isTumbling) {
            b.vx *= 0.84;
          }
        }
      }

      // Pairwise collision resolution (2 passes for stable stacked balls)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i];
            const b = balls[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = a.r + b.r + 0.5;
            if (dist > 0.01 && dist < minDist) {
              const overlap = (minDist - dist) * 0.5;
              const ux = dx / dist;
              const uy = dy / dist;
              a.x -= ux * overlap;
              a.y -= uy * overlap;
              b.x += ux * overlap;
              b.y += uy * overlap;

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * ux + rvy * uy;
              if (velAlongNormal < 0) {
                const restitution = isTumbling ? 0.65 : 0.2;
                const impulse = -(1 + restitution) * velAlongNormal * 0.5;
                a.vx -= impulse * ux;
                a.vy -= impulse * uy;
                b.vx += impulse * ux;
                b.vy += impulse * uy;
              }
            }
          }
        }
      }

      // Sort back-to-front subtly by Y so lower capsules look properly stacked
      const drawOrder = [...balls].sort((a, b) => a.y - b.y);
      const maxNum = maxNumberRef.current;

      for (const b of drawOrder) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        // Contact drop shadow
        ctx.beginPath();
        ctx.arc(1.5, 3, b.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(6, 18, 14, 0.34)';
        ctx.fill();

        // Top colored half-shell with 3D spherical gradient
        ctx.beginPath();
        ctx.arc(0, 0, b.r, Math.PI, 0);
        ctx.closePath();
        const topGrad = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.42, 2, 0, 0, b.r);
        topGrad.addColorStop(0, b.theme.topLight);
        topGrad.addColorStop(0.58, b.theme.top);
        topGrad.addColorStop(1, b.theme.topDark);
        ctx.fillStyle = topGrad;
        ctx.fill();

        // Bottom vintage cream half-shell
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI);
        ctx.closePath();
        const botGrad = ctx.createRadialGradient(-b.r * 0.2, b.r * 0.15, 2, 0, b.r * 0.2, b.r);
        botGrad.addColorStop(0, '#FFFFFF');
        botGrad.addColorStop(0.65, b.theme.bottom);
        botGrad.addColorStop(1, '#D8CCB4');
        ctx.fillStyle = botGrad;
        ctx.fill();

        // Center brass seam band
        ctx.strokeStyle = 'rgba(202, 154, 62, 0.92)';
        ctx.lineWidth = Math.max(1.8, b.r * 0.1);
        ctx.beginPath();
        ctx.moveTo(-b.r + 0.5, 0);
        ctx.lineTo(b.r - 0.5, 0);
        ctx.stroke();

        // Outer metallic crisp outline
        ctx.strokeStyle = 'rgba(30, 18, 12, 0.45)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp circular white number medallion right on the capsule
        const badgeR = b.r * 0.62;
        ctx.beginPath();
        ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFDF7';
        ctx.fill();
        ctx.strokeStyle = b.theme.topDark;
        ctx.lineWidth = 1.35;
        ctx.stroke();

        // Actual ball number printed clearly inside the medallion
        const label = formatBallNumber(b.ballNumber, maxNum);
        const fontSize = label.length >= 3 ? b.r * 0.58 : b.r * 0.74;
        ctx.fillStyle = '#1D1815';
        ctx.font = `800 ${fontSize}px "Space Mono", "Noto Sans TC", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, 1);

        // Glossy curved specular highlight on top-left of capsule
        ctx.beginPath();
        ctx.ellipse(-b.r * 0.34, -b.r * 0.46, b.r * 0.3, b.r * 0.15, -0.55, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.fill();

        ctx.restore();
      }

      ctx.restore();

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Compute current lever rotation angle
  const computedLeverAngle = useMemo(() => {
    if (isDragging) return dragAngle;
    if (phase === 'pulling') return 64;
    if (phase === 'tumbling') return -4; // brief spring overshoot
    return 0;
  }, [isDragging, dragAngle, phase]);

  // Pointer drag handlers for tactile pull-down lever
  const handleLeverPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canDraw) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      maxAngle: 0,
      midClickPlayed: false,
      triggered: false,
    };
    setIsDragging(true);
    setDragAngle(4);
    soundEngine.playLeverClick(1.1);
  };

  const handleLeverPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    const dy = Math.max(0, e.clientY - state.startY);
    const angle = Math.min(68, (dy / 115) * 68);
    state.maxAngle = Math.max(state.maxAngle, angle);
    setDragAngle(angle);

    if (angle >= 28 && !state.midClickPlayed) {
      state.midClickPlayed = true;
      soundEngine.playLeverClick(0.92);
    }

    if (angle >= 54 && !state.triggered) {
      state.triggered = true;
      state.active = false;
      setIsDragging(false);
      setDragAngle(0);
      onTriggerDraw();
    }
  };

  const finishLeverPointer = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    state.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    setIsDragging(false);
    setDragAngle(0);

    // Quick click (< 10deg movement) OR dragged past threshold (> 30deg) triggers draw
    if (!state.triggered && (state.maxAngle < 10 || state.maxAngle >= 30)) {
      onTriggerDraw();
    } else if (!state.triggered) {
      soundEngine.playSpringRelease();
    }
  };

  const handleLeverKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === 'Enter' || e.key === ' ') && canDraw) {
      e.preventDefault();
      onTriggerDraw();
    }
  };

  const isDispensing = phase === 'dispensing';
  const isRevealed = phase === 'revealed' && pendingRecord !== null;
  const isBusy = phase === 'pulling' || phase === 'tumbling' || phase === 'dispensing';

  const pullProgress = Math.min(100, Math.round((dragAngle / 54) * 100));

  return (
    <div className="machine-stage">
      {/* Studio spotlight & floor shadow */}
      <div className="machine-floor-shadow" aria-hidden="true" />

      <div
        className={`machine-assembly${phase === 'tumbling' ? ' machine-assembly--rumble' : ''}`}
        role="region"
        aria-label="紅色郵箱材質扭蛋機"
      >
        {/* Layer 1: Interactive Red Mailbox Pull-Down Lever Handle (mounted on right pedestal flank) */}
        <div
          className={`lever-mount${canDraw ? ' lever-mount--ready' : ''}${
            isDragging ? ' lever-mount--dragging' : ''
          }`}
        >
          <button
            type="button"
            className="lever-button"
            disabled={!canDraw}
            onPointerDown={handleLeverPointerDown}
            onPointerMove={handleLeverPointerMove}
            onPointerUp={finishLeverPointer}
            onPointerCancel={finishLeverPointer}
            onKeyDown={handleLeverKeyDown}
            aria-label={canDraw ? '向下拉動或點擊紅色郵箱拉拔手柄抽出一顆號碼球' : '目前無法拉動手柄'}
            title={canDraw ? '往下拉動或點擊拉拔手柄抽號' : '扭蛋池已空或抽號進行中'}
          >
            <img
              src={`${ASSET_BASE}assets/mailbox-handle.png`}
              alt="紅色郵箱拉拔手柄"
              draggable={false}
              className={`lever-img${isDragging ? ' lever-img--dragging' : ''}`}
              style={{
                transform: `rotate(${computedLeverAngle}deg)`,
              }}
            />
          </button>

          {canDraw && !isBusy && (
            <div className={`lever-cue${isDragging ? ' lever-cue--active' : ''}`} aria-hidden="true">
              <span className="lever-cue-arrow">↓</span>
              <span>{isDragging ? `拉拔中 ${pullProgress}%` : '下拉 / 點擊'}</span>
            </div>
          )}
        </div>

        {/* Layer 2: Dynamic 2D Physics Numbered Capsules Canvas (inside glass globe, behind glass highlights) */}
        <canvas
          ref={canvasRef}
          className="machine-dome-canvas"
          aria-hidden="true"
        />

        {/* Layer 3: Image-Gen Red Cast-Iron Mailbox Gachapon Body (opaque metal + translucent glass globe) */}
        <img
          src={`${ASSET_BASE}assets/mailbox-body.png`}
          alt="紅色郵箱材質扭蛋機本體"
          draggable={false}
          className="machine-body-img"
        />

        {/* Layer 4: Subtle empty-dome notice when 0 balls remain */}
        {remainingBalls.length === 0 && !isBusy && (
          <div className="dome-empty-badge" role="status">
            號碼球已全部抽完
          </div>
        )}

        {/* Layer 5: Dispensing Chute Capsule Animation (rolls out of arched brass mailbox chute) */}
        {isDispensing && pendingRecord && (
          <div
            className="chute-capsule"
            style={{
              ['--cap-top' as string]: pendingRecord.theme.top,
              ['--cap-top-light' as string]: pendingRecord.theme.topLight,
              ['--cap-bottom' as string]: pendingRecord.theme.bottom,
            }}
            aria-hidden="true"
          >
            <span className="chute-capsule-badge">
              {formatBallNumber(pendingRecord.number, maxNumber)}
            </span>
          </div>
        )}

        {/* Layer 6: Celebratory Capsule Burst & Chute Pop Badge on Reveal */}
        {isRevealed && pendingRecord && (
          <div className="chute-burst-anchor" aria-hidden="true">
            <div className="confetti-burst">
              {confettiPieces.map((p) => (
                <span
                  key={p.id}
                  className="confetti-shard"
                  style={{
                    backgroundColor: p.color,
                    width: `${p.w}px`,
                    height: `${p.h}px`,
                    ['--tx' as string]: p.tx,
                    ['--ty' as string]: p.ty,
                    ['--rot' as string]: p.rot,
                  }}
                />
              ))}
            </div>
            <div
              className="opened-capsule-pill"
              style={{
                ['--cap-top' as string]: pendingRecord.theme.top,
              }}
            >
              <span className="opened-capsule-dot" />
              <span>已掉出 {formatBallNumber(pendingRecord.number, maxNumber)} 號球</span>
            </div>
          </div>
        )}
      </div>

      {/* Tactile primary action trigger underneath machine */}
      <div className="machine-footer-action">
        <button
          type="button"
          className="pull-cta-btn"
          disabled={!canDraw}
          onClick={onTriggerDraw}
        >
          <span className="pull-cta-icon" aria-hidden="true">
            {isBusy ? '◎' : '⬇'}
          </span>
          <span>
            {phase === 'pulling'
              ? '拉拔手柄中…'
              : phase === 'tumbling'
                ? '號碼球攪拌滾動中…'
                : phase === 'dispensing'
                  ? '郵箱投遞口出球中…'
                  : remainingBalls.length === 0
                    ? '球池已空・請重新裝球'
                    : '拉下手柄抽出一顆號碼球'}
          </span>
        </button>
        <p className="machine-hint">
          可直接<strong>向下拖曳右側紅色手柄</strong>或點擊按鈕
          <span className="keyboard-only-hint">
            ，或按鍵盤 <kbd>Space</kbd>
          </span>
          抽號
        </p>
      </div>
    </div>
  );
}
