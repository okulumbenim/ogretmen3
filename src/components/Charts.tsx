import { useState } from 'react';
import { CATEGORY_LABELS, formatTurkishShortDate } from '../data/seedData';
import type { NoteCategory, StudentNote } from '../types';

interface PerformanceLineChartProps {
  notes: StudentNote[];
}

export function PerformanceLineChart({ notes }: PerformanceLineChartProps) {
  const scoredNotes = [...notes]
    .filter((n) => n.score >= 0)
    .sort((a, b) => a.recordedDate.localeCompare(b.recordedDate));

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (scoredNotes.length === 0) {
    return (
      <div className="h-60 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Henüz puanlı değerlendirme kaydı yok
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Sınav, performans veya katılım puanı eklendiğinde gelişim grafiği burada oluşur.
        </p>
      </div>
    );
  }

  const width = 560;
  const height = 220;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const avg = Math.round(scoredNotes.reduce((acc, n) => acc + n.score, 0) / scoredNotes.length);
  const avgY = padTop + innerH - (avg / 100) * innerH;

  const points = scoredNotes.map((n, idx) => {
    const x =
      scoredNotes.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (scoredNotes.length - 1)) * innerW;
    const y = padTop + innerH - (Math.min(100, Math.max(0, n.score)) / 100) * innerH;
    return { x, y, note: n };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + innerH} L ${points[0].x} ${padTop + innerH} Z`
      : '';

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Seçili Kayıt · {formatTurkishShortDate(activePoint.note.recordedDate)}
          </p>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate max-w-xs">
            {activePoint.note.topicTitle || CATEGORY_LABELS[activePoint.note.category]}
          </p>
        </div>
        <div className="text-right font-mono tabular-nums">
          <span className="text-2xl font-bold text-blue-600 dark:text-blue-400">
            {activePoint.note.score}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400"> / 100</span>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Öğrenci başarı gelişim grafiği"
        >
          <defs>
            <linearGradient id="scoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padTop + innerH - (tick / 100) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Average reference line */}
          <line
            x1={padLeft}
            y1={avgY}
            x2={width - padRight}
            y2={avgY}
            stroke="#059669"
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />
          <text
            x={width - padRight}
            y={avgY - 5}
            textAnchor="end"
            className="fill-emerald-600 dark:fill-emerald-400 text-[10px] font-mono tabular-nums"
          >
            Ort: {avg}
          </text>

          {areaPath && <path d={areaPath} fill="url(#scoreAreaGrad)" />}

          {points.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#2563EB"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {points.map((p, idx) => {
            const isSelected = (hoveredIdx ?? points.length - 1) === idx;
            return (
              <g key={p.note.id}>
                <text
                  x={p.x}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {formatTurkishShortDate(p.note.recordedDate)}
                </text>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isSelected ? 6 : 4}
                  className={
                    isSelected
                      ? 'fill-blue-600 stroke-white dark:stroke-slate-900'
                      : 'fill-white dark:fill-slate-900 stroke-blue-600'
                  }
                  strokeWidth="2.5"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={18}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

interface CategoryBreakdownChartProps {
  notes: StudentNote[];
}

export function CategoryBreakdownChart({ notes }: CategoryBreakdownChartProps) {
  const categories: NoteCategory[] = ['sinav', 'performans', 'katilim', 'odev', 'gozlem'];

  const rows = categories.map((cat) => {
    const items = notes.filter((n) => n.category === cat);
    const scored = items.filter((n) => n.score >= 0);
    const avg =
      scored.length > 0
        ? Math.round(scored.reduce((s, n) => s + n.score, 0) / scored.length)
        : null;
    return {
      category: cat,
      label: CATEGORY_LABELS[cat],
      count: items.length,
      avg,
    };
  });

  const maxCount = Math.max(1, ...rows.map((r) => r.count));

  return (
    <div className="space-y-4">
      {rows.map((row) => {
        const barPercent = row.avg !== null ? row.avg : Math.round((row.count / maxCount) * 100);
        const barColor =
          row.avg === null
            ? 'bg-slate-400 dark:bg-slate-600'
            : row.avg >= 80
              ? 'bg-emerald-600 dark:bg-emerald-500'
              : row.avg >= 60
                ? 'bg-blue-600 dark:bg-blue-500'
                : 'bg-amber-600 dark:bg-amber-500';

        return (
          <div key={row.category} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-800 dark:text-slate-200">{row.label}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {row.avg !== null ? `${row.avg} puan · ` : ''}
                {row.count} kayıt
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${row.count === 0 ? 0 : Math.max(6, barPercent)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
