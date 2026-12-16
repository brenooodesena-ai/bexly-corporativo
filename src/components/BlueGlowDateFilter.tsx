import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

export type DateFilterPreset = 'Hoje' | 'Últimos 7 dias' | 'Últimos 30 dias' | 'Tempo todo';

export interface DateFilterValue {
    mode: 'preset' | 'date';
    preset?: DateFilterPreset;
    date?: Date;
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

function isSameDay(a: Date, b: Date): boolean {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

export function formatDateFilterLabel(val: DateFilterValue): string {
    if (val.mode === 'date' && val.date) {
        return `${val.date.getDate()} ${MONTHS_SHORT[val.date.getMonth()]}`;
    }
    return val.preset || 'Últimos 30 dias';
}

export function formatFullDatePt(d: Date): string {
    return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

interface CalendarCell {
    date: Date;
    inCurrentMonth: boolean;
}

function buildCalendarGrid(year: number, month: number): CalendarCell[] {
    const firstOfMonth = new Date(year, month, 1);
    // Monday-first offset: JS getDay() is 0=Sun..6=Sat -> convert to 0=Mon..6=Sun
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
    const today = new Date();
    const initialDisplayDate = value.mode === 'date' && value.date ? value.date : today;

    const [open, setOpen] = useState(false);
    const [viewYear, setViewYear] = useState(initialDisplayDate.getFullYear());
    const [viewMonth, setViewMonth] = useState(initialDisplayDate.getMonth());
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
        const popoverH = 446;
        const margin = 12;

        // Align right edge of popover with right edge of pill, clamped inside viewport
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

    const selectedDate =
        value.mode === 'date' && value.date
            ? value.date
            : value.preset === 'Hoje'
                ? today
                : today;

    const cells = buildCalendarGrid(viewYear, viewMonth);

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                data-no-glass="true"
                className="bexly-card-period-pill"
                onClick={() => {
                    if (!open) {
                        const focusDate = value.mode === 'date' && value.date ? value.date : new Date();
                        setViewYear(focusDate.getFullYear());
                        setViewMonth(focusDate.getMonth());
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
                                                    onChange({ mode: 'preset', preset });
                                                    setOpen(false);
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

                                {/* Interactive Dark-Blue Calendar Section (Image 2 Design in Blue) */}
                                <div
                                    style={{
                                        position: 'relative',
                                        zIndex: 2,
                                        padding: '14px 16px 18px'
                                    }}
                                >
                                    {/* Month / Year Navigation Row */}
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            marginBottom: '14px'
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
                                                fontSize: '0.95rem',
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
                                            marginBottom: '8px'
                                        }}
                                    >
                                        {WEEKDAYS.map(wd => (
                                            <span
                                                key={wd}
                                                style={{
                                                    fontSize: '0.64rem',
                                                    fontWeight: 500,
                                                    letterSpacing: '0.06em',
                                                    color: 'rgba(255, 255, 255, 0.38)'
                                                }}
                                            >
                                                {wd}
                                            </span>
                                        ))}
                                    </div>

                                    {/* 6x7 Days Grid */}
                                    <div
                                        style={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(7, 1fr)',
                                            rowGap: '4px',
                                            textAlign: 'center'
                                        }}
                                    >
                                        {cells.map((cell, idx) => {
                                            const isSelected = isSameDay(cell.date, selectedDate);
                                            const isToday = isSameDay(cell.date, today);
                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    data-no-glass="true"
                                                    className={`bexly-cal-day ${
                                                        !cell.inCurrentMonth ? 'muted' : ''
                                                    } ${isSelected ? 'selected' : ''} ${
                                                        isToday ? 'today' : ''
                                                    }`}
                                                    onClick={() => {
                                                        setViewYear(cell.date.getFullYear());
                                                        setViewMonth(cell.date.getMonth());
                                                        onChange({ mode: 'date', date: cell.date });
                                                        setOpen(false);
                                                    }}
                                                >
                                                    {cell.date.getDate()}
                                                </button>
                                            );
                                        })}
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
