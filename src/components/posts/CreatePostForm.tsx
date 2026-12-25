import { Heart, MapPin, Send } from 'lucide-react';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOutboxStore } from '@/features/outbox/outbox-store';
import { compressImage } from '@/features/posts/utils/compressImage';
import { readTakenAt } from '@/features/posts/utils/read-taken-at';
import { MAX_PHOTOS_PER_SHARE, STORAGE_KEY } from '@/utils/constants';
import storage from '@/utils/storage.ts';

import { CaptionInput } from './CaptionInput';
import { ImagePicker } from './ImagePicker';
import { ImagePreview } from './ImagePreview';
import { type DraftPhoto, PhotoStrip } from './photo-strip';

interface CreatePostFormProps {
  teamId: string;
  onSuccess: () => void;
  /** How many more memories the trip accepts. */
  remaining?: number;
}

export const CreatePostForm: React.FC<CreatePostFormProps> = ({
  teamId,
  onSuccess,
  remaining = Infinity,
}) => {
  const { t } = useTranslation('posts');
  const addToOutbox = useOutboxStore((s) => s.add);
  // Used when there are no photos; otherwise each photo has its own caption.
  const [text, setText] = useState('');
  const [location, setLocation] = useState('');
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparedCount, setPreparedCount] = useState<number | null>(null);

  const maxPhotos = Math.min(MAX_PHOTOS_PER_SHARE, remaining);
  const isPreparing = preparedCount !== null;
  const nickname =
    storage.get<string>(STORAGE_KEY.NICKNAME) || t('defaultNickname');
  const active = photos.find((p) => p.id === activeId) ?? photos[0];
  const isValid = text.trim().length > 0 || photos.length > 0;

  const addPhotos = (files: File[]) => {
    const added = files
      .slice(0, maxPhotos - photos.length)
      .map((file, index) => ({
        id: crypto.randomUUID(),
        file,
        // Keep what was typed before the first photo was picked.
        caption: photos.length === 0 && index === 0 ? text : '',
      }));
    setError(
      added.length < files.length
        ? t('photoLimit', { count: maxPhotos })
        : null,
    );
    if (added.length === 0) return;
    setPhotos([...photos, ...added]);
    if (photos.length === 0) setActiveId(added[0].id);
  };

  const removePhoto = (id: string) => {
    const rest = photos.filter((p) => p.id !== id);
    if (rest.length === 0) setText(active?.caption ?? '');
    setPhotos(rest);
    setActiveId(rest[0]?.id ?? null);
  };

  const setCaption = (caption: string) => {
    if (!active) return setText(caption);
    setPhotos(photos.map((p) => (p.id === active.id ? { ...p, caption } : p)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isPreparing) return;

    setError(null);
    setPreparedCount(0);
    try {
      const shared = {
        team_id: teamId,
        author_name: nickname,
        location: location.trim() || null,
      };
      const now = new Date().toISOString();
      const items = [];

      // One at a time: decoding several large photos can crash phones.
      for (const { id, file, caption } of photos) {
        const takenAt = await readTakenAt(file);
        items.push({
          ...shared,
          id,
          caption: caption.trim() || null,
          taken_at: takenAt ?? now,
          image: await compressImage(file),
        });
        setPreparedCount(items.length);
      }
      if (items.length === 0) {
        items.push({
          ...shared,
          id: crypto.randomUUID(),
          caption: text.trim(),
          taken_at: now,
          image: null,
        });
      }

      // The newest memory shows first, so send the first photo last.
      await addToOutbox(items.reverse());
      onSuccess();
    } catch (err) {
      console.error('Failed to prepare memory:', err);
      setError(t('imageFailed'));
    } finally {
      setPreparedCount(null);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-2 px-1">
        <div className="bg-accent/20 flex h-8 w-8 items-center justify-center rounded-full">
          <Heart className="text-accent fill-accent h-4 w-4" />
        </div>
        <span className="text-text/60 text-sm font-semibold">
          {t('postingAs')} <span className="text-accent">{nickname}</span>
        </span>
      </div>

      <div className="space-y-4">
        {active ? (
          <>
            <ImagePreview
              file={active.file}
              onRemove={() => removePhoto(active.id)}
              disabled={isPreparing}
            />
            <PhotoStrip
              photos={photos}
              activeId={active.id}
              canAdd={photos.length < maxPhotos}
              disabled={isPreparing}
              onSelect={setActiveId}
              onAdd={addPhotos}
            />
            {photos.length > 1 && (
              <p className="text-text/60 px-1 text-xs">{t('perPhotoHint')}</p>
            )}
          </>
        ) : (
          <ImagePicker onImagesSelect={addPhotos} disabled={isPreparing} />
        )}

        <CaptionInput
          value={active ? active.caption : text}
          onChange={setCaption}
          disabled={isPreparing}
        />

        <div className="relative">
          <MapPin className="text-text/40 absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2" />
          <Input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            maxLength={80}
            disabled={isPreparing}
            placeholder={t('locationPlaceholder')}
            aria-label={t('location')}
            className="pl-10 text-[16px]"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="animate-in fade-in slide-in-from-top-2 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-600"
        >
          {error}
        </div>
      )}

      <Button
        type="submit"
        disabled={!isValid || isPreparing}
        variant="accent"
        className="w-full rounded-2xl py-8 text-lg font-bold"
      >
        {isPreparing ? (
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 animate-spin rounded-full border-3 border-white/30 border-t-white" />
            <span>
              {t('preparing', {
                done: preparedCount,
                total: Math.max(photos.length, 1),
              })}
            </span>
          </div>
        ) : (
          <>
            <Send className="mr-2 h-5 w-5" />
            <span>
              {photos.length > 1
                ? t('submitMany', { count: photos.length })
                : t('submit')}
            </span>
          </>
        )}
      </Button>
    </form>
  );
};
