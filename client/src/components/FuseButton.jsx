import React, { useEffect, useId, useRef, useState } from 'react';
import { Archive, Trash2, Undo2, Check } from 'lucide-react';
import './FuseButton.css';

const LINE = [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }];
const OUTLINE = [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }];

const SIZES = {
  xs: { height: 28, font: 11, icon: 12, px: 10 },
  sm: { height: 34, font: 12, icon: 13, px: 14 },
  md: { height: 40, font: 13, icon: 14, px: 18 },
  lg: { height: 48, font: 15, icon: 16, px: 22 }
};

export default function FuseButton({
  label,
  undoLabel = 'Undo',
  doneLabel,
  icon,
  undoIcon,
  doneIcon,
  color,
  background,
  fuseColor,
  size = 'md',
  radius = 16,
  undoWindow = 3500,
  fuse = 'outline',
  fuseThickness = 2,
  crossfadeMs = 200,
  commitOn = 'fuseEnd',
  pauseOnHover = true,
  settle = 'stay',
  disabled = false,
  preset = 'default', // 'default' | 'delete' | 'archive' | 'clear'
  onCommit,
  onUndo,
  onFuseEnd,
  onPhaseChange,
  className = '',
  type = 'button'
}) {
  const [phase, setPhase] = useState('idle');
  const [instant, setInstant] = useState(false);
  const rootRef = useRef(null);
  const idleRef = useRef(null);
  const undoRef = useRef(null);
  const lineRef = useRef(null);
  const rimRef = useRef(null);
  const anim = useRef(null);
  const pause = useRef({ hover: false, hidden: false, canHoverPause: false });
  const lastInput = useRef('pointer');
  const windowRef = useRef(undoWindow);
  const latest = useRef({ commitOn, settle });
  latest.current = { onCommit, onUndo, onFuseEnd, onPhaseChange, commitOn, settle };
  const statusId = useId();
  const presetSize = SIZES[size] || SIZES.md;

  // Derive defaults based on preset
  let defaultLabel = 'Confirm';
  let defaultDoneLabel = 'Done';
  let defaultColor = '#f5f5f5';
  let defaultBackground = '#27272a';
  let defaultFuseColor = '#f5a524';
  let DefaultIcon = Archive;

  if (preset === 'delete') {
    defaultLabel = 'Delete';
    defaultDoneLabel = 'Deleted';
    defaultColor = '#f43f5e';
    defaultBackground = 'rgba(244, 63, 94, 0.12)';
    defaultFuseColor = '#f43f5e';
    DefaultIcon = Trash2;
  } else if (preset === 'clear') {
    defaultLabel = 'Clear';
    defaultDoneLabel = 'Cleared';
    defaultColor = '#f43f5e';
    defaultBackground = 'rgba(244, 63, 94, 0.12)';
    defaultFuseColor = '#f43f5e';
    DefaultIcon = Trash2;
  } else if (preset === 'archive') {
    defaultLabel = 'Archive';
    defaultDoneLabel = 'Archived';
    defaultColor = '#f5f5f5';
    defaultBackground = '#27272a';
    defaultFuseColor = '#f5a524';
    DefaultIcon = Archive;
  }

  const finalLabel = label ?? defaultLabel;
  const finalDoneLabel = doneLabel ?? defaultDoneLabel;
  const finalColor = color ?? defaultColor;
  const finalBackground = background ?? defaultBackground;
  const finalFuseColor = fuseColor ?? defaultFuseColor;

  const go = next => {
    setInstant(lastInput.current === 'keyboard');
    setPhase(next);
    latest.current.onPhaseChange?.(next);
  };

  const syncPlayState = () => {
    const a = anim.current;
    if (!a) return;
    const { hover, hidden } = pause.current;
    if (hover || hidden) {
      if (a.playState === 'running') a.pause();
    } else if (a.playState === 'paused') {
      a.play();
    }
  };

  const light = (from = 0) => {
    const el = fuse === 'outline' ? rimRef.current : lineRef.current;
    if (!el) return;
    anim.current?.cancel();
    const a = el.animate(fuse === 'outline' ? OUTLINE : LINE, {
      duration: windowRef.current,
      easing: 'linear',
      fill: 'forwards'
    });
    if (from) a.currentTime = from;
    a.onfinish = () => {
      const l = latest.current;
      l.onFuseEnd?.();
      if (l.commitOn === 'fuseEnd') l.onCommit?.('fuseEnd');
      lastInput.current = 'pointer';
      go(l.settle === 'stay' ? 'settled' : 'idle');
    };
    anim.current = a;
    syncPlayState();
  };

  const arm = () => {
    if (disabled || phase !== 'idle') return;
    windowRef.current = undoWindow;
    light();
    pause.current.canHoverPause = false;
    pause.current.hover = false;
    if (commitOn === 'press') onCommit?.('press');
    go('armed');
  };

  const undo = () => {
    if (phase !== 'armed') return;
    const a = anim.current;
    if (a) {
      a.onfinish = null;
      a.pause();
    }
    onUndo?.();
    go('idle');
  };

  useEffect(() => {
    const inside = rootRef.current?.contains(document.activeElement);
    if (phase === 'armed') undoRef.current?.focus({ preventScroll: true });
    else if (inside) (phase === 'idle' ? idleRef.current : rootRef.current)?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => {
    const onVisibility = () => {
      pause.current.hidden = document.hidden;
      syncPlayState();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      anim.current?.cancel();
    };
  }, []);

  useEffect(() => {
    const a = anim.current;
    if (!a || phase !== 'armed') return;
    light(Number(a.currentTime) || 0);
  }, [fuse]);

  useEffect(() => {
    if (pauseOnHover) return;
    pause.current.hover = false;
    syncPlayState();
  }, [pauseOnHover]);

  const handlePointerDown = e => {
    lastInput.current = 'pointer';
    const pressable = phase === 'armed' || (phase === 'idle' && !disabled);
    if (e.button === 0 && pressable && rootRef.current) rootRef.current.dataset.pressed = '';
  };

  const release = () => {
    if (rootRef.current) delete rootRef.current.dataset.pressed;
  };

  const handlePointerEnter = e => {
    if (pauseOnHover && e.pointerType === 'mouse' && pause.current.canHoverPause) {
      pause.current.hover = true;
      syncPlayState();
    }
  };

  const handlePointerLeave = e => {
    release();
    if (e.pointerType !== 'mouse') return;
    pause.current.canHoverPause = true;
    pause.current.hover = false;
    syncPlayState();
  };

  const handleKeyDown = e => {
    if (e.key === 'Enter' || e.key === ' ') lastInput.current = 'keyboard';
    if (e.key === 'Escape' && phase === 'armed') {
      e.preventDefault();
      lastInput.current = 'keyboard';
      undo();
    }
  };

  const actionIcon = icon ?? <DefaultIcon size={presetSize.icon} strokeWidth={2} />;
  const actionUndoIcon = undoIcon ?? <Undo2 size={presetSize.icon} strokeWidth={2.2} />;
  const actionDoneIcon = doneIcon ?? <Check size={presetSize.icon} strokeWidth={2.5} />;
  const line = <i ref={lineRef} className="fuse-button__fuse" aria-hidden="true" />;

  return (
    <span
      ref={rootRef}
      tabIndex={-1}
      className={`fuse-button${className ? ` ${className}` : ''}`}
      data-phase={phase}
      data-fuse={fuse}
      data-instant={instant ? '' : undefined}
      aria-disabled={phase === 'settled' || undefined}
      style={{
        '--fb-ink': finalColor,
        '--fb-bg': finalBackground,
        '--fb-fuse': finalFuseColor,
        '--fb-fuse-h': `${fuseThickness}px`,
        '--fb-radius': `${radius}px`,
        '--fb-fade': `${crossfadeMs}ms`,
        '--fb-h': `${presetSize.height}px`,
        '--fb-fs': `${presetSize.font}px`,
        '--fb-icon': `${presetSize.icon}px`,
        '--fb-px': `${presetSize.px}px`
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={idleRef}
        type={type}
        className="fuse-button__face fuse-button__idle"
        disabled={disabled}
        inert={phase !== 'idle'}
        onClick={arm}
      >
        <span className="fuse-button__icon" aria-hidden="true">
          {actionIcon}
        </span>
        <span>{finalLabel}</span>
      </button>

      <button
        ref={undoRef}
        type="button"
        className="fuse-button__face fuse-button__undo"
        aria-describedby={statusId}
        aria-keyshortcuts="Escape"
        inert={phase !== 'armed'}
        onClick={undo}
      >
        <span className="fuse-button__icon fuse-button__icon--undo" aria-hidden="true">
          {actionUndoIcon}
        </span>
        <span>{undoLabel}</span>
        {fuse !== 'outline' ? line : null}
      </button>

      <span className="fuse-button__face fuse-button__settled" inert={phase !== 'settled'}>
        <span className="fuse-button__icon" aria-hidden="true">
          {actionDoneIcon}
        </span>
        <span>{finalDoneLabel}</span>
      </span>

      {fuse === 'outline' ? (
        <svg className="fuse-button__rim" aria-hidden="true">
          <rect ref={rimRef} pathLength="1" />
        </svg>
      ) : null}

      <span className="fuse-button__status" id={statusId} role="status" aria-live="polite">
        {phase === 'idle' ? '' : finalDoneLabel}
      </span>
    </span>
  );
}
