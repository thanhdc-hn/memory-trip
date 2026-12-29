import {
  BookHeart,
  CircleHelp,
  Crown,
  Download,
  Images,
  LogOut,
  MoreVertical,
  Share2,
} from 'lucide-react';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import { ShareTeamModal } from '@/components/share/share-team-modal';
import { ManageTeamModal } from '@/components/team/manage-team-modal';
import { useThemeMeta } from '@/components/theme/theme-provider';
import { Button } from '@/components/ui/button';
import { useMemoryBook } from '@/hooks/use-memory-book';
import { usePhotoZip } from '@/hooks/use-photo-zip';
import { useTeamStats } from '@/hooks/use-team-stats';
import { cn } from '@/lib/utils';
import { type PublicTeam, isReadOnly } from '@/services/public-team.service';
import { URL_PATH } from '@/utils/constants';

import { QuitTeamDialog } from './QuitTeamDialog';
import { TripStatsStrip } from './TripStatsStrip';
import { ZipProgressModal } from './ZipProgressModal';
import { MemoryBookModal } from './memory-book-modal';
import { MemoryBookReadyModal } from './memory-book-ready-modal';

interface TimelineHeaderProps {
  team: PublicTeam | null;
  onOpenTutorial: () => void;
  /** Keeps the menu open while the tutorial points at its items. */
  tutorialMenuOpen: boolean;
}

export function TimelineHeader({
  team,
  onOpenTutorial,
  tutorialMenuOpen,
}: TimelineHeaderProps) {
  const navigate = useNavigate();
  const { t } = useTranslation('timeline');
  const { accentEmoji } = useThemeMeta();
  const stats = useTeamStats(team?.id || null);
  const photoZip = usePhotoZip();
  const memoryBook = useMemoryBook();
  const [showBook, setShowBook] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showQuit, setShowQuit] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const canManage = !!team?.is_leader && !isReadOnly(team);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > lastScrollY.current && y > 80);
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  return (
    <header
      className="bg-surface/80 border-border/50 safe-top sticky top-0 z-40 w-full border-b-2 px-4 pt-8 pb-2 backdrop-blur-md transition-transform duration-300"
      style={{ transform: hidden ? 'translateY(-100%)' : 'translateY(0)' }}
    >
      <div className="absolute top-1 right-2 flex items-center">
        <Button
          variant="ghost"
          size="icon"
          className="text-text/60 hover:bg-primary/10 hover:text-primary transition-colors"
          disabled={!team}
          data-tour="share"
          onClick={() => setShowShare(true)}
        >
          <Share2 className="h-5 w-5" />
          <span className="sr-only">{t('shareTeam')}</span>
        </Button>

        <div ref={menuRef} className="relative">
          <Button
            variant="ghost"
            size="icon"
            className="text-text/60 hover:bg-primary/10 hover:text-primary transition-colors"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <MoreVertical className="h-5 w-5" />
            <span className="sr-only">{t('moreOptions')}</span>
          </Button>

          {(menuOpen || tutorialMenuOpen) && (
            <div
              data-tour-panel
              className={cn(
                'bg-card border-border/50 animate-in fade-in zoom-in-95 absolute top-full right-0 z-50 mt-1 w-52 overflow-hidden rounded-xl border-2 py-1 shadow-lg',
                // Leaves room for the tutorial card below the menu.
                tutorialMenuOpen && '[@media(max-height:700px)]:max-h-[30svh]',
              )}
            >
              <button
                data-tour="menu-export"
                disabled={!team}
                onClick={() => {
                  setMenuOpen(false);
                  navigate(URL_PATH.EXPORT);
                }}
                className="text-text/80 hover:bg-primary/10 hover:text-primary flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-40"
              >
                <Download className="h-4 w-4" />
                {t('exportMemories')}
              </button>
              <button
                data-tour="menu-book"
                disabled={!team || memoryBook.active}
                onClick={() => {
                  setMenuOpen(false);
                  setShowBook(true);
                }}
                className="text-text/80 hover:bg-primary/10 hover:text-primary flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-40"
              >
                <BookHeart className="h-4 w-4" />
                {t('memoryBook')}
              </button>
              <button
                data-tour="menu-photos"
                disabled={!team || photoZip.active}
                onClick={() => {
                  setMenuOpen(false);
                  photoZip.start(team);
                }}
                className="text-text/80 hover:bg-primary/10 hover:text-primary flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-40"
              >
                <Images className="h-4 w-4" />
                {t('downloadPhotos')}
              </button>
              {canManage && (
                <button
                  data-tour="menu-manage"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowManage(true);
                  }}
                  className="text-text/80 hover:bg-primary/10 hover:text-primary flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors"
                >
                  <Crown className="h-4 w-4" />
                  {t('team:manage.title')}
                </button>
              )}
              <button
                data-tour="menu-tutorial"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenTutorial();
                }}
                className="text-text/80 hover:bg-primary/10 hover:text-primary flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors"
              >
                <CircleHelp className="h-4 w-4" />
                {t('tutorial')}
              </button>
              <button
                data-tour="menu-quit"
                onClick={() => {
                  setMenuOpen(false);
                  setShowQuit(true);
                }}
                className="hover:bg-coral/10 text-coral flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors"
              >
                <LogOut className="h-4 w-4" />
                {t('quitTeam')}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-2xl space-y-0.5 text-center">
        <div className="text-text-h text-2xl font-bold">
          {team?.name || t('loadingTrip')}
        </div>
        <p className="font-handwritten text-text/60 text-sm italic">
          {t('headerTagline')} <span aria-hidden="true">{accentEmoji}</span>
        </p>
        <TripStatsStrip stats={stats} />
        {team?.leader_name && (
          <p className="text-text/70 font-rounded truncate px-4 text-xs">
            <span aria-hidden="true">👑 </span>
            {team.is_leader
              ? t('team:leader.you')
              : t('team:leader.name', { name: team.leader_name })}
          </p>
        )}
      </div>

      <ShareTeamModal
        team={team}
        isOpen={showShare}
        onClose={() => setShowShare(false)}
      />
      {showManage && canManage && (
        <ManageTeamModal onClose={() => setShowManage(false)} />
      )}
      <QuitTeamDialog open={showQuit} onOpenChange={setShowQuit} />
      <MemoryBookModal
        open={showBook}
        onOpenChange={setShowBook}
        onDownload={() => void memoryBook.start(team)}
      />
      <ZipProgressModal
        kind="book"
        open={memoryBook.active}
        phase={memoryBook.phase}
        progress={memoryBook.progress}
      />
      <MemoryBookReadyModal
        book={memoryBook.ready}
        onShare={memoryBook.share}
        onDownload={memoryBook.save}
        onClose={memoryBook.discard}
      />
      <ZipProgressModal
        kind="zip"
        open={photoZip.active}
        phase={photoZip.phase}
        progress={photoZip.progress}
      />
    </header>
  );
}
