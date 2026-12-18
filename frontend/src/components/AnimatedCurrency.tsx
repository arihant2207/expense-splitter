import { useEffect, useRef, useState } from 'react';
import { formatINR } from '../domain/splitPreview';

export function AnimatedCurrency({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || prevRef.current === value) {
      const id = requestAnimationFrame(() => {
        setDisplayValue(value);
        prevRef.current = value;
      });
      return () => cancelAnimationFrame(id);
    }

    const start = prevRef.current;
    const diff = value - start;
    const duration = 220;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(start + diff * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = value;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className="tabular-money">{formatINR(displayValue)}</span>;
}
