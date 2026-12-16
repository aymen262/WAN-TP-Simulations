import { Moon, Sun } from 'lucide-react';

interface TopBarProps {
  dark: boolean;
  onToggleTheme: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenCaptures: () => void;
}

export function TopBar({
  dark,
  onToggleTheme,
  onNavigateSection,
  onOpenCaptures,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#F4F6F9]/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B0F17]/90">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-8 px-6 py-4">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
        >
          Atelier Technologies WAN
        </a>

        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            onClick={() => onNavigateSection('topologie')}
            className="whitespace-nowrap shrink-0 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            Topologie
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('tps')}
            className="whitespace-nowrap shrink-0 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            Travaux pratiques
          </button>
          <button
            type="button"
            onClick={onOpenCaptures}
            className="whitespace-nowrap shrink-0 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            Captures
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('mode-emploi')}
            className="whitespace-nowrap shrink-0 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            Mode d&apos;emploi
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700/80 dark:bg-[#121824] dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-700" />}
            <span>{dark ? 'Mode clair' : 'Mode sombre'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
