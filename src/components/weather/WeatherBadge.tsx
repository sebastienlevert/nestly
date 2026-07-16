import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocale } from '../../contexts/LocaleContext';
import { getWeatherInfo, type DayForecast } from '../../services/weather.service';
import { WeatherDayCard } from './WeatherDayCard';

interface WeatherBadgeProps {
  day: Date;
  forecast: DayForecast;
}

const POPOVER_WIDTH = 288; // w-72

interface PopoverPos {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

/**
 * Weather icon + high temperature that reveals a rich single-day popover
 * (the same tile shown on the Weather page) on hover, focus or tap.
 * The popover is portaled to <body> so it isn't clipped by the day card's
 * overflow, and it flips/clamps to stay within the viewport.
 */
export const WeatherBadge: React.FC<WeatherBadgeProps> = ({ day, forecast }) => {
  const { t } = useLocale();
  const info = getWeatherInfo(forecast.weatherCode);
  const conditionLabel =
    t.weather?.conditions?.[info.key as keyof typeof t.weather.conditions] ?? info.key;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PopoverPos | null>(null);

  const computePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const openUp = rect.bottom > window.innerHeight * 0.55;
    let left = rect.right - POPOVER_WIDTH;
    left = Math.max(8, Math.min(left, window.innerWidth - POPOVER_WIDTH - 8));
    if (openUp) {
      setPos({
        left,
        bottom: window.innerHeight - rect.top + 8,
        maxHeight: rect.top - 16,
      });
    } else {
      setPos({
        left,
        top: rect.bottom + 8,
        maxHeight: window.innerHeight - rect.bottom - 16,
      });
    }
  }, []);

  const doOpen = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    computePosition();
    setOpen(true);
  }, [computePosition]);

  const scheduleClose = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  }, []);

  const cancelClose = useCallback(() => {
    window.clearTimeout(closeTimer.current);
  }, []);

  // Reposition on scroll/resize; close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onScrollResize = () => computePosition();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', onScrollResize, true);
    window.addEventListener('resize', onScrollResize);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScrollResize, true);
      window.removeEventListener('resize', onScrollResize);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, computePosition]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${conditionLabel} — ${forecast.temperatureMax}°/${forecast.temperatureMin}°`}
        aria-expanded={open}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') doOpen();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') scheduleClose();
        }}
        onFocus={doOpen}
        onBlur={scheduleClose}
        onClick={(e) => {
          e.stopPropagation();
          doOpen();
        }}
        className="flex items-center gap-1.5 text-sm text-muted-foreground select-none rounded-lg px-1.5 py-1 hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer"
      >
        <span className="text-xl leading-none">{info.icon}</span>
        <span className="text-sm font-medium">{forecast.temperatureMax}°</span>
      </button>

      {open && pos && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            left: pos.left,
            top: pos.top,
            bottom: pos.bottom,
            width: POPOVER_WIDTH,
            maxHeight: pos.maxHeight,
            zIndex: 60,
          }}
          className="animate-in fade-in-0 zoom-in-95 duration-150"
        >
          <WeatherDayCard
            day={day}
            forecast={forecast}
            showMonth
            className="h-full max-h-full shadow-2xl"
          />
        </div>,
        document.body
      )}
    </>
  );
};
