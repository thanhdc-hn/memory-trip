import dayjs from 'dayjs';

import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { useHoldAppUpdate } from '@/lib/app-update';
import type { Post, PostEdit } from '@/services/posts.service';

import { CaptionInput } from './CaptionInput';

const INPUT_FORMAT = 'YYYY-MM-DDTHH:mm';

interface EditPostSheetProps {
  post: Post;
  saving: boolean;
  onSave: (edit: PostEdit) => void;
  onClose: () => void;
}

export function EditPostSheet({
  post,
  saving,
  onSave,
  onClose,
}: EditPostSheetProps) {
  const { t } = useTranslation('posts');
  const initialDate = dayjs(post.taken_at).format(INPUT_FORMAT);
  const [caption, setCaption] = useState(post.caption ?? '');
  const [location, setLocation] = useState(post.location ?? '');
  const [date, setDate] = useState(initialDate);
  useHoldAppUpdate(true);

  const isValid = (!!post.image_path || !!caption.trim()) && !!date;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValid || saving) return;
    onSave({
      caption: caption.trim() || null,
      location: location.trim() || null,
      // The input has no seconds, so keep the exact value unless changed.
      taken_at:
        date === initialDate ? post.taken_at : dayjs(date).toISOString(),
    });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('editTitle')}
      description={t('editDescription')}
      contentClassName="sm:max-w-md rounded-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-4">
        <CaptionInput value={caption} onChange={setCaption} disabled={saving} />
        <div className="space-y-2">
          <Label htmlFor="edit-location">{t('location')}</Label>
          <Input
            id="edit-location"
            value={location}
            maxLength={80}
            disabled={saving}
            onChange={(e) => setLocation(e.target.value)}
            className="text-[16px]"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-taken-at">{t('takenAt')}</Label>
          <Input
            id="edit-taken-at"
            type="datetime-local"
            value={date}
            max={dayjs().format(INPUT_FORMAT)}
            disabled={saving}
            onChange={(e) => setDate(e.target.value)}
            className="text-[16px]"
          />
        </div>
        <Button type="submit" className="w-full" disabled={!isValid || saving}>
          {t('common:save')}
        </Button>
      </form>
    </Modal>
  );
}
