import { useEffect, useState } from 'react';

interface CountdownTimerProps {
  targetIso: string;
  compact?: boolean;
}

interface TimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

function getParts(targetIso: string): TimeParts {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, done: false };
}

export function CountdownTimer({ targetIso, compact = false }: CountdownTimerProps) {
  const [parts, setParts] = useState<TimeParts>(() => getParts(targetIso));

  useEffect(() => {
    const id = window.setInterval(() => {
      setParts(getParts(targetIso));
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (parts.done) {
    return (
      <span className="text-xs font-medium" style={{ color: 'var(--drop-primary)' }}>
        متاح الآن
      </span>
    );
  }

  if (compact) {
    return (
      <span
        dir="ltr"
        className="font-mono-num text-xs tracking-wider"
        style={{ color: 'var(--drop-primary)' }}
      >
        {String(parts.days).padStart(2, '0')}d : {String(parts.hours).padStart(2, '0')}h :{' '}
        {String(parts.minutes).padStart(2, '0')}m
      </span>
    );
  }

  const units = [
    { value: parts.days, label: 'يوم' },
    { value: parts.hours, label: 'ساعة' },
    { value: parts.minutes, label: 'دقيقة' },
    { value: parts.seconds, label: 'ثانية' },
  ];

  return (
    <div dir="ltr" className="inline-flex items-center gap-4 md:gap-6">
      {units.map((u, idx) => (
        <div key={u.label} className="flex items-baseline gap-2">
          <div className="flex flex-col items-center">
            <span
              className="font-mono-num text-2xl md:text-3xl font-semibold leading-none"
              style={{ color: 'var(--drop-primary)' }}
            >
              {String(u.value).padStart(2, '0')}
            </span>
            <span className="text-[11px] mt-1" style={{ color: 'var(--drop-muted)' }}>
              {u.label}
            </span>
          </div>
          {idx < units.length - 1 && (
            <span
              className="font-mono-num text-lg opacity-40"
              style={{ color: 'var(--drop-text)' }}
            >
              :
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
