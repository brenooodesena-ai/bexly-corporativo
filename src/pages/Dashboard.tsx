import { useState, useEffect, useLayoutEffect, useRef, useId } from 'react';
import { motion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import {
    Users,
    ArrowUpRight,
    ArrowDownRight,
    Instagram,
    CheckCircle2,
    Send
} from 'lucide-react';
import { useInstagramAutomation } from '../context/InstagramAutomationContext';
import { useAuth } from '../context/AuthContext';
import {
    BlueGlowDateFilter,
    addDays,
    countDaysInclusive,
    formatFullDatePt,
    formatShortDatePt,
    isSameDay,
    type DateFilterPreset,
    type DateFilterValue
} from '../components/BlueGlowDateFilter';

interface MetricPeriodData {
    value: string;
    comparison: string;
    up: boolean;
    pathD: string;
    peakRatio: number;
}

interface LuminousMetricSpec {
    id: string;
    label: string;
    updatedText: string;
    presets: Record<DateFilterPreset, MetricPeriodData>;
    getCustomRangeData: (startDate: Date, endDate: Date) => MetricPeriodData;
}

// ── Rolling Odometer Digit Display (matching reference video 00:00 -> 00:02) ──
const DIGIT_STACK = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function RollingOdometer({
    value,
    animKey,
    delayMs = 0
}: {
    value: string;
    animKey: string;
    delayMs?: number;
}) {
    const [rolled, setRolled] = useState(false);

    useEffect(() => {
        setRolled(false);
        let raf2 = 0;
        const raf1 = requestAnimationFrame(() => {
            raf2 = requestAnimationFrame(() => setRolled(true));
        });
        return () => {
            cancelAnimationFrame(raf1);
            cancelAnimationFrame(raf2);
        };
    }, [animKey, value]);

    const chars = value.split('');

    return (
        <span
            aria-label={value}
            style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1.08
            }}
        >
            {chars.map((char, idx) => {
                const isDigit = char >= '0' && char <= '9';
                if (!isDigit) {
                    return (
                        <span
                            key={`${animKey}-ch-${idx}`}
                            style={{
                                display: 'inline-block',
                                whiteSpace: 'pre'
                            }}
                        >
                            {char}
                        </span>
                    );
                }

                const targetDigit = parseInt(char, 10);
                // Start from a visually distinct offset digit so every digit rolls smoothly on GPU compositor
                const startDigit = (targetDigit + 6 + (idx % 3)) % 10;
                const activeDigit = rolled ? targetDigit : startDigit;

                return (
                    <span
                        key={`${animKey}-dg-${idx}`}
                        style={{
                            display: 'inline-block',
                            height: '1.08em',
                            overflow: 'hidden',
                            position: 'relative',
                            verticalAlign: 'bottom'
                        }}
                    >
                        <span
                            style={{
                                display: 'flex',
                                flexDirection: 'column',
                                lineHeight: '1.08em',
                                transform: `translate3d(0, -${activeDigit * 10}%, 0)`,
                                transition: rolled
                                    ? `transform ${(0.88 + idx * 0.07).toFixed(2)}s cubic-bezier(0.16, 1, 0.3, 1) ${delayMs}ms`
                                    : 'none',
                                willChange: 'transform',
                                backfaceVisibility: 'hidden'
                            }}
                        >
                            {DIGIT_STACK.map(d => (
                                <span
                                    key={d}
                                    style={{
                                        height: '1.08em',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}
                                >
                                    {d}
                                </span>
                            ))}
                        </span>
                    </span>
                );
            })}
        </span>
    );
}

const WAVE_SAMPLES = 72;

function sampleWavePath(pathEl: SVGPathElement, total: number): { rx: number; ry: number }[] {
    const pts: { rx: number; ry: number }[] = [];
    for (let i = 0; i <= WAVE_SAMPLES; i++) {
        const pt = pathEl.getPointAtLength((total * i) / WAVE_SAMPLES);
        pts.push({ rx: pt.x / 320, ry: pt.y / 124 });
    }
    return pts;
}

function interpolateSampledPoint(
    pts: { rx: number; ry: number }[],
    ratio: number
): { rx: number; ry: number } {
    if (pts.length === 0) return { rx: 0, ry: 0.74 };
    const clamped = Math.max(0, Math.min(1, ratio));
    const exactIdx = clamped * (pts.length - 1);
    const i0 = Math.floor(exactIdx);
    const i1 = Math.min(i0 + 1, pts.length - 1);
    const frac = exactIdx - i0;
    const p0 = pts[i0];
    const p1 = pts[i1];
    return {
        rx: p0.rx + (p1.rx - p0.rx) * frac,
        ry: p0.ry + (p1.ry - p0.ry) * frac
    };
}

// ── Luminous Animated Wave Curve + Traveling Glowing Orb (Zero per-frame React re-render) ──
function LuminousWaveCurve({
    pathD,
    peakRatio,
    animKey,
    delayMs = 0
}: {
    pathD: string;
    peakRatio: number;
    animKey: string;
    delayMs?: number;
}) {
    const uid = useId().replace(/:/g, '');
    const containerRef = useRef<HTMLDivElement | null>(null);
    const crispPathRef = useRef<SVGPathElement | null>(null);
    const auraWideRef = useRef<SVGPathElement | null>(null);
    const auraMidRef = useRef<SVGPathElement | null>(null);
    const orbWrapRef = useRef<HTMLDivElement | null>(null);
    const orbPulseRef = useRef<HTMLDivElement | null>(null);

    const sizeRef = useRef<{ w: number; h: number }>({ w: 320, h: 126 });
    const samplesRef = useRef<{ rx: number; ry: number }[]>([]);
    const settledRef = useRef(false);
    const currentRatioRef = useRef(peakRatio);

    const positionOrbAtRatio = (ratio: number, opacity: number) => {
        const orbWrap = orbWrapRef.current;
        if (!orbWrap) return;
        const { rx, ry } = interpolateSampledPoint(samplesRef.current, ratio);
        const { w, h } = sizeRef.current;
        const xPx = rx * w;
        const yPx = ry * h;
        orbWrap.style.transform = `translate3d(${xPx.toFixed(2)}px, ${yPx.toFixed(2)}px, 0) translate(-50%, -50%)`;
        orbWrap.style.opacity = opacity.toFixed(3);
    };

    useEffect(() => {
        const containerEl = containerRef.current;
        if (!containerEl) return;

        const updateSize = () => {
            sizeRef.current = {
                w: containerEl.clientWidth || 320,
                h: containerEl.clientHeight || 126
            };
            if (settledRef.current) {
                positionOrbAtRatio(currentRatioRef.current, 1);
            }
        };

        updateSize();
        const ro = new ResizeObserver(updateSize);
        ro.observe(containerEl);
        return () => ro.disconnect();
    }, []);

    useLayoutEffect(() => {
        const crispEl = crispPathRef.current;
        const auraWideEl = auraWideRef.current;
        const auraMidEl = auraMidRef.current;
        const orbWrapEl = orbWrapRef.current;
        const orbPulseEl = orbPulseRef.current;
        if (!crispEl || !auraWideEl || !auraMidEl || !orbWrapEl) return;

        const total = crispEl.getTotalLength() || 420;
        const pathLenStr = String(total);
        const initialOffset = String(total);

        [crispEl, auraWideEl, auraMidEl].forEach(el => {
            el.style.strokeDasharray = pathLenStr;
            el.style.strokeDashoffset = initialOffset;
        });

        samplesRef.current = sampleWavePath(crispEl, total);
        settledRef.current = false;
        currentRatioRef.current = peakRatio;
        orbPulseEl?.classList.remove('bexly-orb-settled');
        positionOrbAtRatio(0, 0);

        let rafId = 0;
        let startTime: number | null = null;
        const sweepDuration = 1280;
        const settleDuration = 640;

        const easeInOutCubic = (t: number) =>
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

        const setAllDashOffsets = (offsetVal: number) => {
            const val = offsetVal.toFixed(2);
            crispEl.style.strokeDashoffset = val;
            auraWideEl.style.strokeDashoffset = val;
            auraMidEl.style.strokeDashoffset = val;
        };

        const timeoutId = window.setTimeout(() => {
            const step = (now: number) => {
                if (startTime === null) startTime = now;
                const elapsed = now - startTime;

                if (elapsed <= sweepDuration) {
                    const p = easeInOutCubic(Math.min(elapsed / sweepDuration, 1));
                    currentRatioRef.current = p;
                    setAllDashOffsets(total * (1 - p));
                    positionOrbAtRatio(p, p < 0.04 ? p / 0.04 : 1);
                    rafId = requestAnimationFrame(step);
                } else if (elapsed <= sweepDuration + settleDuration) {
                    const p2 = easeOutCubic(Math.min((elapsed - sweepDuration) / settleDuration, 1));
                    const ratio = 1 + (peakRatio - 1) * p2;
                    currentRatioRef.current = ratio;
                    setAllDashOffsets(0);
                    positionOrbAtRatio(ratio, 1);
                    rafId = requestAnimationFrame(step);
                } else {
                    currentRatioRef.current = peakRatio;
                    setAllDashOffsets(0);
                    positionOrbAtRatio(peakRatio, 1);
                    settledRef.current = true;
                    orbPulseEl?.classList.add('bexly-orb-settled');
                }
            };

            rafId = requestAnimationFrame(step);
        }, delayMs);

        return () => {
            window.clearTimeout(timeoutId);
            cancelAnimationFrame(rafId);
        };
    }, [pathD, peakRatio, animKey, delayMs]);

    return (
        <div
            ref={containerRef}
            style={{
                position: 'relative',
                width: '100%',
                height: '126px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 2
            }}
        >
            <svg
                viewBox="0 0 320 124"
                preserveAspectRatio="none"
                style={{ width: '100%', height: '100%', overflow: 'visible' }}
            >
                <defs>
                    {/* Horizontal fade-in / fade-out wave stroke matching video & photo */}
                    <linearGradient id={`wave-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#3b82f6" stopOpacity="0" />
                        <stop offset="16%" stopColor="#60a5fa" stopOpacity="0.62" />
                        <stop offset="48%" stopColor="#bfdbfe" stopOpacity="1" />
                        <stop offset="68%" stopColor="#7db4ff" stopOpacity="0.88" />
                        <stop offset="86%" stopColor="#3b82f6" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
                    </linearGradient>
                </defs>

                {/* Faint static guide silhouette */}
                <path
                    d={pathD}
                    fill="none"
                    stroke={`url(#wave-grad-${uid})`}
                    strokeWidth="1.4"
                    vectorEffect="non-scaling-stroke"
                    opacity="0.16"
                />

                {/* Layered GPU-friendly glowing aura strokes (replaces expensive animated feGaussianBlur) */}
                <path
                    ref={auraWideRef}
                    d={pathD}
                    fill="none"
                    stroke={`url(#wave-grad-${uid})`}
                    strokeWidth="14"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    opacity="0.11"
                    style={{ willChange: 'stroke-dashoffset' }}
                />

                <path
                    ref={auraMidRef}
                    d={pathD}
                    fill="none"
                    stroke={`url(#wave-grad-${uid})`}
                    strokeWidth="7"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    opacity="0.24"
                    style={{ willChange: 'stroke-dashoffset' }}
                />

                {/* Crisp luminous wave stroke */}
                <path
                    ref={crispPathRef}
                    d={pathD}
                    fill="none"
                    stroke={`url(#wave-grad-${uid})`}
                    strokeWidth="2.8"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    style={{ willChange: 'stroke-dashoffset' }}
                />
            </svg>

            {/* Perfectly circular luminous orb tracking the SVG path via GPU translate3d */}
            <div
                ref={orbWrapRef}
                style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    transform: 'translate3d(0px, 92px, 0) translate(-50%, -50%)',
                    opacity: 0,
                    pointerEvents: 'none',
                    willChange: 'transform, opacity',
                    zIndex: 4
                }}
            >
                <div
                    ref={orbPulseRef}
                    style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '50%',
                        background:
                            'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(219,234,254,0.88) 22%, rgba(96,165,250,0.48) 48%, rgba(37,99,235,0) 76%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                >
                    <div
                        style={{
                            width: '13px',
                            height: '13px',
                            borderRadius: '50%',
                            background: 'radial-gradient(circle at 38% 34%, #ffffff 0%, #dbeafe 52%, #60a5fa 100%)',
                            boxShadow:
                                '0 0 12px 3px rgba(191, 219, 254, 0.92), 0 0 24px 6px rgba(59, 130, 246, 0.72)'
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

// ── Luminous Metric Data Card (Video + Photo Reference + Blue Glow Calendar Filter) ──
function LuminousMetricCard({
    spec,
    cardIndex
}: {
    spec: LuminousMetricSpec;
    cardIndex: number;
}) {
    const [filter, setFilter] = useState<DateFilterValue>({
        mode: 'preset',
        preset: 'Últimos 30 dias'
    });
    const [replayCount, setReplayCount] = useState(0);

    const activeData =
        filter.mode === 'custom' && filter.startDate
            ? spec.getCustomRangeData(filter.startDate, filter.endDate || filter.startDate)
            : spec.presets[filter.preset || 'Últimos 30 dias'];

    const filterKey =
        filter.mode === 'custom' && filter.startDate
            ? `range-${filter.startDate.getFullYear()}-${filter.startDate.getMonth()}-${filter.startDate.getDate()}_to_${(filter.endDate || filter.startDate).getFullYear()}-${(filter.endDate || filter.startDate).getMonth()}-${(filter.endDate || filter.startDate).getDate()}`
            : `preset-${filter.preset || 'Últimos 30 dias'}`;

    const animKey = `${spec.id}-${filterKey}-${replayCount}`;

    return (
        <div
            className="bexly-luminous-card"
            style={{
                minHeight: '348px',
                padding: '22px 22px 28px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between'
            }}
        >
            {/* Subtle luminous architectural grid layer (exact match to reference photo) */}
            <div className="bexly-luminous-card-grid" />

            {/* Top Header Row: Updated timestamp + Luminous Blue Date & Calendar Filter */}
            <div
                style={{
                    position: 'relative',
                    zIndex: 4,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px'
                }}
            >
                <span
                    style={{
                        fontSize: '0.73rem',
                        fontWeight: 400,
                        color: 'rgba(226, 232, 240, 0.62)',
                        letterSpacing: '0.005em',
                        whiteSpace: 'nowrap',
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                    }}
                >
                    {spec.updatedText}
                </span>

                <BlueGlowDateFilter value={filter} onChange={setFilter} />
            </div>

            {/* Center Luminous Curve (Click to replay wave & rolling counter) */}
            <div
                onClick={() => setReplayCount(c => c + 1)}
                title="Clique para reproduzir a animação"
                style={{
                    position: 'relative',
                    zIndex: 2,
                    margin: '8px -22px 4px',
                    cursor: 'pointer'
                }}
            >
                <LuminousWaveCurve
                    pathD={activeData.pathD}
                    peakRatio={activeData.peakRatio}
                    animKey={animKey}
                    delayMs={replayCount === 0 ? cardIndex * 140 : 0}
                />
            </div>

            {/* Bottom Centered Metric Typography (Exact hierarchy from reference video & photo) */}
            <div
                style={{
                    position: 'relative',
                    zIndex: 3,
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px'
                }}
            >
                <span
                    style={{
                        fontSize: '0.84rem',
                        fontWeight: 400,
                        color: 'rgba(226, 232, 240, 0.72)',
                        letterSpacing: '0.005em'
                    }}
                >
                    {spec.label}
                </span>

                <div
                    style={{
                        display: 'inline-flex',
                        alignItems: 'flex-start',
                        justifyContent: 'center',
                        gap: '3px',
                        marginTop: '2px'
                    }}
                >
                    <span
                        style={{
                            fontSize: 'clamp(1.85rem, 2.5vw, 2.45rem)',
                            fontWeight: 600,
                            color: '#ffffff',
                            letterSpacing: '-0.03em',
                            textShadow: '0 4px 22px rgba(96, 165, 250, 0.28)'
                        }}
                    >
                        <RollingOdometer
                            value={activeData.value}
                            animKey={animKey}
                            delayMs={replayCount === 0 ? cardIndex * 140 : 0}
                        />
                    </span>

                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            marginTop: '4px',
                            color: activeData.up ? '#4ade80' : '#fb7185'
                        }}
                    >
                        {activeData.up ? <ArrowUpRight size={13} strokeWidth={2.4} /> : <ArrowDownRight size={13} strokeWidth={2.4} />}
                    </span>
                </div>

                <span
                    style={{
                        fontSize: '0.72rem',
                        fontWeight: 400,
                        color: 'rgba(148, 163, 184, 0.78)',
                        marginTop: '2px'
                    }}
                >
                    {activeData.comparison}
                </span>
            </div>
        </div>
    );
}

// ── Vertical Pill Bar Chart (Harmonized with Bexly Electric Blue Glow) ───────
function VisionVerticalBars({
    data,
    selectedIdx,
    onSelect
}: {
    data: { label: string; value: number; formatted: string }[];
    selectedIdx: number;
    onSelect: (idx: number) => void;
}) {
    const maxVal = Math.max(...data.map(d => d.value), 1);

    return (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '170px', gap: '8px', paddingTop: '32px' }}>
            {data.map((item, idx) => {
                const isSelected = idx === selectedIdx;
                const heightPct = Math.max(Math.round((item.value / maxVal) * 100), 18);

                return (
                    <div
                        key={idx}
                        onClick={() => onSelect(idx)}
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            flex: 1,
                            height: '100%',
                            justifyContent: 'flex-end',
                            position: 'relative',
                            cursor: 'pointer'
                        }}
                    >
                        {isSelected && (
                            <motion.div
                                initial={{ opacity: 0, y: 6, scale: 0.9 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ type: 'spring', stiffness: 450, damping: 25 }}
                                style={{
                                    position: 'absolute',
                                    top: `${Math.max(100 - heightPct - 24, 0)}%`,
                                    transform: 'translateY(-100%)',
                                    padding: '4px 10px',
                                    background: 'linear-gradient(135deg, #dbeafe 0%, #93c5fd 100%)',
                                    borderRadius: '9999px',
                                    color: '#020617',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    whiteSpace: 'nowrap',
                                    boxShadow: '0 8px 24px rgba(59, 130, 246, 0.45)',
                                    zIndex: 10,
                                    pointerEvents: 'none'
                                }}
                            >
                                {item.formatted}
                            </motion.div>
                        )}

                        <div
                            style={{
                                width: '14px',
                                height: '100%',
                                display: 'flex',
                                alignItems: 'flex-end',
                                background: 'rgba(147, 197, 253, 0.08)',
                                border: '1px solid rgba(96, 165, 250, 0.12)',
                                borderRadius: '9999px',
                                overflow: 'hidden',
                                padding: '1px'
                            }}
                        >
                            <motion.div
                                initial={{ scaleY: 0 }}
                                animate={{ scaleY: 1 }}
                                transition={{ type: 'spring', stiffness: 220, damping: 24, delay: idx * 0.03 }}
                                style={{
                                    width: '100%',
                                    height: `${heightPct}%`,
                                    transformOrigin: 'bottom',
                                    willChange: 'transform',
                                    borderRadius: '9999px',
                                    background: isSelected
                                        ? 'linear-gradient(180deg, #bfdbfe 0%, #60a5fa 45%, #2563eb 100%)'
                                        : 'linear-gradient(180deg, rgba(191,219,254,0.52) 0%, rgba(59,130,246,0.18) 100%)',
                                    boxShadow: isSelected ? '0 0 18px rgba(96, 165, 250, 0.8)' : 'none',
                                    transition: 'background 0.25s ease, box-shadow 0.25s ease'
                                }}
                            />
                        </div>

                        <span style={{
                            marginTop: '10px',
                            fontSize: '0.68rem',
                            color: isSelected ? '#ffffff' : 'rgba(226, 232, 240, 0.45)',
                            fontWeight: isSelected ? 600 : 400,
                            whiteSpace: 'nowrap'
                        }}>
                            {item.label}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

// ── Donut Chart (Category Breakdown) ─────────────────────────────────────────
function VisionDonutChart({
    segments,
    totalLabel = '1.240'
}: {
    segments: { label: string; value: number; color: string }[];
    totalLabel?: string;
}) {
    const total = segments.reduce((s, sg) => s + sg.value, 0) || 1;
    let cumulative = 0;
    const R = 48, CX = 60, CY = 60, stroke = 14;
    const circumference = 2 * Math.PI * R;

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '22px' }}>
            <div style={{ position: 'relative', width: 120, height: 120, flexShrink: 0 }}>
                <svg width={120} height={120} viewBox="0 0 120 120" style={{ transform: 'rotate(-90deg)' }}>
                    {segments.map((sg, i) => {
                        const pct = sg.value / total;
                        const dash = circumference * pct;
                        const offset = circumference * cumulative;
                        cumulative += pct;

                        return (
                            <circle
                                key={i}
                                cx={CX}
                                cy={CY}
                                r={R}
                                fill="none"
                                stroke={sg.color}
                                strokeWidth={stroke}
                                strokeDasharray={`${Math.max(dash - 3, 0)} ${circumference}`}
                                strokeDashoffset={-offset}
                                strokeLinecap="round"
                                style={{ transition: 'stroke-dasharray 0.8s ease' }}
                            />
                        );
                    })}
                </svg>
                <div style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none'
                }}>
                    <span style={{ fontSize: '0.62rem', color: 'rgba(226,232,240,0.48)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Total</span>
                    <span style={{ fontSize: '1.25rem', fontWeight: 700, color: '#ffffff', letterSpacing: '-0.02em' }}>{totalLabel}</span>
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                {segments.map(sg => (
                    <div key={sg.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                backgroundColor: sg.color,
                                boxShadow: `0 0 8px ${sg.color}`,
                                flexShrink: 0
                            }} />
                            <span style={{ fontSize: '0.74rem', color: 'rgba(226,232,240,0.74)' }}>{sg.label}</span>
                        </div>
                        <span style={{ fontSize: '0.74rem', color: '#ffffff', fontWeight: 600 }}>{sg.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// ── Staggered Entrance Variants ──────────────────────────────────────────────
const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.05,
            delayChildren: 0.01
        }
    }
};

const itemVariants: Variants = {
    hidden: { opacity: 0, y: 14, scale: 0.985 },
    show: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: {
            duration: 0.34,
            ease: [0.22, 1, 0.36, 1]
        }
    }
};

// ── Main Dashboard Component ─────────────────────────────────────────────────
const Dashboard = () => {
    const { leads, automations, account } = useInstagramAutomation();
    const { user, dbUser } = useAuth();

    const [selectedBarIdx, setSelectedBarIdx] = useState(2);
    const [customerFilter, setCustomerFilter] = useState<'Todos' | 'VIP' | 'Leads' | 'Ativos'>('Todos');

    const totalLeads = leads.length;
    const totalRevenue = leads
        .filter(l => l.status === 'Cliente')
        .reduce((s, l) => s + (l.attributedValue || 0), 0);
    const userName = (user?.user_metadata?.full_name || dbUser?.name || 'Breno').split(' ')[0];

    const conversionRateVal =
        totalLeads > 0
            ? `${Math.max(Math.round((leads.filter(l => l.status === 'Cliente').length / totalLeads) * 100), 12)}%`
            : '400%';

    const revenueVal = totalRevenue > 0 ? `R$ ${totalRevenue.toLocaleString('pt-BR')}` : 'R$ 98.884';
    const visitorsVal = totalLeads > 0 ? `${(totalLeads * 350).toLocaleString('pt-BR')}` : '45.600';
    const netProfitVal = totalRevenue > 0 ? `R$ ${Math.round(totalRevenue * 0.65).toLocaleString('pt-BR')}` : 'R$ 60.450';

    // Deterministic curve variants when user picks a specific calendar date
    const dateCurves = [
        { pathD: 'M 0 100 C 38 78, 72 112, 108 102 C 136 94, 134 22, 166 22 C 194 22, 200 100, 240 106 C 272 110, 294 94, 320 86', peakRatio: 0.49 },
        { pathD: 'M 0 104 C 42 94, 84 114, 122 96 C 148 82, 150 28, 178 28 C 206 28, 214 96, 254 102 C 282 106, 302 92, 320 84', peakRatio: 0.53 },
        { pathD: 'M 0 98 C 34 86, 68 108, 102 96 C 128 86, 134 32, 162 32 C 190 32, 204 98, 246 104 C 276 108, 298 96, 320 90', peakRatio: 0.48 },
        { pathD: 'M 0 102 C 40 84, 78 112, 114 98 C 142 86, 140 24, 172 24 C 202 24, 210 98, 248 105 C 278 110, 298 92, 320 82', peakRatio: 0.50 }
    ];

    const dateSeed = (d: Date, salt: number) =>
        Math.abs((d.getFullYear() * 37 + (d.getMonth() + 1) * 17 + d.getDate() * 13 + salt * 7) % 100);

    const buildRangeSummary = (start: Date, end: Date) => {
        if (isSameDay(start, end)) {
            return `Em ${formatFullDatePt(start)}`;
        }
        const days = countDaysInclusive(start, end);
        return `De ${formatShortDatePt(start)} até ${formatShortDatePt(end)} · ${days} dias`;
    };

    const sumDailyAcrossRange = (start: Date, end: Date, dailyFn: (d: Date) => number) => {
        const days = Math.min(Math.max(countDaysInclusive(start, end), 1), 366);
        let total = 0;
        for (let i = 0; i < days; i++) {
            total += dailyFn(addDays(start, i));
        }
        return { total, days };
    };

    // 4 Luminous Data Cards (exact design from reference video + subtle grid + blue glow calendar range filter)
    const luminousCards: LuminousMetricSpec[] = [
        {
            id: 'conversion',
            label: 'Taxa de conversão',
            updatedText: 'Atualizado há 2h',
            presets: {
                'Hoje': {
                    value: '68%',
                    comparison: 'Aumento vs ontem',
                    up: true,
                    pathD: 'M 0 98 C 34 86, 68 108, 102 96 C 128 86, 134 34, 162 34 C 190 34, 204 98, 246 104 C 276 108, 298 96, 320 90',
                    peakRatio: 0.48
                },
                'Últimos 7 dias': {
                    value: '184%',
                    comparison: 'Aumento vs semana anterior',
                    up: true,
                    pathD: 'M 0 104 C 42 94, 84 114, 122 96 C 148 82, 150 28, 178 28 C 206 28, 214 96, 254 102 C 282 106, 302 92, 320 84',
                    peakRatio: 0.53
                },
                'Últimos 30 dias': {
                    value: conversionRateVal,
                    comparison: 'Aumento vs mês anterior',
                    up: true,
                    pathD: 'M 0 100 C 38 78, 72 112, 108 102 C 136 94, 134 22, 166 22 C 194 22, 200 100, 240 106 C 272 110, 294 94, 320 86',
                    peakRatio: 0.49
                },
                'Tempo todo': {
                    value: '620%',
                    comparison: 'Acumulado desde o início',
                    up: true,
                    pathD: 'M 0 102 C 40 84, 78 112, 114 98 C 142 86, 140 20, 172 20 C 202 20, 210 98, 248 105 C 278 110, 298 92, 320 82',
                    peakRatio: 0.50
                }
            },
            getCustomRangeData: (start, end) => {
                const { total, days } = sumDailyAcrossRange(start, end, d => 42 + (dateSeed(d, 1) % 54));
                const avg = Math.round(total / days);
                const weighted = days === 1 ? avg : Math.round(avg * (1 + Math.min(days, 30) * 0.08));
                const s = dateSeed(end, 1);
                const curve = dateCurves[(s + days) % dateCurves.length];
                return {
                    value: `${weighted}%`,
                    comparison: buildRangeSummary(start, end),
                    up: s % 5 !== 0 || days > 1,
                    ...curve
                };
            }
        },
        {
            id: 'revenue',
            label: 'Receita total',
            updatedText: 'Atualizado há 2h',
            presets: {
                'Hoje': {
                    value: 'R$ 4.180',
                    comparison: '+1,94% vs ontem',
                    up: true,
                    pathD: 'M 0 100 C 40 90, 76 112, 114 98 C 142 88, 144 36, 174 36 C 202 36, 212 96, 252 100 C 280 102, 302 90, 320 86',
                    peakRatio: 0.51
                },
                'Últimos 7 dias': {
                    value: 'R$ 26.420',
                    comparison: '+6,12% vs semana anterior',
                    up: true,
                    pathD: 'M 0 102 C 36 82, 74 110, 112 96 C 138 86, 142 30, 170 30 C 198 30, 208 98, 248 102 C 278 105, 298 90, 320 80',
                    peakRatio: 0.50
                },
                'Últimos 30 dias': {
                    value: revenueVal,
                    comparison: '+3,87% vs mês anterior',
                    up: true,
                    pathD: 'M 0 104 C 44 86, 80 112, 118 98 C 148 86, 146 24, 178 24 C 208 24, 214 96, 252 104 C 280 110, 300 92, 320 82',
                    peakRatio: 0.52
                },
                'Tempo todo': {
                    value: 'R$ 482.900',
                    comparison: 'Receita histórica total',
                    up: true,
                    pathD: 'M 0 100 C 38 78, 72 112, 108 102 C 136 94, 134 22, 166 22 C 194 22, 200 100, 240 106 C 272 110, 294 94, 320 86',
                    peakRatio: 0.49
                }
            },
            getCustomRangeData: (start, end) => {
                const { total, days } = sumDailyAcrossRange(start, end, d => 2100 + dateSeed(d, 2) * 32);
                const s = dateSeed(end, 2);
                const curve = dateCurves[(s + days) % dateCurves.length];
                return {
                    value: `R$ ${total.toLocaleString('pt-BR')}`,
                    comparison: buildRangeSummary(start, end),
                    up: s % 6 !== 0 || days > 1,
                    ...curve
                };
            }
        },
        {
            id: 'visitors',
            label: 'Visitantes totais',
            updatedText: 'Atualizado há 1h',
            presets: {
                'Hoje': {
                    value: '1.920',
                    comparison: '-0,87% vs ontem',
                    up: false,
                    pathD: 'M 0 96 C 36 86, 72 108, 108 98 C 136 90, 138 38, 166 38 C 194 38, 206 96, 246 102 C 274 106, 298 98, 320 92',
                    peakRatio: 0.49
                },
                'Últimos 7 dias': {
                    value: '12.840',
                    comparison: '+4,85% vs semana anterior',
                    up: true,
                    pathD: 'M 0 102 C 40 88, 76 112, 116 98 C 144 88, 148 28, 176 28 C 204 28, 214 96, 252 104 C 280 108, 300 94, 320 88',
                    peakRatio: 0.52
                },
                'Últimos 30 dias': {
                    value: visitorsVal,
                    comparison: '+2,41% vs mês anterior',
                    up: true,
                    pathD: 'M 0 98 C 34 80, 68 110, 104 100 C 132 92, 132 26, 160 26 C 188 26, 198 98, 238 104 C 270 108, 296 92, 320 84',
                    peakRatio: 0.47
                },
                'Tempo todo': {
                    value: '218.400',
                    comparison: 'Audiência total alcançada',
                    up: true,
                    pathD: 'M 0 104 C 42 94, 84 114, 122 96 C 148 82, 150 28, 178 28 C 206 28, 214 96, 254 102 C 282 106, 302 92, 320 84',
                    peakRatio: 0.53
                }
            },
            getCustomRangeData: (start, end) => {
                const { total, days } = sumDailyAcrossRange(start, end, d => 980 + dateSeed(d, 3) * 14);
                const s = dateSeed(end, 3);
                const curve = dateCurves[(s + days) % dateCurves.length];
                return {
                    value: total.toLocaleString('pt-BR'),
                    comparison: buildRangeSummary(start, end),
                    up: s % 4 !== 0 || days > 1,
                    ...curve
                };
            }
        },
        {
            id: 'profit',
            label: 'Lucro líquido',
            updatedText: 'Atualizado há 2h',
            presets: {
                'Hoje': {
                    value: 'R$ 2.740',
                    comparison: '+3,15% vs ontem',
                    up: true,
                    pathD: 'M 0 100 C 36 86, 72 110, 108 96 C 136 86, 138 32, 166 32 C 194 32, 206 98, 246 102 C 276 106, 298 94, 320 88',
                    peakRatio: 0.49
                },
                'Últimos 7 dias': {
                    value: 'R$ 17.180',
                    comparison: '+7,20% vs semana anterior',
                    up: true,
                    pathD: 'M 0 104 C 38 88, 74 114, 112 98 C 140 86, 142 26, 170 26 C 198 26, 208 98, 248 104 C 278 108, 298 92, 320 84',
                    peakRatio: 0.50
                },
                'Últimos 30 dias': {
                    value: netProfitVal,
                    comparison: '+5,47% vs mês anterior',
                    up: true,
                    pathD: 'M 0 102 C 40 84, 78 112, 114 98 C 142 86, 140 20, 172 20 C 202 20, 210 98, 248 105 C 278 110, 298 92, 320 82',
                    peakRatio: 0.50
                },
                'Tempo todo': {
                    value: 'R$ 314.200',
                    comparison: 'Resultado líquido acumulado',
                    up: true,
                    pathD: 'M 0 104 C 44 86, 80 112, 118 98 C 148 86, 146 24, 178 24 C 208 24, 214 96, 252 104 C 280 110, 300 92, 320 82',
                    peakRatio: 0.52
                }
            },
            getCustomRangeData: (start, end) => {
                const { total, days } = sumDailyAcrossRange(start, end, d => 1420 + dateSeed(d, 4) * 21);
                const s = dateSeed(end, 4);
                const curve = dateCurves[(s + days) % dateCurves.length];
                return {
                    value: `R$ ${total.toLocaleString('pt-BR')}`,
                    comparison: buildRangeSummary(start, end),
                    up: s % 5 !== 0 || days > 1,
                    ...curve
                };
            }
        }
    ];

    const revenueBars = [
        { label: '1 Ago', value: 3800, formatted: 'R$ 3.800' },
        { label: '2 Ago', value: 5400, formatted: 'R$ 5.400' },
        { label: '3 Ago', value: 14867, formatted: 'R$ 14.867' },
        { label: '4 Ago', value: 9200, formatted: 'R$ 9.200' },
        { label: '5 Ago', value: 11400, formatted: 'R$ 11.400' },
        { label: '6 Ago', value: 13600, formatted: 'R$ 13.600' },
        { label: '7 Ago', value: 10800, formatted: 'R$ 10.800' },
        { label: '8 Ago', value: 8900, formatted: 'R$ 8.900' },
    ];

    const categorySegments = [
        { label: 'Automação Instagram DM', value: 520, color: '#60a5fa' },
        { label: 'Funis de Conversão', value: 340, color: '#38bdf8' },
        { label: 'Mentoria & Info', value: 210, color: '#818cf8' },
        { label: 'Checkout Direto', value: 170, color: '#34d399' },
    ];

    const mockCustomers = [
        { id: 1, name: 'Sophia Reynolds', email: 'sophia@example.com', initials: 'SR', segment: 'VIP DIAMOND', orders: 18, spent: 'R$ 4.280', loyalty: '98%', status: 'Ativo' },
        { id: 2, name: 'Liam Chen', email: 'liam.chen@gmail.com', initials: 'LC', segment: 'LOYAL', orders: 9, spent: 'R$ 1.860', loyalty: '84%', status: 'Ativo' },
        { id: 3, name: 'Emma Watson', email: 'emma.w@outlook.com', initials: 'EW', segment: 'LEAD QUALIFICADO', orders: 3, spent: 'R$ 740', loyalty: '62%', status: 'Pendente' },
    ];

    const filteredCustomers = mockCustomers.filter(c => {
        if (customerFilter === 'Todos') return true;
        if (customerFilter === 'VIP') return c.segment.includes('VIP');
        if (customerFilter === 'Leads') return c.segment.includes('LEAD');
        if (customerFilter === 'Ativos') return c.status === 'Ativo';
        return true;
    });

    const textColor = '#ffffff';
    const subColor = 'rgba(226, 232, 240, 0.56)';
    const ordersCount = automations.length > 0 ? automations.length * 14 : 98;

    return (
        <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            style={{
                maxWidth: '1360px',
                margin: '0 auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '22px',
                fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
            }}
        >
            {/* ── GREETING HEADER ── */}
            <motion.div variants={itemVariants} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h1
                        style={{
                            display: 'inline-block',
                            fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
                            fontSize: 'clamp(1.8rem, 2.5vw, 2.25rem)',
                            fontWeight: 500,
                            margin: 0,
                            letterSpacing: '-0.03em',
                            lineHeight: 1.15,
                            background: 'linear-gradient(90deg, #2563eb 0%, #4b7cf8 28%, #8eaefe 62%, #d5e2ff 86%, #ffffff 100%)',
                            WebkitBackgroundClip: 'text',
                            backgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            color: 'transparent'
                        }}
                    >
                        Olá, {userName}!
                    </h1>
                    <p
                        style={{
                            fontFamily: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
                            color: 'rgba(226, 232, 240, 0.72)',
                            fontSize: '0.88rem',
                            fontWeight: 400,
                            letterSpacing: '-0.01em',
                            margin: '6px 0 0'
                        }}
                    >
                        Acompanhe em tempo real o desempenho da sua operação na Bexly.
                    </p>
                </div>

                {account && (
                    <div className="apple-glass-pill" style={{ padding: '6px 14px', gap: '8px' }}>
                        <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }} />
                        <Instagram size={13} style={{ color: '#c084fc' }} />
                        <span style={{ fontSize: '0.8rem', color: textColor }}>@{account.username} conectado</span>
                    </div>
                )}
            </motion.div>

            {/* ── TOP LUMINOUS DATA CARDS (Exact Video + Grid Style) ── */}
            <motion.div
                variants={itemVariants}
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(265px, 1fr))',
                    gap: '18px'
                }}
            >
                {luminousCards.map((card, i) => (
                    <LuminousMetricCard key={card.id} spec={card} cardIndex={i} />
                ))}
            </motion.div>

            {/* ── MIDDLE ROW: BAR CHART + OVERVIEW PANELS ── */}
            <motion.div variants={itemVariants} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px' }}>
                {/* Left: Revenue Bar Chart */}
                <div className="bexly-luminous-panel" style={{ padding: '24px' }}>
                    <div style={{ position: 'relative', zIndex: 2 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                            <div>
                                <h2 style={{ fontSize: '1.05rem', fontWeight: 700, color: textColor, margin: 0 }}>
                                    Receita
                                </h2>
                                <p style={{ fontSize: '0.76rem', color: subColor, margin: '2px 0 0' }}>
                                    Este mês vs anterior
                                </p>
                            </div>
                            <div
                                style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '50%',
                                    background: 'rgba(147, 197, 253, 0.12)',
                                    border: '1px solid rgba(147, 197, 253, 0.2)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'rgba(226, 232, 240, 0.8)'
                                }}
                            >
                                <ArrowUpRight size={14} />
                            </div>
                        </div>

                        <VisionVerticalBars
                            data={revenueBars}
                            selectedIdx={selectedBarIdx}
                            onSelect={setSelectedBarIdx}
                        />
                    </div>
                </div>

                {/* Right: Quick Stats & Sales by Category Donut */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                        <div className="bexly-luminous-panel" style={{ padding: '18px' }}>
                            <div style={{ position: 'relative', zIndex: 2 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <CheckCircle2 size={16} style={{ color: '#93c5fd' }} />
                                    <ArrowUpRight size={13} style={{ color: subColor }} />
                                </div>
                                <p style={{ fontSize: '1.4rem', fontWeight: 700, color: textColor, margin: '10px 0 2px' }}>{ordersCount} pedidos</p>
                                <p style={{ fontSize: '0.68rem', color: subColor, margin: 0 }}>12 aguardando confirmação</p>
                            </div>
                        </div>
                        <div className="bexly-luminous-panel" style={{ padding: '18px' }}>
                            <div style={{ position: 'relative', zIndex: 2 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <Users size={16} style={{ color: '#93c5fd' }} />
                                    <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: 'rgba(147, 197, 253, 0.18)', border: '1px solid rgba(147, 197, 253, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                        <ArrowUpRight size={13} color="#ffffff" />
                                    </div>
                                </div>
                                <p style={{ fontSize: '1.4rem', fontWeight: 700, color: textColor, margin: '10px 0 2px' }}>17 clientes</p>
                                <p style={{ fontSize: '0.68rem', color: subColor, margin: 0 }}>17 aguardando resposta</p>
                            </div>
                        </div>
                    </div>

                    <div className="bexly-luminous-panel" style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div style={{ position: 'relative', zIndex: 2 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                <h3 style={{ fontSize: '0.9rem', fontWeight: 700, color: textColor, margin: 0 }}>Vendas por Categoria</h3>
                                <span style={{ fontSize: '0.7rem', color: subColor }}>Este mês</span>
                            </div>
                            <VisionDonutChart segments={categorySegments} totalLabel="1.240" />
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* ── BOTTOM ROW: CUSTOMER INTELLIGENCE TABLE ── */}
            <motion.div variants={itemVariants} className="bexly-luminous-panel" style={{ padding: '24px' }}>
                <div style={{ position: 'relative', zIndex: 2 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: textColor, margin: 0 }}>
                                Inteligência de Clientes
                            </h3>
                            <p style={{ fontSize: '0.76rem', color: subColor, margin: '2px 0 0' }}>
                                Valor vitalício da audiência, métricas de retenção e acompanhamento VIP
                            </p>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {(['Todos', 'VIP', 'Leads', 'Ativos'] as const).map(tab => {
                                const isCurrent = customerFilter === tab;
                                return (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setCustomerFilter(tab)}
                                        style={{
                                            padding: '6px 14px',
                                            borderRadius: '9999px',
                                            fontSize: '0.74rem',
                                            fontWeight: isCurrent ? 600 : 400,
                                            backgroundColor: isCurrent ? 'rgba(255, 255, 255, 0.14)' : 'transparent',
                                            color: isCurrent ? '#ffffff' : 'rgba(226, 232, 240, 0.65)',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        {tab}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
                            <thead>
                                <tr style={{ borderBottom: '1px solid rgba(147, 197, 253, 0.12)', color: subColor }}>
                                    <th style={{ padding: '10px 14px', fontWeight: 500 }}>Cliente</th>
                                    <th style={{ padding: '10px 14px', fontWeight: 500 }}>Segmento</th>
                                    <th style={{ padding: '10px 14px', fontWeight: 500 }}>Pedidos / DMs</th>
                                    <th style={{ padding: '10px 14px', fontWeight: 500 }}>Valor Total</th>
                                    <th style={{ padding: '10px 14px', fontWeight: 500 }}>Fidelidade</th>
                                    <th style={{ padding: '10px 14px', fontWeight: 500, textAlign: 'right' }}>Ação</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCustomers.map((c, i) => (
                                    <tr
                                        key={c.id}
                                        style={{
                                            borderBottom: i < filteredCustomers.length - 1 ? '1px solid rgba(147, 197, 253, 0.08)' : 'none',
                                            transition: 'background 0.2s ease'
                                        }}
                                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(96, 165, 250, 0.06)'}
                                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                    >
                                        <td style={{ padding: '14px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <div style={{
                                                    width: '32px',
                                                    height: '32px',
                                                    borderRadius: '50%',
                                                    background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
                                                    border: '1px solid rgba(191, 219, 254, 0.35)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '0.74rem',
                                                    fontWeight: 700,
                                                    color: '#ffffff'
                                                }}>
                                                    {c.initials}
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 600, color: textColor }}>{c.name}</div>
                                                    <div style={{ fontSize: '0.7rem', color: subColor }}>{c.email}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ padding: '14px' }}>
                                            <span style={{
                                                padding: '3px 9px',
                                                borderRadius: '9999px',
                                                fontSize: '0.66rem',
                                                fontWeight: 700,
                                                letterSpacing: '0.04em',
                                                background: 'rgba(96, 165, 250, 0.14)',
                                                color: '#93c5fd',
                                                border: '1px solid rgba(96, 165, 250, 0.3)'
                                            }}>
                                                {c.segment}
                                            </span>
                                        </td>
                                        <td style={{ padding: '14px', color: textColor }}>
                                            {c.orders} pedidos
                                        </td>
                                        <td style={{ padding: '14px', fontWeight: 600, color: textColor }}>
                                            {c.spent}
                                        </td>
                                        <td style={{ padding: '14px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <div style={{ flex: 1, maxWidth: '80px', height: '4px', background: 'rgba(147,197,253,0.14)', borderRadius: '9999px', overflow: 'hidden' }}>
                                                    <div style={{ width: c.loyalty, height: '100%', background: 'linear-gradient(90deg, #3b82f6, #4ade80)', borderRadius: '9999px' }} />
                                                </div>
                                                <span style={{ fontSize: '0.72rem', color: '#4ade80', fontWeight: 600 }}>{c.loyalty}</span>
                                            </div>
                                        </td>
                                        <td style={{ padding: '14px', textAlign: 'right' }}>
                                            <button
                                                type="button"
                                                className="apple-glass-button"
                                                style={{ padding: '5px 12px', fontSize: '0.72rem', gap: '5px' }}
                                            >
                                                <Send size={11} />
                                                <span>Mensagem VIP</span>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </motion.div>
        </motion.div>
    );
};

export default Dashboard;
