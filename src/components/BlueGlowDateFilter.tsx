import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

export type DateFilterPreset = 'Hoje' | 'Últimos 7 dias' | 'Últimos 30 dias' | 'Tempo todo';

export interface DateFilterValue {
    mode: 'preset' | 'custom';
    preset?: DateFilterPreset;
    startDate?: Date;
    endDate?: Date;
}

const PRESETS: DateFilterPreset[] = [
    'Hoje',
    'Últimos 7 dias',
    'Últimos 30 dias',
    'Tempo todo'
];

const WEEKDAYS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];

const MONTHS_SHORT = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
];

export function startOfDay(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, delta: number): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta);
}

export function compareDays(a: Date, b: Date): number {
    return startOfDay(a).getTime() - startOfDay(b).getTime();
}

export function isSameDay(a: Date, b: Date): boolean {
    return compareDays(a, b) === 0;
}

export function countDaysInclusive(start: Date, end: Date): number {
    return Math.round((startOfDay(end).getTime() - startOfDay(start).getTime()) / 86400000) + 1;
}

export function formatShortDatePt(d: Date): string {
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatFullDatePt(d: Date): string {
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function getPresetRange(preset: DateFilterPreset, today: Date): {
    start: Date | null;
    end: Date;
} {
    const t = startOfDay(today);
    switch (preset) {
        case 'Hoje':
            return { start: t, end: t };
        case 'Últimos 7 dias':
            return { start: addDays(t, -6), end: t };
        case 'Últimos 30 dias':
            return { start: addDays(t, -29), end: t };
        case 'Tempo todo':
            return { start: null, end: t };
    }
}

export function formatDateFilterLabel(val: DateFilterValue): string {
    if (val.mode === 'custom' && val.startDate) {
        const s = startOfDay(val.startDate);
        const e = val.endDate ? startOfDay(val.endDate) : s;
        if (isSameDay(s, e)) {
            return formatShortDatePt(s);
        }
        if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
            return `${s.getDate()}–${e.getDate()} ${MONTHS_SHORT[s.getMonth()]}`;
        }
        return `${formatShortDatePt(s)} – ${formatShortDatePt(e)}`;
    }
    return val.preset || 'Últimos 30 dias';
}

interface CalendarCell {
    date: Date;
    inCurrentMonth: boolean;
}

function buildCalendarGrid(year: number, month: number): CalendarCell[] {
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const cells: CalendarCell[] = [];

    for (let i = 0; i < 42; i++) {
        const dayNum = i - startOffset + 1;
        const cellDate = new Date(year, month, dayNum);
        cells.push({
            date: cellDate,
            inCurrentMonth: cellDate.getMonth() === month
        });
    }

    return cells;
}

export function BlueGlowDateFilter({
    value,
    onChange
}: {
    value: DateFilterValue;
    onChange: (next: DateFilterValue) => void;
}) {
    const today = startOfDay(new Date());
    const initialFocus =
        value.mode === 'custom' && value.endDate
            ? value.endDate
            : value.mode === 'custom' && value.startDate
                ? value.startDate
                : today;

    const [open, setOpen] = useState(false);
    const [viewYear, setViewYear] = useState(initialFocus.getFullYear());
    const [viewMonth, setViewMonth] = useState(initialFocus.getMonth());
    const [hoveredDate, setHoveredDate] = useState<Date | null>(null);
    const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean }>({
        top: 0,
        left: 0,
        openUp: false
    });

    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const popoverRef = useRef<HTMLDivElement | null>(null);

    const updatePosition = useCallback(() => {
        const btn = triggerRef.current;
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        const popoverW = 304;
        const popoverH = 486;
        const margin = 12;

        let left = rect.right - popoverW;
        if (left < margin) left = margin;
        if (left + popoverW > window.innerWidth - margin) {
            left = window.innerWidth - popoverW - margin;
        }

        const spaceBelow = window.innerHeight - rect.bottom;
        const openUp = spaceBelow < popoverH + 12 && rect.top > popoverH + 12;
        const top = openUp
            ? Math.max(margin, rect.top - popoverH - 8)
            : Math.min(window.innerHeight - popoverH - margin, rect.bottom + 8);

        setCoords({ top, left, openUp });
    }, []);

    useEffect(() => {
        if (!open) return;
        updatePosition();

        const handleMouseDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                triggerRef.current?.contains(target) ||
                popoverRef.current?.contains(target)
            ) {
                return;
            }
            setOpen(false);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };

        const handleViewportChange = () => updatePosition();

        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('keydown', handleKeyDown);
        window.addEventListener('resize', handleViewportChange);
        window.addEventListener('scroll', handleViewportChange, true);

        return () => {
            document.removeEventListener('mousedown', handleMouseDown);
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('resize', handleViewportChange);
            window.removeEventListener('scroll', handleViewportChange, true);
        };
    }, [open, updatePosition]);

    const goPrevMonth = () => {
        if (viewMonth === 0) {
            setViewMonth(11);
            setViewYear(y => y - 1);
        } else {
            setViewMonth(m => m - 1);
        }
    };

    const goNextMonth = () => {
        if (viewMonth === 11) {
            setViewMonth(0);
            setViewYear(y => y + 1);
        } else {
            setViewMonth(m => m + 1);
        }
    };

    // Determine active highlighted start/end dates for visual calendar marking
    const activeRange: { start: Date | null; end: Date } =
        value.mode === 'custom' && value.startDate
            ? {
                  start: startOfDay(value.startDate),
                  end: startOfDay(value.endDate || value.startDate)
              }
            : getPresetRange(value.preset || 'Últimos 30 dias', today);

    const isCustomSingleDay =
        value.mode === 'custom' &&
        activeRange.start !== null &&
        isSameDay(activeRange.start, activeRange.end);

    // Exact day click rules:
    // 1. If a single custom day A is selected:
    //    - Clicking B > A selects the range [A, B] (e.g. day 5 -> day 16 = 5..16)
    //    - Clicking B < A ("voltou" nos dias) selects ONLY single day B ([B, B])
    //    - Clicking A again keeps single day A ([A, A])
    // 2. If a range [A, B] (A < B) is selected:
    //    - Clicking B again (e.g. clicking 16 again) collapses to ONLY single day B ([B, B])
    //    - Clicking any other day X starts a fresh single-day selection [X, X]
    // 3. If a preset is active:
    //    - Clicking any day X starts a fresh single-day selection [X, X]
    const handleDayClick = (clicked: Date) => {
        const d = startOfDay(clicked);
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());

        if (value.mode === 'custom' && value.startDate) {
            const currentStart = startOfDay(value.startDate);
            const currentEnd = startOfDay(value.endDate || value.startDate);

            if (isSameDay(currentStart, currentEnd)) {
                if (compareDays(d, currentStart) > 0) {
                    // Forward click: create range [currentStart, d]
                    onChange({ mode: 'custom', startDate: currentStart, endDate: d });
                    return;
                }
                // Backward or same-day click: single day [d, d]
                onChange({ mode: 'custom', startDate: d, endDate: d });
                return;
            }

            // Already a multi-day range [currentStart, currentEnd]:
            // Clicking currentEnd again (or any day) collapses cleanly to that single day [d, d]
            onChange({ mode: 'custom', startDate: d, endDate: d });
            return;
        }

        // Switching from preset to custom day selection
        onChange({ mode: 'custom', startDate: d, endDate: d });
    };

    // Hover preview range ONLY when a single custom day is active and user hovers forward (hovered > start)
    const previewEnd =
        isCustomSingleDay &&
        activeRange.start &&
        hoveredDate &&
        compareDays(hoveredDate, activeRange.start) > 0
            ? startOfDay(hoveredDate)
            : null;

    const cells = buildCalendarGrid(viewYear, viewMonth);

    // Human-readable active range footer summary
    const footerSummary = (() => {
        if (value.mode === 'preset' && value.preset === 'Tempo todo') {
            return 'Todo o histórico até hoje';
        }
        if (activeRange.start) {
            const days = countDaysInclusive(activeRange.start, activeRange.end);
            if (days === 1) {
                return `${formatFullDatePt(activeRange.start)} · 1 dia`;
            }
            return `${formatShortDatePt(activeRange.start)} – ${formatShortDatePt(activeRange.end)} · ${days} dias`;
        }
        return 'Todo o histórico';
    })();

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                data-no-glass="true"
                className="bexly-card-period-pill"
                onClick={() => {
                    if (!open) {
                        const focus =
                            value.mode === 'custom' && value.endDate
                                ? value.endDate
                                : value.mode === 'custom' && value.startDate
                                    ? value.startDate
                                    : new Date();
                        setViewYear(focus.getFullYear());
                        setViewMonth(focus.getMonth());
                    }
                    setOpen(prev => !prev);
                }}
            >
                <span>{formatDateFilterLabel(value)}</span>
                <ChevronDown
                    size={12}
                    style={{
                        opacity: 0.85,
                        transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease'
                    }}
                />
            </button>

            {typeof document !== 'undefined' &&
                createPortal(
                    <AnimatePresence>
                        {open && (
                            <motion.div
                                ref={popoverRef}
                                initial={{ opacity: 0, y: coords.openUp ? 8 : -8, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.96 }}
                                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                className="bexly-cal-popover"
                                style={{
                                    top: `${coords.top}px`,
                                    left: `${coords.left}px`
                                }}
                            >
                                {/* Signature Top Center Electric Blue Glowing Light Bar */}
                                <div className="bexly-cal-top-bar" aria-hidden="true" />

                                {/* Quick Preset Options (Hoje, Últimos 7 dias, Últimos 30 dias, Tempo todo) */}
                                <div
                                    style={{
                                        position: 'relative',
                                        zIndex: 2,
                                        padding: '16px 14px 10px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '2px'
                                    }}
                                >
                                    {PRESETS.map(preset => {
                                        const isActive = value.mode === 'preset' && value.preset === preset;
                                        return (
                                            <button
                                                key={preset}
                                                type="button"
                                                data-no-glass="true"
                                                className={`bexly-cal-preset-btn ${isActive ? 'active' : ''}`}
                                                onClick={() => {
                                                    const now = startOfDay(new Date());
                                                    setViewYear(now.getFullYear());
                                                    setViewMonth(now.getMonth());
                                                    onChange({ mode: 'preset', preset });
                                                }}
                                            >
                                                <span>{preset}</span>
                                                {isActive && (
                                                    <span
                                                        style={{
                                                            width: '6px',
                                                            height: '6px',
                                                            borderRadius: '50%',
                                                            backgroundColor: '#60a5fa',
                                                            boxShadow: '0 0 10px rgba(96, 165, 250, 0.95)'
                                                        }}
                                                    />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Subtle Luminous Blue Hairline Divider */}
                                <div
                                    style={{
                                        height: '1px',
                                        margin: '0 16px',
                                        background:
                                            'linear-gradient(90deg, transparent 0%, rgba(96, 165, 250, 0.24) 50%, transparent 100%)'
                                    }}
                                />

                                {/* Interactive Dark-Blue Calendar Section */}
                                <div
                                    style={{
                                        position: 'relative',
                                        zIndex: 2,
                                        padding: '14px 14px 12px'
                                    }}
                                    onMouseLeave={() => setHoveredDate(null)}
                                >
                                    {/* Month / Year Navigation Row */}
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            marginBottom: '12px',
                                            padding: '0 2px'
                                        }}
                                    >
                                        <button
                                            type="button"
                                            data-no-glass="true"
                                            className="bexly-cal-nav-btn"
                                            onClick={goPrevMonth}
                                            aria-label="Mês anterior"
                                        >
                                            <ChevronLeft size={15} />
                                        </button>

                                        <span
                                            style={{
                                                fontSize: '0.94rem',
                                                fontWeight: 600,
                                                color: '#ffffff',
                                                letterSpacing: '-0.01em'
                                            }}
                                        >
                                            {MONTHS_SHORT[viewMonth]} {viewYear}
                                        </span>

                                        <button
                                            type="button"
                                            data-no-glass="true"
                                            className="bexly-cal-nav-btn"
                                            onClick={goNextMonth}
                                            aria-label="Próximo mês"
                                        >
                                            <ChevronRight size={15} />
                                        </button>
                                    </div>

                                    {/* Weekday Headers */}
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(7, 1fr)',
                                            textAlign: 'center',
                                            marginBottom: '6px'
                                        }}
                                    >
                                        {WEEKDAYS.map(wd => (
                                            <span
                                                key={wd}
                                                style={{
                                                    fontSize: '0.63rem',
                                                    fontWeight: 500,
                                                    letterSpacing: '0.06em',
                                                    color: 'rgba(255, 255, 255, 0.38)'
                                                }}
                                            >
                                                {wd}
                                            </span>
                                        ))}
                                    </div>

                                    {/* 6x7 Days Grid with Continuous Range Band */}
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(7, 1fr)',
                                            rowGap: '2px',
                                            textAlign: 'center'
                                        }}
                                    >
                                        {cells.map((cell, idx) => {
                                            const col = idx % 7;
                                            const d = cell.date;
                                            const isToday = isSameDay(d, today);

                                            const isRangeStart =
                                                activeRange.start !== null && isSameDay(d, activeRange.start);
                                            const isRangeEnd = isSameDay(d, activeRange.end);

                                            const isInCommittedRange =
                                                activeRange.start !== null
                                                    ? compareDays(d, activeRange.start) >= 0 &&
                                                      compareDays(d, activeRange.end) <= 0
                                                    : compareDays(d, activeRange.end) <= 0;

                                            const isInPreviewRange =
                                                previewEnd !== null &&
                                                activeRange.start !== null &&
                                                compareDays(d, activeRange.start) >= 0 &&
                                                compareDays(d, previewEnd) <= 0;

                                            const isMultiDay =
                                                activeRange.start === null ||
                                                !isSameDay(activeRange.start, activeRange.end);

                                            const isSelectedEndpoint =
                                                isRangeStart ||
                                                isRangeEnd ||
                                                (previewEnd !== null && isSameDay(d, previewEnd));

                                            const showCommittedBand = isInCommittedRange && isMultiDay;
                                            const showPreviewBand = !showCommittedBand && isInPreviewRange;

                                            const cellClasses = [
                                                'bexly-cal-day-cell',
                                                showCommittedBand ? 'in-range' : '',
                                                showPreviewBand ? 'in-range-preview' : '',
                                                isRangeStart ? 'range-start' : '',
                                                (isRangeEnd && isMultiDay) ||
                                                (previewEnd !== null && isSameDay(d, previewEnd))
                                                    ? 'range-end'
                                                    : '',
                                                col === 0 ? 'row-first' : '',
                                                col === 6 ? 'row-last' : ''
                                            ]
                                                .filter(Boolean)
                                                .join(' ');

                                            const dayClasses = [
                                                'bexly-cal-day',
                                                !cell.inCurrentMonth ? 'muted' : '',
                                                showCommittedBand && !isSelectedEndpoint ? 'in-range-text' : '',
                                                isRangeStart || isRangeEnd ? 'selected' : '',
                                                isToday ? 'today' : ''
                                            ]
                                                .filter(Boolean)
                                                .join(' ');

                                            return (
                                                <div key={idx} className={cellClasses}>
                                                    <button
                                                        type="button"
                                                        data-no-glass="true"
                                                        className={dayClasses}
                                                        onMouseEnter={() => setHoveredDate(d)}
                                                        onClick={() => handleDayClick(d)}
                                                    >
                                                        {d.getDate()}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Compact Footer showing exact active range + quick close */}
                                    <div
                                        style={{
                                            marginTop: '10px',
                                            paddingTop: '10px',
                                            borderTop: '1px solid rgba(147, 197, 253, 0.12)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: '8px'
                                        }}
                                    >
                                        <span
                                            style={{
                                                fontSize: '0.7rem',
                                                color: 'rgba(191, 219, 254, 0.78)',
                                                fontWeight: 500
                                            }}
                                        >
                                            {footerSummary}
                                        </span>
                                        <button
                                            type="button"
                                            data-no-glass="true"
                                            onClick={() => setOpen(false)}
                                            style={{
                                                padding: '4px 10px',
                                                borderRadius: '9999px',
                                                border: '1px solid rgba(96, 165, 250, 0.35)',
                                                background: 'rgba(59, 130, 246, 0.22)',
                                                color: '#dbeafe',
                                                fontSize: '0.7rem',
                                                fontWeight: 600,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            Concluir
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>,
                    document.body
                )}
        </>
    );
}
