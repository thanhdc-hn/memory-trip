import { Plus } from 'lucide-react';

import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useObjectUrl } from '@/hooks/use-object-url';
import { cn } from '@/lib/utils';

export interface DraftPhoto {
  id: string;
  file: File;
  caption: string;
}

function Thumbnail({
  photo,
  index,
  active,
  onSelect,
}: {
  photo: DraftPhoto;
  index: number;
  active: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation('posts');
  const url = useObjectUrl(photo.file);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      aria-label={t('selectPhoto', { index: index + 1 })}
      className={cn(
        'relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition-all',
        active ? 'border-accent' : 'border-transparent opacity-70',
      )}
    >
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      {photo.caption.trim() && (
        <span className="absolute right-0.5 bottom-0.5 text-xs" aria-hidden>
          ✏️
        </span>
      )}
    </button>
  );
}

interface PhotoStripProps {
  photos: DraftPhoto[];
  activeId: string;
  canAdd: boolean;
  disabled?: boolean;
  onSelect: (id: string) => void;
  onAdd: (files: File[]) => void;
}

export function PhotoStrip({
  photos,
  activeId,
  canAdd,
  disabled,
  onSelect,
  onAdd,
}: PhotoStripProps) {
  const { t } = useTranslation('posts');
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {photos.map((photo, index) => (
        <Thumbnail
          key={photo.id}
          photo={photo}
          index={index}
          active={photo.id === activeId}
          onSelect={() => onSelect(photo.id)}
        />
      ))}
      {canAdd && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          aria-label={t('addMore')}
          className="border-primary/30 text-primary flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border-2 border-dashed disabled:opacity-50"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          onAdd(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </div>
  );
}
