import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Images,
  Lightbulb,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import { downloadAsset } from '../lib/download';
import { loadSimData } from '../lib/simLoader';
import { SimData, SlideResult, TpItem } from '../types/wan';

interface SimulationPlayerProps {
  tp: TpItem;
  initialSlide?: number;
  dark: boolean;
  onToggleTheme: () => void;
  onBack: () => void;
  onOpenPdf: (tp: TpItem) => void;
  onOpenCaptures: (tpId: string) => void;
  onComplete: (tpId: string, firstCount: number, totalCmd: number) => void;
}

function normalizeCmd(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function SimulationPlayer({
  tp,
  initialSlide = 0,
  dark,
  onToggleTheme,
  onBack,
  onOpenPdf,
  onOpenCaptures,
  onComplete,
}: SimulationPlayerProps) {
  const [simData, setSimData] = useState<SimData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [slideIndex, setSlideIndex] = useState(initialSlide);
  const [playing, setPlaying] = useState(true);
  const [demo, setDemo] = useState(false);
  const [hints, setHints] = useState(true);
  const [finished, setFinished] = useState(false);

  const [results, setResults] = useState<SlideResult[]>([]);
  const [tries, setTries] = useState<number[]>([]);

  const [cliValue, setCliValue] = useState('');
  const [cliStatus, setCliStatus] = useState<'idle' | 'ok' | 'bad'>('idle');
  const [hotDone, setHotDone] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [timerProgress, setTimerProgress] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const cliInputRef = useRef<HTMLInputElement>(null);
  const feedbackTimeoutRef = useRef<number | null>(null);

  // Load simulation data
  useEffect(() => {
    let cancelled = false;
    setSimData(null);
    setLoadError(null);
    setFinished(false);

    loadSimData(tp.id)
      .then((data) => {
        if (cancelled) return;
        setSimData(data);
        const safeStart = Math.max(0, Math.min(data.slides.length - 1, initialSlide));
        setSlideIndex(safeStart);
        setResults(data.slides.map(() => null));
        setTries(data.slides.map(() => 0));
        // Preload images
        data.images.forEach((src) => {
          const im = new Image();
          im.src = src;
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Erreur de chargement');
      });

    return () => {
      cancelled = true;
    };
  }, [tp.id, initialSlide]);

  const slides = simData?.slides ?? [];
  const currentSlide = slides[slideIndex];

  const chapters = useMemo(() => {
    const list: { step: string; at: number }[] = [];
    slides.forEach((sl, k) => {
      if (!list.length || list[list.length - 1].step !== sl.step) {
        list.push({ step: sl.step, at: k });
      }
    });
    return list;
  }, [slides]);

  const totalCmd = useMemo(() => slides.filter((s) => s.kind !== 'show').length, [slides]);
  const firstCount = useMemo(() => results.filter((r) => r === 'first').length, [results]);
  const doneCount = useMemo(() => results.filter((r) => r !== null).length, [results]);
  const skippedCount = useMemo(() => results.filter((r) => r === 'skipped').length, [results]);

  const showFeedbackMsg = useCallback((msg: string) => {
    setFeedback(msg);
    if (feedbackTimeoutRef.current) window.clearTimeout(feedbackTimeoutRef.current);
    feedbackTimeoutRef.current = window.setTimeout(() => {
      setFeedback(null);
    }, 2600);
  }, []);

  const goToSlide = useCallback(
    (idx: number) => {
      if (!slides.length) return;
      const clamped = Math.max(0, Math.min(slides.length - 1, idx));
      setSlideIndex(clamped);
      setFinished(false);
      setCliValue('');
      setCliStatus('idle');
      setHotDone(false);
      setFeedback(null);
      setTimerProgress(0);
    },
    [slides.length]
  );

  const finishSimulation = useCallback(
    (finalResults: SlideResult[]) => {
      setFinished(true);
      const first = finalResults.filter((r) => r === 'first').length;
      onComplete(tp.id, first, totalCmd);
    },
    [onComplete, totalCmd, tp.id]
  );

  const nextSlide = useCallback(() => {
    if (!slides.length) return;
    if (slideIndex >= slides.length - 1) {
      finishSimulation(results);
      return;
    }
    if (currentSlide && currentSlide.kind !== 'show' && !results[slideIndex]) {
      setResults((prev) => {
        const copy = [...prev];
        copy[slideIndex] = 'skipped';
        return copy;
      });
    }
    goToSlide(slideIndex + 1);
  }, [currentSlide, finishSimulation, goToSlide, results, slideIndex, slides.length]);

  const prevSlide = useCallback(() => {
    goToSlide(slideIndex - 1);
  }, [goToSlide, slideIndex]);

  // Reset per-slide transient state when slideIndex changes
  useEffect(() => {
    setCliValue('');
    setCliStatus('idle');
    setHotDone(false);
    setFeedback(null);
    setTimerProgress(0);

    if (currentSlide?.kind === 'type' && !demo) {
      const id = window.setTimeout(() => {
        cliInputRef.current?.focus({ preventScroll: true });
      }, 40);
      return () => window.clearTimeout(id);
    }
  }, [slideIndex, currentSlide?.kind, demo]);

  // Auto-advance timer for "show" slides
  useEffect(() => {
    if (!currentSlide || finished || currentSlide.kind !== 'show' || !playing) {
      setTimerProgress(0);
      return;
    }

    const duration = Math.max(4500, currentSlide.dur || 6000) * (demo ? 0.75 : 1);
    const start = performance.now();
    let rafId = 0;

    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / duration);
      setTimerProgress(p);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const timeoutId = window.setTimeout(() => {
      nextSlide();
    }, duration);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
    };
  }, [currentSlide, demo, finished, nextSlide, playing, slideIndex]);

  // Demo mode automation for "type" and "click" slides
  useEffect(() => {
    if (!currentSlide || finished || !demo) return;

    if (currentSlide.kind === 'click') {
      const t1 = window.setTimeout(() => {
        setResults((prev) => {
          if (prev[slideIndex]) return prev;
          const copy = [...prev];
          copy[slideIndex] = 'demo';
          return copy;
        });
        setHotDone(true);
        window.setTimeout(() => {
          nextSlide();
        }, 650);
      }, 1400);
      return () => window.clearTimeout(t1);
    }

    if (currentSlide.kind === 'type' && currentSlide.answers?.length) {
      const targetTxt = currentSlide.answers[0];
      let charIdx = 0;
      let cancelled = false;
      let stepTimeout = 0;

      const step = () => {
        if (cancelled) return;
        charIdx += 1;
        setCliValue(targetTxt.slice(0, charIdx));
        if (charIdx < targetTxt.length) {
          stepTimeout = window.setTimeout(step, 45);
        } else {
          stepTimeout = window.setTimeout(() => {
            if (cancelled) return;
            setResults((prev) => {
              if (prev[slideIndex]) return prev;
              const copy = [...prev];
              copy[slideIndex] = 'demo';
              return copy;
            });
            setCliStatus('ok');
            window.setTimeout(() => {
              if (!cancelled) nextSlide();
            }, 650);
          }, 450);
        }
      };

      const startTimeout = window.setTimeout(step, 650);
      return () => {
        cancelled = true;
        window.clearTimeout(startTimeout);
        window.clearTimeout(stepTimeout);
      };
    }
  }, [currentSlide, demo, finished, nextSlide, slideIndex]);

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target === cliInputRef.current) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevSlide();
      } else if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'BUTTON') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nextSlide, prevSlide]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && stageContainerRef.current) {
      stageContainerRef.current.requestFullscreen?.().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleValidateCli = () => {
    if (!currentSlide || demo || currentSlide.kind !== 'type') return;
    const val = normalizeCmd(cliValue);
    if (!val) return;
    const answers = currentSlide.answers || [];

    if (answers.some((a) => normalizeCmd(a) === val)) {
      const nextResults = [...results];
      if (!nextResults[slideIndex] || nextResults[slideIndex] === 'skipped') {
        nextResults[slideIndex] = tries[slideIndex] === 0 ? 'first' : 'retry';
      }
      setResults(nextResults);
      setCliStatus('ok');
      setFeedback(null);
      window.setTimeout(() => {
        if (slideIndex >= slides.length - 1) {
          finishSimulation(nextResults);
        } else {
          goToSlide(slideIndex + 1);
        }
      }, 550);
    } else {
      setTries((prev) => {
        const copy = [...prev];
        copy[slideIndex] = (copy[slideIndex] || 0) + 1;
        return copy;
      });
      setCliStatus('idle');
      requestAnimationFrame(() => setCliStatus('bad'));
      const expected = answers[0] || '';
      showFeedbackMsg(
        currentSlide.box
          ? `Filtre incorrect. Attendu : ${expected}`
          : `Commande incorrecte. Attendu : ${expected}`
      );
      cliInputRef.current?.select();
    }
  };

  const handleHotspotClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentSlide || currentSlide.kind !== 'click' || demo) return;

    const nextResults = [...results];
    if (!nextResults[slideIndex] || nextResults[slideIndex] === 'skipped') {
      nextResults[slideIndex] = tries[slideIndex] === 0 ? 'first' : 'retry';
    }
    setResults(nextResults);
    setHotDone(true);
    setFeedback(null);
    window.setTimeout(() => {
      if (slideIndex >= slides.length - 1) {
        finishSimulation(nextResults);
      } else {
        goToSlide(slideIndex + 1);
      }
    }, 450);
  };

  const handleStageMissClick = (e: React.MouseEvent) => {
    if (!currentSlide || currentSlide.kind !== 'click' || demo || finished) return;
    if ((e.target as HTMLElement).closest('button, input, a')) return;
    setTries((prev) => {
      const copy = [...prev];
      copy[slideIndex] = (copy[slideIndex] || 0) + 1;
      return copy;
    });
    showFeedbackMsg(`Ce n'est pas le bon endroit. ${currentSlide.hint || ''}`);
  };

  const handleRestart = () => {
    setResults(slides.map(() => null));
    setTries(slides.map(() => 0));
    goToSlide(0);
  };

  const isLightFilterInput = Boolean(currentSlide?.box);

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F6F9] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Top Player Bar */}
      <header className="border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-[#0E1420]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200/70 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Tous les TP</span>
            </button>

            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-bold text-slate-900 dark:text-slate-50">
                <span className="text-blue-600 dark:text-blue-400">{tp.num}</span>
                <span className="mx-2 text-slate-300 dark:text-slate-700">/</span>
                <span>{tp.title}</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenCaptures(tp.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Images className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Captures</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPdf(tp)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Compte rendu (PDF)</span>
            </button>

            <a
              href={tp.approj}
              download
              onClick={(e) => {
                e.preventDefault();
                downloadAsset(tp.approj);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.approj</span>
            </a>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={dark ? 'Mode clair' : 'Mode sombre'}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout: Stage + Sidebar */}
      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_290px] lg:p-5">
        {/* Stage Column */}
        <div ref={stageContainerRef} className="flex flex-col items-center gap-3 min-w-0">
          {/* Stage Canvas */}
          <div
            onClick={handleStageMissClick}
            className="relative w-full overflow-hidden rounded-xl border border-slate-300 bg-black shadow-lg dark:border-slate-700"
            style={{
              maxWidth: 'min(100%, calc((100svh - 175px) * 1.1717))',
              aspectRatio: '1242 / 1060',
              containerType: 'inline-size',
            }}
          >
            {loadError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 p-6 text-center text-slate-200">
                <p className="text-sm font-medium text-rose-400">{loadError}</p>
                <button
                  type="button"
                  onClick={onBack}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  Revenir au catalogue
                </button>
              </div>
            )}

            {!simData && !loadError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 text-slate-300">
                <div className="h-8 w-8 animate-spin rounded-full border-3 border-slate-700 border-t-blue-400" />
                <p className="text-sm">Chargement de la simulation…</p>
              </div>
            )}

            {simData && currentSlide && (
              <>
                <img
                  src={simData.images[currentSlide.img]}
                  alt={`${currentSlide.step} — ${currentSlide.text}`}
                  draggable={false}
                  className="absolute inset-0 block h-full w-full select-none object-fill"
                />

                {/* Top Subtitle Banner */}
                <div
                  aria-live="polite"
                  className="absolute top-0 right-0 left-0 grid min-h-[7.92%] place-content-center bg-slate-950/95 px-[2cqw] py-[0.55cqw] text-center text-white backdrop-blur-xs"
                  style={{ fontSize: 'clamp(11px, 1.42cqw, 19px)', lineHeight: 1.3 }}
                >
                  <div>
                    <strong className="mr-2 font-semibold text-blue-300">
                      {currentSlide.step}
                    </strong>
                    <span className="text-slate-100">{currentSlide.text}</span>
                  </div>
                </div>

                {/* Expected Result Tag (when reconstructed) */}
                {!tp.real && (
                  <span
                    className="absolute right-[0.8%] top-[8.6%] rounded-sm bg-slate-900/90 px-[0.65cqw] py-[0.18cqw] font-medium text-slate-300 border border-slate-700/80"
                    style={{ fontSize: 'clamp(8px, 0.85cqw, 12px)' }}
                  >
                    résultat attendu
                  </span>
                )}

                {/* Click Hotspot */}
                {currentSlide.kind === 'click' && currentSlide.box && (
                  <button
                    type="button"
                    aria-label={currentSlide.hint || 'Zone à cliquer'}
                    onClick={handleHotspotClick}
                    style={{
                      left: `${(currentSlide.box[0] / simData.w) * 100}%`,
                      top: `${(currentSlide.box[1] / simData.h) * 100}%`,
                      width: `${(currentSlide.box[2] / simData.w) * 100}%`,
                      height: `${(currentSlide.box[3] / simData.h) * 100}%`,
                    }}
                    className={`absolute cursor-pointer rounded-xs bg-transparent p-0 border-0 ${
                      hotDone
                        ? 'ring-2 ring-emerald-500'
                        : hints
                          ? 'hotspot-cue'
                          : ''
                    }`}
                  />
                )}

                {/* CLI or Wireshark Filter Input */}
                {currentSlide.kind === 'type' && (
                  <input
                    ref={cliInputRef}
                    type="text"
                    value={cliValue}
                    readOnly={demo || cliStatus === 'ok'}
                    onChange={(e) => setCliValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !demo) {
                        e.preventDefault();
                        handleValidateCli();
                      }
                    }}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    aria-label={
                      isLightFilterInput ? 'Filtre Wireshark à taper' : 'Commande IOS à taper'
                    }
                    style={
                      currentSlide.box
                        ? {
                            left: `${(currentSlide.box[0] / simData.w) * 100}%`,
                            top: `${(currentSlide.box[1] / simData.h) * 100}%`,
                            width: `${(currentSlide.box[2] / simData.w) * 100}%`,
                            height: `${(currentSlide.box[3] / simData.h) * 100}%`,
                            fontSize: 'clamp(9px, 1.0cqw, 13px)',
                          }
                        : {
                            left: `${((currentSlide.x ?? 96) / simData.w) * 100}%`,
                            top: '98.02%',
                            width: `${((1166 - (currentSlide.x ?? 96)) / simData.w) * 100}%`,
                            height: '1.98%',
                            fontSize: 'clamp(9px, 1.05cqw, 14px)',
                          }
                    }
                    className={`absolute rounded-xs px-[0.3cqw] font-mono outline-none max-sm:!left-0 max-sm:!top-auto max-sm:!bottom-0 max-sm:!h-auto max-sm:!w-full max-sm:!py-2 max-sm:!px-3 max-sm:!text-sm ${
                      isLightFilterInput
                        ? `border-2 text-black caret-black ${
                            cliStatus === 'ok'
                              ? 'border-emerald-500 bg-emerald-100'
                              : cliStatus === 'bad'
                                ? 'cli-shake border-rose-600 bg-white'
                                : 'border-emerald-500 bg-white focus:ring-2 focus:ring-emerald-500/40'
                          }`
                        : `border text-white caret-white ${
                            cliStatus === 'ok'
                              ? 'border-emerald-500 bg-emerald-950'
                              : cliStatus === 'bad'
                                ? 'cli-shake border-rose-500 bg-black'
                                : 'border-emerald-500 bg-black focus:ring-2 focus:ring-emerald-500/50'
                          }`
                    }`}
                  />
                )}

                {/* Hint Box */}
                {hints && currentSlide.kind !== 'show' && (
                  <div
                    className="absolute left-[48%] top-[90.2%] flex min-h-[5.4%] w-[45.5%] items-center justify-center rounded-md border border-amber-400 bg-amber-100/95 px-[0.8cqw] py-[0.4cqw] text-center font-semibold text-slate-900 shadow-md max-sm:bottom-11 max-sm:left-[2%] max-sm:top-auto max-sm:w-[96%]"
                    style={{ fontSize: 'clamp(10px, 1.1cqw, 15px)', lineHeight: 1.3 }}
                  >
                    {currentSlide.kind === 'click' ? (
                      <span>{currentSlide.hint}</span>
                    ) : currentSlide.box ? (
                      <span>
                        Tapez le filtre :{' '}
                        <code className="rounded bg-amber-200/70 px-1 font-mono font-semibold text-slate-950">
                          {currentSlide.answers?.[0]}
                        </code>{' '}
                        puis Entrée
                      </span>
                    ) : (
                      <span>
                        Tapez :{' '}
                        <code className="rounded bg-amber-200/70 px-1 font-mono font-semibold text-slate-950">
                          {currentSlide.answers?.[0]}
                        </code>{' '}
                        puis Entrée
                      </span>
                    )}
                  </div>
                )}

                {/* Error Feedback Toast */}
                {feedback && (
                  <div
                    role="alert"
                    className="absolute left-1/2 top-[45%] max-w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-rose-500/60 bg-white px-[2cqw] py-[1.2cqw] font-medium text-slate-900 shadow-2xl"
                    style={{ fontSize: 'clamp(12px, 1.35cqw, 17px)' }}
                  >
                    {feedback}
                  </div>
                )}

                {/* End Screen Overlay */}
                {finished && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-slate-950/92 p-6 text-center text-white backdrop-blur-sm">
                    <h2
                      className="font-display font-bold"
                      style={{ fontSize: 'clamp(22px, 3.3cqw, 40px)' }}
                    >
                      Simulation terminée
                    </h2>
                    <p
                      className="max-w-[50ch] text-slate-300"
                      style={{ fontSize: 'clamp(13px, 1.5cqw, 18px)' }}
                    >
                      {demo && firstCount === 0
                        ? 'Démonstration terminée. Relancez en mode pratique pour taper les commandes vous-même.'
                        : `Vous avez réussi ${firstCount} action${firstCount > 1 ? 's' : ''} sur ${totalCmd} du premier coup${
                            skippedCount
                              ? `, ${skippedCount} passée${skippedCount > 1 ? 's' : ''}`
                              : ''
                          }.`}
                    </p>
                    <div className="mt-2 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={handleRestart}
                        className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Recommencer</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenPdf(tp)}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
                      >
                        <FileText className="h-4 w-4" />
                        <span>Lire le compte rendu</span>
                      </button>
                      <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-transparent px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                      >
                        <span>Tous les TP</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Controls Bar */}
          <div
            className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#121824]"
            style={{ maxWidth: 'min(100%, calc((100svh - 175px) * 1.1717))' }}
          >
            <button
              type="button"
              onClick={prevSlide}
              disabled={slideIndex === 0}
              aria-label="Diapositive précédente"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-40 cursor-pointer dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause' : 'Lecture'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 cursor-pointer dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            </button>

            <button
              type="button"
              onClick={nextSlide}
              aria-label={
                currentSlide?.kind === 'click'
                  ? 'Passer ce clic'
                  : currentSlide?.kind === 'type'
                    ? 'Passer cette commande'
                    : 'Diapositive suivante'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 cursor-pointer dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {/* Interactive Progress Bar */}
            <div
              role="slider"
              aria-label="Progression de la simulation"
              aria-valuemin={1}
              aria-valuemax={slides.length || 1}
              aria-valuenow={slideIndex + 1}
              tabIndex={0}
              onClick={(e) => {
                if (!slides.length) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
                goToSlide(Math.floor(ratio * slides.length));
              }}
              className="relative h-2.5 min-w-[110px] flex-1 cursor-pointer overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
            >
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-blue-600 transition-[width] duration-200 dark:bg-blue-500"
                style={{
                  width: slides.length ? `${((slideIndex + 1) / slides.length) * 100}%` : '0%',
                }}
              />
              {timerProgress > 0 && (
                <div
                  className="absolute bottom-0 left-0 h-0.5 bg-amber-400"
                  style={{ width: `${timerProgress * 100}%` }}
                />
              )}
            </div>

            <span className="min-w-[58px] text-right font-mono text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
              {slides.length ? `${slideIndex + 1} / ${slides.length}` : '0 / 0'}
            </span>

            <button
              type="button"
              aria-pressed={hints}
              onClick={() => setHints((h) => !h)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                hints
                  ? 'bg-blue-600 text-white dark:bg-blue-600'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Indices</span>
            </button>

            <button
              type="button"
              aria-pressed={demo}
              onClick={() => setDemo((d) => !d)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                demo
                  ? 'bg-rose-600 text-white dark:bg-rose-500'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Démo</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 cursor-pointer dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Chapters & Score Sidebar */}
        <aside className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#121824] lg:max-h-[calc(100svh-90px)]">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Étapes de la simulation
          </h2>

          <ol className="mt-3 flex-1 space-y-1 overflow-y-auto pr-1">
            {chapters.map((ch, idx) => {
              const nextAt = chapters[idx + 1]?.at ?? slides.length;
              const isCurrent = slideIndex >= ch.at && slideIndex < nextAt;
              return (
                <li key={`${ch.at}-${ch.step}`}>
                  <button
                    type="button"
                    onClick={() => goToSlide(ch.at)}
                    className={`grid w-full grid-cols-[24px_1fr] items-start gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-blue-50 text-blue-700 font-semibold dark:bg-blue-950/60 dark:text-blue-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                    }`}
                  >
                    <span
                      className={`font-mono tabular-nums font-bold ${
                        isCurrent ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-snug">{ch.step}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Actions réussies du premier coup
            </div>
            <div className="mt-1 font-display text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {firstCount} / {totalCmd}
            </div>
            {doneCount > 0 && (
              <div className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {doneCount} action{doneCount > 1 ? 's' : ''} traitée{doneCount > 1 ? 's' : ''}
              </div>
            )}

            <div className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Raccourcis : <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-slate-800">←</kbd>{' '}
              <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-slate-800">→</kbd> naviguer ·{' '}
              <kbd className="rounded bg-slate-100 px-1 py-0.5 font-mono dark:bg-slate-800">Espace</kbd> lecture
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
