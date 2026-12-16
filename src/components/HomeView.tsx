import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Images,
  Play,
  Search,
  Terminal,
  Upload,
} from 'lucide-react';
import { GROUPS, TOTALS, TPS } from '../data/catalog';
import { downloadAsset } from '../lib/download';
import { GroupId, TpItem, TpProgress, UserCapture } from '../types/wan';
import { TopologyMap } from './TopologyMap';

interface HomeViewProps {
  progress: Record<string, TpProgress>;
  userCaptures: UserCapture[];
  onLaunchTp: (tp: TpItem, startSlide?: number) => void;
  onOpenPdf: (tp: TpItem) => void;
  onOpenCaptures: (tpId?: string) => void;
}

type FilterMode = 'all' | GroupId | 'wireshark' | 'real';

export function HomeView({
  progress,
  userCaptures,
  onLaunchTp,
  onOpenPdf,
  onOpenCaptures,
}: HomeViewProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const capturesByTp = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of userCaptures) {
      map[c.tpId] = (map[c.tpId] || 0) + 1;
    }
    return map;
  }, [userCaptures]);

  const filteredTps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TPS.filter((t) => {
      if (filter === 'wireshark' && t.wireshark === 0) return false;
      if (filter === 'real' && !t.real) return false;
      if (
        filter !== 'all' &&
        filter !== 'wireshark' &&
        filter !== 'real' &&
        t.group !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.num.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        t.tool.toLowerCase().includes(q) ||
        t.cmds.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [filter, query]);

  const handleSelectTpFromTopo = (tpId: string) => {
    setFilter('all');
    setQuery('');
    setHighlightedId(tpId);
    requestAnimationFrame(() => {
      const el = document.getElementById(tpId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    setTimeout(() => {
      setHighlightedId((cur) => (cur === tpId ? null : cur));
    }, 2000);
  };

  const handleCopyCmd = (cmd: string) => {
    navigator.clipboard?.writeText(cmd).catch(() => {});
    setCopiedCmd(cmd);
    setTimeout(() => {
      setCopiedCmd((cur) => (cur === cmd ? null : cur));
    }, 1400);
  };

  const completedCount = Object.keys(progress).length;

  return (
    <main className="mx-auto max-w-[1240px] px-6">
      {/* Hero Split */}
      <section className="grid grid-cols-1 items-center gap-10 py-10 lg:grid-cols-12 lg:gap-12 lg:py-14">
        <div className="lg:col-span-5">
          <p className="mb-3 text-sm font-semibold text-blue-600 dark:text-blue-400">
            RSI3, ISET Nabeul · Aymen Sandi, RSI32, 2026–2027
          </p>
          <h1
            className="font-display text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[3.2rem] lg:leading-[1.03]"
            style={{ textWrap: 'balance' }}
          >
            Les TP WAN, à rejouer commande par commande
          </h1>
          <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Dix travaux pratiques, du backbone MPLS au Frame Relay. Tapez les commandes IOS dans la console, analysez les trames dans Wireshark et consultez chaque compte rendu complet.
          </p>

          <p className="mt-5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
            {TOTALS.tps} TP · {TOTALS.slides} diapositives · {TOTALS.commands} commandes ·{' '}
            {TOTALS.wireshark} actions Wireshark
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#tps"
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Explorer les TP</span>
            </a>
            <button
              type="button"
              onClick={() => onOpenCaptures()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700/80 dark:bg-[#121824] dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Images className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Captures &amp; dépôts ({userCaptures.length})</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          <TopologyMap onSelectTp={handleSelectTpFromTopo} onLaunchTp={(tp) => onLaunchTp(tp)} />
        </div>
      </section>

      {/* Summary Metrics Strip */}
      <section
        aria-label="Vue d'ensemble du programme"
        className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 dark:border-slate-800 dark:bg-[#121824] sm:grid-cols-4"
      >
        <div>
          <div className="font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {TOTALS.tps}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Travaux pratiques complets</div>
        </div>
        <div>
          <div className="font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {TOTALS.commands}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Commandes Cisco IOS</div>
        </div>
        <div>
          <div className="font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {TOTALS.wireshark}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Actions Wireshark</div>
        </div>
        <div>
          <div className="font-display text-2xl font-extrabold tabular-nums text-blue-600 dark:text-blue-400">
            {completedCount} / {TOTALS.tps}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">TP terminés ici</div>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <section id="tps" className="pt-12 pb-2">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div
            role="tablist"
            aria-label="Filtrer les travaux pratiques"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/75 p-1 dark:bg-[#121824]"
          >
            {[
              { id: 'all', label: 'Tous' },
              ...GROUPS.map((g) => ({ id: g.id, label: g.name })),
              { id: 'wireshark', label: 'Avec Wireshark' },
            ].map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id as FilterMode)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un TP, protocole, commande…"
              aria-label="Rechercher un TP ou une commande"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-[#121824] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500"
            />
          </div>
        </div>
      </section>

      {/* Groups & 2-Column TP Card Grid */}
      <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
        {GROUPS.map((group, groupIdx) => {
          const groupTps = filteredTps.filter((t) => t.group === group.id);
          if (groupTps.length === 0) return null;

          return (
            <section key={group.id} className="py-10">
              <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    0{groupIdx + 1}. {group.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{group.desc}</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {groupTps.length} module{groupTps.length > 1 ? 's' : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {groupTps.map((tp) => {
                  const prog = progress[tp.id];
                  const customCount = capturesByTp[tp.id] || 0;
                  const isHighlighted = highlightedId === tp.id;

                  return (
                    <article
                      key={tp.id}
                      id={tp.id}
                      className={`flex flex-col rounded-2xl border p-6 transition-colors ${
                        isHighlighted
                          ? 'border-amber-400 bg-amber-50/70 dark:border-amber-500/70 dark:bg-amber-950/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#121824] dark:hover:border-slate-700'
                      }`}
                    >
                      {/* Top Metadata Row (Unboxed) */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-extrabold tracking-tight text-blue-600 dark:text-blue-400">
                          {tp.num}
                        </span>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{tp.tool}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              tp.real
                                ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-600 dark:text-slate-300'
                            }
                          >
                            {tp.real ? 'Captures réelles GNS3' : 'Écrans reconstitués'}
                          </span>
                        </div>
                      </div>

                      {/* Title & Description */}
                      <h3 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-white">
                        {tp.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {tp.desc}
                      </p>

                      {/* Sample CLI Commands */}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {tp.cmds.map((cmd) => {
                          const isCopied = copiedCmd === cmd;
                          return (
                            <button
                              key={cmd}
                              type="button"
                              onClick={() => handleCopyCmd(cmd)}
                              title="Copier la commande"
                              className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-800/80 bg-[#0B0F17] px-2.5 py-1.5 font-mono text-[11.5px] text-emerald-300 transition-colors hover:border-blue-500/60 cursor-pointer dark:border-slate-700/80 dark:bg-[#070A10]"
                            >
                              <Terminal className="h-3 w-3 shrink-0 text-slate-400" />
                              <span className="truncate">{cmd}</span>
                              {isCopied ? (
                                <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3 shrink-0 text-slate-500" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Facts + Score */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>{tp.slides} diapositives</span>
                          <span aria-hidden="true">·</span>
                          <span>{tp.commands} commandes</span>
                          {tp.wireshark > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{tp.wireshark} Wireshark</span>
                            </>
                          )}
                          {customCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-blue-600 dark:text-blue-400">
                                +{customCount} capture{customCount > 1 ? 's' : ''}
                              </span>
                            </>
                          )}
                        </div>

                        {prog && (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {prog.bestFirst}/{prog.totalCmd}
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Bottom Action Bar */}
                      <div className="mt-auto pt-5">
                        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => onLaunchTp(tp)}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Lancer la simulation</span>
                          </button>

                          <div className="inline-flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700/80 dark:bg-slate-800/70">
                            <button
                              type="button"
                              onClick={() => onOpenPdf(tp)}
                              title={`Ouvrir le compte rendu : ${tp.title}`}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>PDF</span>
                            </button>
                            <a
                              href={tp.cr}
                              download={tp.crFileName || true}
                              onClick={(e) => {
                                e.preventDefault();
                                downloadAsset(tp.cr, tp.crFileName);
                              }}
                              title={`Télécharger le PDF : ${tp.title}`}
                              aria-label={`Télécharger le PDF : ${tp.title}`}
                              className="inline-flex items-center justify-center border-l border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenCaptures(tp.id)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>Captures</span>
                          </button>

                          <a
                            href={tp.approj}
                            download
                            onClick={(e) => {
                              e.preventDefault();
                              downloadAsset(tp.approj);
                            }}
                            title="Télécharger le projet ActivePresenter (.approj)"
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>.approj</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}

        {filteredTps.length === 0 && (
          <div className="py-16 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Aucun TP ne correspond à votre recherche « {query} ».
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
              className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </div>

      {/* Mode d'emploi */}
      <section
        id="mode-emploi"
        className="grid grid-cols-1 gap-8 border-t border-slate-200/80 py-12 dark:border-slate-800/80 lg:grid-cols-12 lg:gap-12"
      >
        <div className="lg:col-span-4">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Utiliser une simulation
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Rejouez chaque manipulation pas à pas, ou déposez vos propres captures GNS3 et Wireshark dans la galerie dédiée.
          </p>
        </div>

        <div className="lg:col-span-8">
          <ol className="grid gap-4 sm:grid-cols-2">
            {[
              {
                n: '01',
                title: 'Lancer la simulation',
                body: "Ouvrez un TP avec Lancer la simulation. Le sous-titre en haut de l'écran explique chaque étape.",
              },
              {
                n: '02',
                title: 'Taper les commandes IOS',
                body: 'Quand le cadre vert apparaît sur l’invite, tapez la commande IOS demandée puis Entrée. Les abréviations courantes sont acceptées (conf t, sh ip route…).',
              },
              {
                n: '03',
                title: 'Analyser dans Wireshark',
                body: 'Dans les écrans Wireshark, tapez le filtre d’affichage demandé dans la barre verte, puis cliquez sur la trame ou l’en-tête entouré en jaune pour le déplier.',
              },
              {
                n: '04',
                title: 'Mode Démo & captures',
                body: 'Le mode Démo tape les commandes à votre place. À la fin, le score indique les actions réussies du premier coup. Vous pouvez aussi consulter ou ajouter vos captures à tout moment.',
              },
            ].map((step) => (
              <li
                key={step.n}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#121824]"
              >
                <div className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {step.n}. {step.title}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-[#121824] dark:text-slate-300">
            Le TP1 partie 1 utilise les captures réelles de la manipulation sous GNS3. Pour les autres TP, les écrans de console et de Wireshark sont reconstitués à partir des configurations des énoncés : ce sont des résultats attendus, signalés comme tels dans chaque simulation et chaque compte rendu. Les fichiers ActivePresenter (.approj) sont aussi disponibles pour être modifiés.
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/80 py-8 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <span>Aymen Sandi – Atelier Technologies WAN, RSI32, ISET Nabeul, année universitaire 2026–2027.</span>
          <span>10 simulations interactives · Comptes rendus PDF · Projets ActivePresenter</span>
        </div>
      </footer>
    </main>
  );
}
