import { useState } from 'react';
import { Play } from 'lucide-react';
import { TPS } from '../data/catalog';
import { TpItem } from '../types/wan';

interface TopologyMapProps {
  onSelectTp: (tpId: string) => void;
  onLaunchTp: (tp: TpItem) => void;
}

const POSITIONS: Record<string, [number, number]> = {
  'tp1-mpls-p1': [110, 92],
  'tp1-mpls-p2': [262, 62],
  'tp2-vpn-mpls': [414, 104],
  'lab-bgp': [588, 70],
  redistribution: [640, 214],
  'tp3-dhcp-nat': [560, 352],
  'tp5-vpn-ipsec': [380, 262],
  'tp5bis-gre-ipsec': [196, 246],
  'tp6-frame-relay': [100, 368],
  'tp6bis-frame-relay-avance': [300, 376],
};

const LINKS: [string, string][] = [
  ['tp1-mpls-p1', 'tp1-mpls-p2'],
  ['tp1-mpls-p2', 'tp2-vpn-mpls'],
  ['tp2-vpn-mpls', 'lab-bgp'],
  ['lab-bgp', 'redistribution'],
  ['redistribution', 'tp3-dhcp-nat'],
  ['tp2-vpn-mpls', 'tp5-vpn-ipsec'],
  ['tp5-vpn-ipsec', 'tp5bis-gre-ipsec'],
  ['tp5bis-gre-ipsec', 'tp1-mpls-p1'],
  ['tp5bis-gre-ipsec', 'tp6-frame-relay'],
  ['tp6-frame-relay', 'tp6bis-frame-relay-avance'],
  ['tp6bis-frame-relay-avance', 'tp3-dhcp-nat'],
  ['tp5-vpn-ipsec', 'redistribution'],
  ['tp6bis-frame-relay-avance', 'tp5-vpn-ipsec'],
];

function buildSerialZigzagPath(x1: number, y1: number, x2: number, y2: number): {
  d: string;
  dot1: [number, number];
  dot2: [number, number];
} {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;

  const pts: [number, number][] = [
    [x1, y1],
    [mx - ux * 14, my - uy * 14],
    [mx + nx * 11 - ux * 2, my + ny * 11 - uy * 2],
    [mx - nx * 11 + ux * 2, my - ny * 11 + uy * 2],
    [mx + ux * 14, my + uy * 14],
    [x2, y2],
  ];

  const d = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' L');
  return {
    d,
    dot1: [x1 + ux * 30, y1 + uy * 30],
    dot2: [x2 - ux * 30, y2 - uy * 30],
  };
}

export function TopologyMap({ onSelectTp, onLaunchTp }: TopologyMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const byId = Object.fromEntries(TPS.map((t) => [t.id, t]));
  const hoveredTp = hoveredId ? byId[hoveredId] : null;

  return (
    <div
      id="topologie"
      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-[#121824]"
    >
      <div className="relative overflow-hidden rounded-xl border border-slate-100 bg-slate-50 dark:border-slate-800/80 dark:bg-[#0B0F17]">
        <svg
          viewBox="0 0 720 440"
          role="img"
          aria-label="Carte des TP sous forme de topologie réseau : chaque routeur ouvre un TP"
          className="block h-auto w-full select-none"
        >
          <defs>
            <pattern id="wan-dots" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle
                cx="2"
                cy="2"
                r="0.9"
                className="fill-slate-300/70 dark:fill-slate-700/60"
              />
            </pattern>
          </defs>
          <rect width="720" height="440" fill="url(#wan-dots)" />

          {/* Nuage Frame Relay */}
          <rect
            x="30"
            y="316"
            width="352"
            height="116"
            rx="10"
            className="fill-amber-50/90 stroke-amber-400/75 dark:fill-amber-950/20 dark:stroke-amber-500/35"
            strokeWidth="1.2"
          />
          <text
            x="44"
            y="336"
            className="fill-amber-800 dark:fill-amber-300 text-[11.5px] font-semibold"
          >
            Nuage Frame Relay
          </text>

          {/* Serial WAN Links */}
          <g>
            {LINKS.map(([a, b], i) => {
              const [x1, y1] = POSITIONS[a];
              const [x2, y2] = POSITIONS[b];
              const { d, dot1, dot2 } = buildSerialZigzagPath(x1, y1, x2, y2);
              const isRelated = hoveredId === a || hoveredId === b;
              const linkId = `wan-lk-${i}`;
              return (
                <g key={linkId}>
                  <path
                    id={linkId}
                    d={d}
                    pathLength={1}
                    style={{ animationDelay: `${0.12 + i * 0.08}s` }}
                    className={`topo-link-draw fill-none stroke-[2.5] transition-opacity duration-150 ${
                      isRelated
                        ? 'stroke-blue-600 dark:stroke-blue-400 opacity-100'
                        : hoveredId
                          ? 'stroke-rose-500/30 dark:stroke-rose-400/25'
                          : 'stroke-rose-600/80 dark:stroke-rose-500/75'
                    }`}
                    strokeLinejoin="round"
                  />
                  {[dot1, dot2].map(([cx, cy], di) => (
                    <circle
                      key={di}
                      cx={cx}
                      cy={cy}
                      r={3.5}
                      style={{ animationDelay: `${1.15 + i * 0.05}s` }}
                      className="topo-pop fill-emerald-500 dark:fill-emerald-400"
                    />
                  ))}
                  {[0, 1].map((k) => (
                    <circle
                      key={k}
                      r={3}
                      cx={-20}
                      cy={-20}
                      className="fill-slate-800 dark:fill-blue-300"
                    >
                      <animateMotion
                        dur={`${3.4 + (i % 4) * 0.7}s`}
                        repeatCount="indefinite"
                        begin={`${1.8 + i * 0.35 + k * 1.9}s`}
                        keyPoints={k ? '1;0' : '0;1'}
                        keyTimes="0;1"
                        calcMode="linear"
                      >
                        <mpath href={`#${linkId}`} />
                      </animateMotion>
                    </circle>
                  ))}
                </g>
              );
            })}
          </g>

          {/* Cisco Router Nodes */}
          <g>
            {Object.entries(POSITIONS).map(([id, [x, y]], i) => {
              const tp = byId[id];
              const [n1, n2] = tp.num.split(' · ');
              const nodeTitle = n1 + (n2 ? ' ' + n2.replace(/partie\s+/i, 'P') : '');
              const isHovered = hoveredId === id;
              return (
                <g
                  key={id}
                  transform={`translate(${x},${y})`}
                  style={{ animationDelay: `${0.4 + i * 0.07}s` }}
                  className="topo-pop cursor-pointer outline-none"
                  role="button"
                  tabIndex={0}
                  aria-label={`${tp.num} : ${tp.title}`}
                  onMouseEnter={() => setHoveredId(id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => onSelectTp(id)}
                  onDoubleClick={() => onLaunchTp(tp)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTp(id);
                    }
                  }}
                >
                  {isHovered && (
                    <ellipse
                      cx={0}
                      cy={0}
                      rx={30}
                      ry={17}
                      className="fill-blue-500/15 stroke-blue-500/60 dark:fill-blue-400/15 dark:stroke-blue-400/60"
                      strokeWidth="1.5"
                    />
                  )}
                  <g
                    className={`transition-transform duration-200 ${
                      isHovered ? 'scale-110' : 'scale-100'
                    }`}
                  >
                    <ellipse cx={0} cy={5} rx={24} ry={9.5} className="fill-blue-950 dark:fill-slate-900" />
                    <rect x={-24} y={-5} width={48} height={10} className="fill-blue-700 dark:fill-blue-700" />
                    <ellipse cx={0} cy={-5} rx={24} ry={9.5} className="fill-blue-500 dark:fill-blue-500" />
                    <path
                      d="M-13,-5 H13 M-13,-5 l4,-2.5 M-13,-5 l4,2.5 M13,-5 l-4,-2.5 M13,-5 l-4,2.5 M0,-11 V1 M0,-11 l-2.5,3 M0,-11 l2.5,3 M0,1 l-2.5,-3 M0,1 l2.5,-3"
                      stroke="#ffffff"
                      strokeWidth={1.6}
                      fill="none"
                      strokeLinecap="round"
                    />
                  </g>

                  <text
                    x={0}
                    y={30}
                    textAnchor="middle"
                    className="fill-slate-900 dark:fill-slate-100 text-[12px] font-semibold stroke-white dark:stroke-[#0B0F17] stroke-[4px]"
                    style={{ paintOrder: 'stroke', strokeLinejoin: 'round' }}
                  >
                    {nodeTitle}
                  </text>
                  <text
                    x={0}
                    y={44}
                    textAnchor="middle"
                    className="hidden sm:block fill-slate-500 dark:fill-slate-400 text-[10.5px] font-normal stroke-white dark:stroke-[#0B0F17] stroke-[4px]"
                    style={{ paintOrder: 'stroke', strokeLinejoin: 'round' }}
                  >
                    {tp.shortLabel}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600 dark:text-slate-400">
        <span className="truncate font-medium">
          {hoveredTp
            ? `${hoveredTp.num} · ${hoveredTp.title} (${hoveredTp.slides} diapositives)`
            : 'Chaque routeur est un TP : cliquez pour situer, double-cliquez pour lancer.'}
        </span>
        {hoveredTp ? (
          <button
            type="button"
            onClick={() => onLaunchTp(hoveredTp)}
            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline cursor-pointer dark:text-blue-400"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>Lancer</span>
          </button>
        ) : (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            Liaisons série WAN · Ports actifs
          </span>
        )}
      </div>
    </div>
  );
}
