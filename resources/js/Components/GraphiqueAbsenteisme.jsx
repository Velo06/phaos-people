import React, { useMemo, useState } from 'react';

export default function GraphiqueAbsenteisme({
    serie = [],
    moisActif = '',
    onSelectMois,
}) {
    const [hoverIndex, setHoverIndex] = useState(null);

    const width = 820;
    const height = 270;
    const padLeft = 44;
    const padRight = 52;
    const padTop = 20;
    const padBottom = 56;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const { maxJours, maxTaux, points } = useMemo(() => {
        const valsJours = serie.map((d) => Number(d.jours_absence || 0));
        const valsTaux = serie.map((d) => Number(d.taux || 0));

        const maxJ = Math.max(12, Math.ceil(Math.max(...valsJours, 0) / 2) * 2);
        const rawMaxT = Math.max(...valsTaux, 0);
        const maxT = Math.max(1.2, Math.ceil(rawMaxT * 5) / 5);

        const n = Math.max(serie.length, 1);
        const stepX = plotW / n;
        const barW = Math.min(40, Math.max(14, stepX * 0.52));

        const pts = serie.map((d, idx) => {
            const cx = padLeft + idx * stepX + stepX / 2;
            const jVal = Number(d.jours_absence || 0);
            const tVal = Number(d.taux || 0);

            const barH = (jVal / maxJ) * plotH;
            const barY = padTop + plotH - barH;
            const lineY = padTop + plotH - (tVal / maxT) * plotH;

            return {
                ...d,
                idx,
                cx,
                barX: cx - barW / 2,
                barY,
                barH,
                barW,
                lineY,
                tVal,
                jVal,
            };
        });

        return { maxJours: maxJ, maxTaux: maxT, points: pts };
    }, [serie, plotW, plotH]);

    const linePath = useMemo(() => {
        if (points.length === 0) return '';
        return points
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.lineY.toFixed(1)}`)
            .join(' ');
    }, [points]);

    const ticksY = [0, 0.25, 0.5, 0.75, 1];
    const activePoint = hoverIndex !== null ? points[hoverIndex] : null;

    return (
        <div className="phaos-card rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                    <h2 className="text-base font-bold text-slate-900">
                        Absentéisme et taux estimé (12 mois)
                    </h2>
                    <p className="text-xs text-slate-500">
                        Jours d’absence cumulés (barres) et taux estimé sur les jours ouvrables (courbe). Cliquez sur un mois pour filtrer.
                    </p>
                </div>

                {activePoint && (
                    <div className="text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1 rounded-lg">
                        <span className="text-phaos-navy font-bold">{activePoint.label}</span>
                        {' • '}
                        <span className="text-amber-700">{activePoint.jVal} j</span>
                        {' • '}
                        <span className="text-rose-700">{activePoint.tVal} %</span>
                    </div>
                )}
            </div>

            <div className="w-full overflow-x-auto">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    className="w-full min-w-[640px] h-auto select-none"
                    role="img"
                    aria-label="Graphique d'évolution de l'absentéisme"
                >
                    {/* Grilles horizontales & axes gauche/droite */}
                    {ticksY.map((ratio, i) => {
                        const y = padTop + plotH - ratio * plotH;
                        const leftVal = Math.round(maxJours * ratio);
                        const rightVal = (maxTaux * ratio).toFixed(1).replace('.', ',');

                        return (
                            <g key={i}>
                                <line
                                    x1={padLeft}
                                    y1={y}
                                    x2={width - padRight}
                                    y2={y}
                                    stroke="#e2e8f0"
                                    strokeWidth="1"
                                />
                                <text
                                    x={padLeft - 8}
                                    y={y + 4}
                                    textAnchor="end"
                                    className="fill-slate-500 text-[10px]"
                                >
                                    {leftVal}
                                </text>
                                <text
                                    x={width - padRight + 8}
                                    y={y + 4}
                                    textAnchor="start"
                                    className="fill-slate-500 text-[10px]"
                                >
                                    {rightVal} %
                                </text>
                            </g>
                        );
                    })}

                    {/* Barres (jours d'absence) */}
                    {points.map((p) => {
                        const estSelectionne = p.mois === moisActif;
                        return (
                            <g
                                key={p.mois}
                                className="cursor-pointer"
                                onMouseEnter={() => setHoverIndex(p.idx)}
                                onMouseLeave={() => setHoverIndex(null)}
                                onClick={() => onSelectMois && onSelectMois(p.mois)}
                            >
                                <rect
                                    x={p.barX}
                                    y={p.barY}
                                    width={p.barW}
                                    height={Math.max(p.barH, 0)}
                                    rx={2}
                                    fill={estSelectionne ? '#b45309' : '#d97706'}
                                    fillOpacity={estSelectionne ? 1 : 0.85}
                                />
                                <text
                                    x={p.cx}
                                    y={padTop + plotH + 14}
                                    textAnchor="end"
                                    transform={`rotate(-28 ${p.cx} ${padTop + plotH + 14})`}
                                    className={`text-[10px] ${
                                        estSelectionne
                                            ? 'fill-phaos-navy font-bold'
                                            : 'fill-slate-500'
                                    }`}
                                >
                                    {p.label}
                                </text>
                            </g>
                        );
                    })}

                    {/* Courbe (taux estimé) */}
                    {linePath && (
                        <path
                            d={linePath}
                            fill="none"
                            stroke="#b91c1c"
                            strokeWidth="2.2"
                        />
                    )}

                    {/* Points */}
                    {points.map((p) => (
                        <circle
                            key={`pt-${p.mois}`}
                            cx={p.cx}
                            cy={p.lineY}
                            r={hoverIndex === p.idx ? 4.5 : 3}
                            fill="#b91c1c"
                            className="pointer-events-none"
                        />
                    ))}
                </svg>
            </div>

            {/* Légende centrée */}
            <div className="flex flex-wrap items-center justify-center gap-6 pt-1 text-xs font-medium text-slate-700">
                <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-[#d97706] inline-block" />
                    Jours d’absence
                </span>
                <span className="inline-flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-[#b91c1c] inline-block" />
                    Taux estimé (%)
                </span>
            </div>
        </div>
    );
}
