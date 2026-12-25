import { X } from 'lucide-react';

import React from 'react';
import { useTranslation } from 'react-i18next';

import { useObjectUrl } from '@/hooks/use-object-url';

interface ImagePreviewProps {
  file: File;
  onRemove: () => void;
  disabled?: boolean;
}

export const ImagePreview: React.FC<ImagePreviewProps> = ({
  file,
  onRemove,
  disabled,
}) => {
  const { t } = useTranslation('posts');
  const previewUrl = useObjectUrl(file);

  return (
    <div className="animate-in zoom-in-95 relative aspect-square w-full overflow-hidden rounded-2xl shadow-lg duration-300">
      {previewUrl && (
        <img
          src={previewUrl}
          alt={t('previewAlt')}
          className="h-full w-full object-cover"
        />
      )}
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={t('removePhoto')}
        className="absolute top-3 right-3 rounded-full bg-black/50 p-2 text-white backdrop-blur-sm transition-transform active:scale-90 disabled:opacity-50"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
};
