import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  Images,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { TPS } from '../data/catalog';
import { addUserCapture, deleteUserCapture } from '../lib/capturesDb';
import { loadSimData } from '../lib/simLoader';
import { SimData, TpItem, UserCapture } from '../types/wan';

interface CapturesModalProps {
  open: boolean;
  initialTpId?: string;
  userCaptures: UserCapture[];
  onCapturesChange: (next: UserCapture[]) => void;
  onLaunchAtSlide: (tp: TpItem, slideIdx: number) => void;
  onClose: () => void;
}

export function CapturesModal({
  open,
  initialTpId,
  userCaptures,
  onCapturesChange,
  onLaunchAtSlide,
  onClose,
}: CapturesModalProps) {
  const [selectedTpId, setSelectedTpId] = useState<string>(initialTpId || TPS[0].id);
  const [tab, setTab] = useState<'builtin' | 'custom'>('builtin');
  const [simData, setSimData] = useState<SimData | null>(null);
  const [loadingSim, setLoadingSim] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; title: string; subtitle?: string } | null>(
    null
  );

  // Upload form state
  const [title, setTitle] = useState('');
  const [tool, setTool] = useState<UserCapture['tool']>('GNS3');
  const [commandOrFilter, setCommandOrFilter] = useState('');
  const [note, setNote] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialTpId) setSelectedTpId(initialTpId);
  }, [initialTpId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightbox) setLightbox(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, lightbox, onClose]);

  useEffect(() => {
    if (!open || tab !== 'builtin') return;
    let cancelled = false;
    setLoadingSim(true);
    setSimData(null);
    loadSimData(selectedTpId)
      .then((d) => {
        if (!cancelled) {
          setSimData(d);
          setLoadingSim(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingSim(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selectedTpId, tab]);

  const selectedTp = useMemo(
    () => TPS.find((t) => t.id === selectedTpId) || TPS[0],
    [selectedTpId]
  );

  // Build unique captures from simulation slides
  const builtinCaptures = useMemo(() => {
    if (!simData) return [];
    const seenImgs = new Set<number>();
    const list: {
      slideIndex: number;
      imgIndex: number;
      src: string;
      step: string;
      text: string;
      cmd?: string;
      kind: string;
    }[] = [];
    simData.slides.forEach((sl, idx) => {
      if (seenImgs.has(sl.img)) return;
      seenImgs.add(sl.img);
      list.push({
        slideIndex: idx,
        imgIndex: sl.img,
        src: simData.images[sl.img],
        step: sl.step,
        text: sl.text,
        cmd: sl.answers?.[0],
        kind: sl.kind,
      });
    });
    return list;
  }, [simData]);

  const filteredCustomCaptures = useMemo(
    () => userCaptures.filter((c) => c.tpId === selectedTpId),
    [userCaptures, selectedTpId]
  );

  if (!open) return null;

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Veuillez sélectionner une image (PNG, JPG ou WebP).');
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
        if (!title) {
          setTitle(file.name.replace(/\.[^.]+$/, ''));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewDataUrl) {
      setUploadError("Ajoutez d'abord une image de capture GNS3 ou Wireshark.");
      return;
    }
    if (!title.trim()) {
      setUploadError('Indiquez un titre pour la capture.');
      return;
    }
    setSaving(true);
    setUploadError(null);
    try {
      const capture: UserCapture = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        tpId: selectedTpId,
        title: title.trim(),
        tool,
        commandOrFilter: commandOrFilter.trim(),
        note: note.trim(),
        dataUrl: previewDataUrl,
        createdAt: Date.now(),
      };
      await addUserCapture(capture);
      onCapturesChange([capture, ...userCaptures]);
      setTitle('');
      setCommandOrFilter('');
      setNote('');
      setPreviewDataUrl(null);
    } catch {
      setUploadError("Impossible d'enregistrer la capture dans le navigateur.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustom = async (id: string) => {
    await deleteUserCapture(id);
    onCapturesChange(userCaptures.filter((c) => c.id !== id));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Galerie et dépôt de captures"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#121824]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              Captures GNS3, Packet Tracer &amp; Wireshark
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Inspectez chaque écran des TP ou déposez vos propres captures d&apos;exécution.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Choisir un TP"
              value={selectedTpId}
              onChange={(e) => setSelectedTpId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {TPS.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.num} — {tp.title}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setTab('builtin')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'builtin'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Images className="h-3.5 w-3.5" />
                <span>Captures du TP</span>
              </button>

              <button
                type="button"
                onClick={() => setTab('custom')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'custom'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Mes dépôts ({filteredCustomCaptures.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'builtin' && (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-900 dark:text-slate-100">{selectedTp.num}</strong> ·{' '}
                  {selectedTp.tool} ·{' '}
                  {selectedTp.real ? 'Captures réelles GNS3' : 'Écrans reconstitués'}
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchAtSlide(selectedTp, 0)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Lancer ce TP</span>
                </button>
              </div>

              {loadingSim ? (
                <div className="flex h-64 flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
                  <div className="h-7 w-7 animate-spin rounded-full border-3 border-slate-300 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
                  <p className="text-sm">Extraction des captures du TP…</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {builtinCaptures.map((cap) => (
                    <article
                      key={cap.imgIndex}
                      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#161D2C]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox({
                            src: cap.src,
                            title: `${selectedTp.num} — ${cap.step}`,
                            subtitle: cap.text,
                          })
                        }
                        className="group relative aspect-[1242/1060] w-full overflow-hidden bg-black text-left cursor-pointer"
                      >
                        <img
                          src={cap.src}
                          alt={cap.text}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                        />
                        <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded bg-slate-950/80 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                          <ExternalLink className="h-3 w-3" />
                          <span>Agrandir</span>
                        </span>
                      </button>

                      <div className="flex flex-1 flex-col p-3.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                          <span className="truncate">{cap.step}</span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            #{cap.slideIndex + 1}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {cap.text}
                        </p>
                        {cap.cmd && (
                          <code className="mt-2 block truncate rounded bg-slate-900 px-2 py-1 text-[11px] text-emerald-300 dark:bg-[#070B12]">
                            {cap.cmd}
                          </code>
                        )}

                        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                          <button
                            type="button"
                            onClick={() => onLaunchAtSlide(selectedTp, cap.slideIndex)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer dark:text-blue-400"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Rejouer ici</span>
                          </button>

                          <a
                            href={cap.src}
                            download={`${selectedTp.id}-capture-${cap.slideIndex + 1}.webp`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                          >
                            <Download className="h-3 w-3" />
                            <span>Enregistrer</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'custom' && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Upload Form */}
              <form
                onSubmit={handleSaveCapture}
                className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#161D2C] lg:col-span-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
                    Déposer une capture pour {selectedTp.num}
                  </h3>
                </div>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center transition-colors hover:border-blue-600 dark:border-slate-700 dark:bg-[#0B0F17] dark:hover:border-blue-500">
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                  />
                  {previewDataUrl ? (
                    <img
                      src={previewDataUrl}
                      alt="Aperçu de la capture"
                      className="max-h-44 rounded-lg object-contain"
                    />
                  ) : (
                    <>
                      <Upload className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                      <span className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Cliquez pour choisir une capture PNG / JPG / WebP
                      </span>
                      <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Console GNS3, Packet Tracer ou trame Wireshark
                      </span>
                    </>
                  )}
                </label>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Titre de la capture
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex. : Ping PC-A vers PC-C après IPsec"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Outil
                    </label>
                    <select
                      value={tool}
                      onChange={(e) => setTool(e.target.value as UserCapture['tool'])}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="GNS3">GNS3</option>
                      <option value="Wireshark">Wireshark</option>
                      <option value="Packet Tracer">Packet Tracer</option>
                      <option value="Autre">Autre</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Commande / Filtre
                    </label>
                    <input
                      type="text"
                      value={commandOrFilter}
                      onChange={(e) => setCommandOrFilter(e.target.value)}
                      placeholder="Ex. : show crypto ipsec sa"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Observation / Note
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Détails observés sur les labels MPLS, paquets ESP, DLCI…"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                {uploadError && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {uploadError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50 cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Plus className="h-4 w-4" />
                  <span>{saving ? 'Enregistrement…' : 'Enregistrer la capture'}</span>
                </button>
              </form>

              {/* Saved User Captures List */}
              <div className="lg:col-span-7">
                {filteredCustomCaptures.length === 0 ? (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                    <Images className="h-8 w-8 text-slate-400" />
                    <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Aucune capture personnelle pour {selectedTp.num}
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                      Utilisez le formulaire ci-contre pour enregistrer vos captures d&apos;écran GNS3, Packet Tracer ou Wireshark dans ce navigateur.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {filteredCustomCaptures.map((c) => (
                      <article
                        key={c.id}
                        className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#11192B]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: c.dataUrl,
                              title: c.title,
                              subtitle: c.note,
                            })
                          }
                          className="aspect-video w-full overflow-hidden bg-slate-950 cursor-pointer"
                        >
                          <img
                            src={c.dataUrl}
                            alt={c.title}
                            className="h-full w-full object-contain"
                          />
                        </button>
                        <div className="flex flex-1 flex-col p-3.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-blue-600 dark:text-blue-400">
                              {c.tool}
                            </span>
                            <span>{new Date(c.createdAt).toLocaleDateString('fr-FR')}</span>
                          </div>
                          <h4 className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                            {c.title}
                          </h4>
                          {c.commandOrFilter && (
                            <code className="mt-2 block truncate rounded bg-slate-900 px-2 py-1 text-[11px] text-emerald-300 dark:bg-[#070B12]">
                              {c.commandOrFilter}
                            </code>
                          )}
                          {c.note && (
                            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                              {c.note}
                            </p>
                          )}

                          <div className="mt-auto flex items-center justify-between pt-3">
                            <a
                              href={c.dataUrl}
                              download={`${c.title.replace(/\s+/g, '_')}.png`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Télécharger</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustom(c.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 cursor-pointer dark:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Supprimer</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-full max-w-6xl flex-col items-center gap-3"
          >
            <div className="flex w-full items-center justify-between gap-4 text-white">
              <div>
                <h3 className="font-display text-sm font-bold">{lightbox.title}</h3>
                {lightbox.subtitle && (
                  <p className="text-xs text-slate-300">{lightbox.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Fermer l'aperçu"
                className="rounded-lg bg-slate-800 p-2 text-white hover:bg-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              className="max-h-[82vh] w-auto rounded-lg border border-slate-700 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
