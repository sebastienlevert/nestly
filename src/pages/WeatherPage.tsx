import React, { useMemo, useRef, useEffect } from 'react';
import { CloudSun } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useWeather } from '../hooks/useWeather';
import { useLocale } from '../contexts/LocaleContext';
import { type DayForecast } from '../services/weather.service';
import { WeatherDayCard } from '../components/weather/WeatherDayCard';
import { addDays } from 'date-fns';

export const WeatherPage: React.FC = () => {
  const { forecasts, loading } = useWeather();
  const { t } = useLocale();
  const [searchParams] = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);

  const today = useMemo(() => new Date(), []);
  const days = useMemo(() =>
    Array.from({ length: 8 }, (_, i) => addDays(today, i)),
    [today]
  );

  const dayKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  // Day to highlight/scroll to — from ?date=YYYY-MM-DD if within range, else today
  const requestedDate = searchParams.get('date');
  const highlightKey = useMemo(() => {
    const keys = days.map(dayKey);
    return requestedDate && keys.includes(requestedDate) ? requestedDate : dayKey(today);
  }, [requestedDate, days, today]);

  const forecastMap = useMemo(() => {
    const map = new Map<string, DayForecast>();
    for (const f of forecasts) map.set(f.date, f);
    return map;
  }, [forecasts]);

  const getForecast = (date: Date) => forecastMap.get(dayKey(date)) ?? null;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [highlightKey]);

  const topRow = days.slice(0, 4);
  const bottomRow = days.slice(4, 8);

  // Show month labels on desktop when the 8-day range spans two months
  const spansMultipleMonths = days[0].getMonth() !== days[days.length - 1].getMonth();

  if (!loading && forecasts.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center max-w-md">
          <CloudSun size={64} className="mx-auto text-muted-foreground mb-4" />
          <h2 className="text-2xl font-semibold text-foreground mb-2">
            {t.weather?.noData ?? 'No weather data'}
          </h2>
          <p className="text-muted-foreground">
            {t.weather?.configureLocation ?? 'Set your location in Settings to see weather forecasts.'}
          </p>
        </div>
      </div>
    );
  }

  const renderDayCard = (day: Date, isMobile = false) => {
    const isHighlighted = dayKey(day) === highlightKey;
    return (
      <WeatherDayCard
        key={day.toISOString()}
        ref={isHighlighted ? scrollRef : undefined}
        day={day}
        forecast={getForecast(day)}
        loading={loading}
        showMonth={isMobile || spansMultipleMonths}
        className={isHighlighted ? 'ring-2 ring-primary ring-offset-2 ring-offset-background shadow-lg' : ''}
      />
    );
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Mobile: single column scrollable list */}
      <div className="lg:hidden flex-1 overflow-y-auto p-3 space-y-3">
        {days.map(day => renderDayCard(day, true))}
      </div>

      {/* Desktop: 4-column grid, 2 rows */}
      <div className="hidden lg:flex flex-col h-full p-4 gap-4">
        <div className="flex-1 grid grid-cols-4 gap-4 min-h-0">
          {topRow.map(day => renderDayCard(day))}
        </div>
        <div className="flex-1 grid grid-cols-4 gap-4 min-h-0">
          {bottomRow.map(day => renderDayCard(day))}
        </div>
      </div>
    </div>
  );
};
