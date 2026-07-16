import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { Thermometer, Droplets, Wind, Sun, Sunrise, Sunset } from 'lucide-react';
import { useLocale } from '../../contexts/LocaleContext';
import { dateHelpers } from '../../utils/dateHelpers';
import { getWeatherInfo, type DayForecast, type HourlyPoint } from '../../services/weather.service';

/** Wind direction degrees → compass label */
function windCompass(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

/** UV index → risk key + color class */
function uvLevel(uv: number): { key: string; color: string } {
  if (uv <= 2) return { key: 'low', color: 'text-green-500' };
  if (uv <= 5) return { key: 'moderate', color: 'text-yellow-500' };
  if (uv <= 7) return { key: 'high', color: 'text-orange-500' };
  if (uv <= 10) return { key: 'veryHigh', color: 'text-red-500' };
  return { key: 'extreme', color: 'text-purple-500' };
}

/** Format HH:MM from ISO datetime */
function formatTime(iso: string): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** Mini SVG sparkline for hourly temperature */
export const HourlyChart: React.FC<{ points: HourlyPoint[] }> = ({ points }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (points.length < 2) return null;

  const PAD_LEFT = 8;
  const PAD_RIGHT = 8;
  const W = width || 200;
  const H = Math.max(50, Math.round(W * 0.22));
  const PAD_TOP = 14;
  const PAD_BOT = 16;

  const temps = points.map(p => p.temperature);
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const range = maxT - minT || 1;

  const x = (i: number) => PAD_LEFT + (i / (points.length - 1)) * (W - PAD_LEFT - PAD_RIGHT);
  const y = (t: number) => PAD_TOP + (1 - (t - minT) / range) * (H - PAD_TOP - PAD_BOT);

  const pathD = points.map((p, i) =>
    `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.temperature).toFixed(1)}`
  ).join(' ');

  // Fill area under curve
  const areaD = `${pathD} L${x(points.length - 1).toFixed(1)},${H} L${x(0).toFixed(1)},${H} Z`;

  // Find min/max point positions for labels
  const maxIdx = temps.indexOf(maxT);
  const minIdx = temps.lastIndexOf(minT);

  return (
    <div ref={containerRef} className="w-full">
      {width > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block">
          <defs>
            <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <path d={areaD} fill="url(#tempGrad)" className="text-primary" />
          <path d={pathD} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary" />
          {/* Max label */}
          <text x={x(maxIdx)} y={y(maxT) - 4} textAnchor="middle" className="fill-foreground" style={{ fontSize: '10px', fontWeight: 600 }}>
            {maxT}°
          </text>
          {/* Min label (only if different position) */}
          {Math.abs(maxIdx - minIdx) > 2 && (
            <text x={x(minIdx)} y={y(minT) + 12} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: '9px' }}>
              {minT}°
            </text>
          )}
          {/* Time markers */}
          {[0, 6, 12, 18].map(h => {
            const idx = points.findIndex(p => p.hour === h);
            if (idx < 0) return null;
            return (
              <text key={h} x={x(idx)} y={H - 3} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: '9px' }}>
                {h}h
              </text>
            );
          })}
        </svg>
      )}
    </div>
  );
};

interface WeatherDayCardProps {
  day: Date;
  forecast: DayForecast | null;
  loading?: boolean;
  /** Show the month label next to the weekday (mobile / month-spanning ranges) */
  showMonth?: boolean;
  /** Extra classes for the outer card (e.g. highlight ring) */
  className?: string;
}

/**
 * A single day's weather tile — condition, temperature, hourly graph,
 * precipitation, wind, UV and sun times. Shared by the Weather page grid
 * and the Agenda-view hover popover so both show the exact same experience.
 */
export const WeatherDayCard = forwardRef<HTMLDivElement, WeatherDayCardProps>(
  ({ day, forecast, loading = false, showMonth = false, className = '' }, ref) => {
    const { locale, t } = useLocale();
    const isToday = dateHelpers.isToday(day);
    const info = forecast ? getWeatherInfo(forecast.weatherCode) : null;

    const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    const conditionLabel = (key: string) =>
      t.weather?.conditions?.[key as keyof typeof t.weather.conditions] ?? key;

    return (
      <div
        ref={ref}
        className={`flex flex-col border border-border rounded-xl overflow-hidden bg-card ${className}`}
      >
        {/* Day header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/30">
          <div className="flex items-baseline gap-2">
            <span className={`text-2xl font-bold ${isToday ? 'text-primary' : 'text-foreground'}`}>
              {dateHelpers.formatDate(day, 'd')}
            </span>
            <span className={`text-lg font-medium ${isToday ? 'text-primary' : 'text-muted-foreground'}`}>
              {capitalize(dateHelpers.formatDate(day, 'EEE', locale))}
            </span>
            {showMonth && (
              <span className={`text-base ${isToday ? 'text-primary/70' : 'text-muted-foreground/70'}`}>
                {dateHelpers.formatDate(day, 'MMM', locale)}
              </span>
            )}
          </div>
          {info && (
            <span className="text-4xl leading-none" title={conditionLabel(info.key)}>
              {info.icon}
            </span>
          )}
        </div>

        {/* Weather details */}
        <div className="p-4 flex-1 flex flex-col gap-2.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {forecast && info ? (
            <>
              {/* Condition */}
              <p className="text-sm font-semibold text-foreground">{conditionLabel(info.key)}</p>

              {/* Temperature with feels-like */}
              <div className="flex items-center gap-2">
                <Thermometer size={20} className="text-muted-foreground shrink-0" />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold text-foreground">{forecast.temperatureMax}°</span>
                  <span className="text-lg text-muted-foreground">/ {forecast.temperatureMin}°</span>
                </div>
              </div>
              {forecast.apparentTemperatureMax != null && (
                <p className="text-xs text-muted-foreground -mt-1 ml-[28px]">
                  {t.weather?.feels ?? 'Feels'} {forecast.apparentTemperatureMax}° / {forecast.apparentTemperatureMin}°
                </p>
              )}

              {/* Hourly temperature graph */}
              {forecast.hourly && forecast.hourly.length > 0 && (
                <div className="-mx-4 mt-1">
                  <HourlyChart points={forecast.hourly} />
                </div>
              )}

              {/* Precipitation */}
              {forecast.precipitationProbabilityMax != null && (
                <div className="flex items-center gap-2">
                  <Droplets size={18} className="text-blue-400 shrink-0" />
                  <span className="text-sm text-foreground">
                    {forecast.precipitationProbabilityMax}%
                    {(forecast.precipitationSum ?? 0) > 0 && (
                      <span className="text-muted-foreground"> · {forecast.precipitationSum.toFixed(1)} mm</span>
                    )}
                  </span>
                </div>
              )}

              {/* Wind */}
              {forecast.windSpeedMax != null && (
                <div className="flex items-center gap-2">
                  <Wind size={18} className="text-muted-foreground shrink-0" />
                  <span className="text-sm text-foreground">
                    {forecast.windSpeedMax} km/h {windCompass(forecast.windDirection ?? 0)}
                    {(forecast.windGustsMax ?? 0) > (forecast.windSpeedMax ?? 0) && (
                      <span className="text-muted-foreground"> · {t.weather?.gusts ?? 'gusts'} {forecast.windGustsMax}</span>
                    )}
                  </span>
                </div>
              )}

              {/* UV Index */}
              {forecast.uvIndexMax != null && (
                <div className="flex items-center gap-2">
                  <Sun size={18} className={`shrink-0 ${uvLevel(forecast.uvIndexMax).color}`} />
                  <span className="text-sm text-foreground">
                    UV {Math.round(forecast.uvIndexMax)}
                    <span className={`ml-1 text-xs font-medium ${uvLevel(forecast.uvIndexMax).color}`}>
                      {(t.weather?.uv as Record<string, string>)?.[uvLevel(forecast.uvIndexMax).key] ?? uvLevel(forecast.uvIndexMax).key}
                    </span>
                  </span>
                </div>
              )}

              {/* Sunrise / Sunset */}
              {(forecast.sunrise || forecast.sunset) && (
                <div className="flex items-center gap-3 mt-auto pt-1 border-t border-border/50">
                  {forecast.sunrise && (
                    <div className="flex items-center gap-1.5">
                      <Sunrise size={16} className="text-orange-400" />
                      <span className="text-xs text-muted-foreground">{formatTime(forecast.sunrise)}</span>
                    </div>
                  )}
                  {forecast.sunset && (
                    <div className="flex items-center gap-1.5">
                      <Sunset size={16} className="text-indigo-400" />
                      <span className="text-xs text-muted-foreground">{formatTime(forecast.sunset)}</span>
                    </div>
                  )}
                </div>
              )}
            </>
          ) : loading ? (
            <div className="flex items-center justify-center flex-1">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-2">—</p>
          )}
        </div>
      </div>
    );
  }
);

WeatherDayCard.displayName = 'WeatherDayCard';
