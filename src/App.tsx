import { useCallback, useEffect, useState } from 'react';
import { CapturesModal } from './components/CapturesModal';
import { HomeView } from './components/HomeView';
import { PdfViewerModal } from './components/PdfViewerModal';
import { SimulationPlayer } from './components/SimulationPlayer';
import { TopBar } from './components/TopBar';
import { TPS } from './data/catalog';
import { listUserCaptures } from './lib/capturesDb';
import { getAllProgress, saveTpProgress } from './lib/simLoader';
import { TpItem, TpProgress, UserCapture } from './types/wan';

function getInitialTpFromUrl(): TpItem | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('tp');
    if (!id) return null;
    return TPS.find((t) => t.id === id) || null;
  } catch {
    return null;
  }
}

export default function App() {
  const [dark, setDark] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark')
  );
  const [activeTp, setActiveTp] = useState<TpItem | null>(() => getInitialTpFromUrl());
  const [startSlide, setStartSlide] = useState<number>(0);

  const [pdfTp, setPdfTp] = useState<TpItem | null>(null);
  const [capturesModalOpen, setCapturesModalOpen] = useState(false);
  const [capturesInitialTpId, setCapturesInitialTpId] = useState<string | undefined>(undefined);

  const [progress, setProgress] = useState<Record<string, TpProgress>>(() => getAllProgress());
  const [userCaptures, setUserCaptures] = useState<UserCapture[]>([]);

  useEffect(() => {
    listUserCaptures().then(setUserCaptures);
  }, []);

  // Sync browser back/forward navigation with ?tp=<id>
  useEffect(() => {
    const onPopState = () => {
      setActiveTp(getInitialTpFromUrl());
      setStartSlide(0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const toggleTheme = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('wan-tp-theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleLaunchTp = useCallback((tp: TpItem, slide = 0) => {
    setStartSlide(slide);
    setActiveTp(tp);
    setCapturesModalOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.set('tp', tp.id);
    window.history.pushState({}, '', url.toString());
    window.scrollTo({ top: 0 });
  }, []);

  const handleBackHome = useCallback(() => {
    setActiveTp(null);
    setStartSlide(0);
    const url = new URL(window.location.href);
    url.searchParams.delete('tp');
    window.history.pushState({}, '', url.toString());
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleOpenCaptures = useCallback((tpId?: string) => {
    setCapturesInitialTpId(tpId);
    setCapturesModalOpen(true);
  }, []);

  const handleCompleteTp = useCallback((tpId: string, firstCount: number, totalCmd: number) => {
    const updated = saveTpProgress(tpId, firstCount, totalCmd);
    setProgress(updated);
  }, []);

  return (
    <div id="top" className="min-h-screen bg-[#F4F6F9] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {activeTp ? (
        <SimulationPlayer
          key={`${activeTp.id}-${startSlide}`}
          tp={activeTp}
          initialSlide={startSlide}
          dark={dark}
          onToggleTheme={toggleTheme}
          onBack={handleBackHome}
          onOpenPdf={setPdfTp}
          onOpenCaptures={(tpId) => handleOpenCaptures(tpId)}
          onComplete={handleCompleteTp}
        />
      ) : (
        <>
          <TopBar
            dark={dark}
            onToggleTheme={toggleTheme}
            onNavigateSection={handleNavigateSection}
            onOpenCaptures={() => handleOpenCaptures()}
          />
          <HomeView
            progress={progress}
            userCaptures={userCaptures}
            onLaunchTp={handleLaunchTp}
            onOpenPdf={setPdfTp}
            onOpenCaptures={handleOpenCaptures}
          />
        </>
      )}

      <PdfViewerModal tp={pdfTp} onClose={() => setPdfTp(null)} />

      <CapturesModal
        open={capturesModalOpen}
        initialTpId={capturesInitialTpId}
        userCaptures={userCaptures}
        onCapturesChange={setUserCaptures}
        onLaunchAtSlide={handleLaunchTp}
        onClose={() => setCapturesModalOpen(false)}
      />
    </div>
  );
}
