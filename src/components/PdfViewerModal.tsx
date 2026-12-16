import { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { downloadAsset } from '../lib/download';
import { TpItem } from '../types/wan';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerModalProps {
  tp: TpItem | null;
  onClose: () => void;
}

export function PdfViewerModal({ tp, onClose }: PdfViewerModalProps) {
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tp) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tp, onClose]);

  useEffect(() => {
    if (!tp) return;
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderPdf = async () => {
      setLoading(true);
      setError(null);
      setNumPages(0);

      const container = pagesContainerRef.current;
      if (container) {
        container.innerHTML = '';
      }

      try {
        const res = await fetch(tp.cr);
        if (!res.ok) {
          throw new Error(`Impossible de charger le PDF (${res.status})`);
        }
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        loadingTask = pdfjsLib.getDocument({ data: buffer });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }

        setNumPages(pdfDoc.numPages);
        setLoading(false);

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
          if (cancelled) break;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) break;

          const viewport = page.getViewport({ scale });
          const wrapper = document.createElement('div');
          wrapper.className =
            'relative mx-auto overflow-hidden rounded-lg border border-slate-200 bg-white shadow-md dark:border-slate-800';
          wrapper.style.width = `${Math.floor(viewport.width)}px`;
          wrapper.style.maxWidth = '100%';

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          canvas.style.display = 'block';

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          wrapper.appendChild(canvas);
          pagesContainerRef.current?.appendChild(wrapper);

          await page.render({
            canvasContext: ctx,
            canvas,
            viewport,
          }).promise;
        }
      } catch (err) {
        if (!cancelled) {
          setLoading(false);
          setError(err instanceof Error ? err.message : "Erreur lors de l'ouverture du PDF.");
        }
      }
    };

    renderPdf();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [tp, scale]);

  if (!tp) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadAsset(tp.cr, tp.crFileName);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Compte rendu PDF — ${tp.num}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#121824]"
      >
        {/* Header Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {tp.num} · {tp.title}
            </h2>
            {numPages > 0 && (
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {numPages} page{numPages > 1 ? 's' : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Zoom Controls */}
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.75, +(s - 0.25).toFixed(2)))}
                aria-label="Zoom arrière"
                className="inline-flex h-7 w-7 items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer dark:text-slate-300 dark:hover:text-white"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[44px] text-center font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(2.25, +(s + 0.25).toFixed(2)))}
                aria-label="Zoom avant"
                className="inline-flex h-7 w-7 items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer dark:text-slate-300 dark:hover:text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <a
              href={tp.cr}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Nouvel onglet</span>
            </a>

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>{downloading ? 'Téléchargement…' : 'Télécharger PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le lecteur PDF"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable PDF Pages Area */}
        <div className="relative flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6 dark:bg-[#0B0F17]">
          {loading && (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600 dark:text-blue-400" />
              <p className="text-sm font-medium">Chargement du compte rendu PDF…</p>
            </div>
          )}

          {error && (
            <div className="mx-auto mt-10 max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center dark:border-rose-900/50 dark:bg-[#121824]">
              <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{error}</p>
              <button
                type="button"
                onClick={handleDownload}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Télécharger le PDF</span>
              </button>
            </div>
          )}

          <div ref={pagesContainerRef} className="flex flex-col gap-5" />
        </div>
      </div>
    </div>
  );
}
