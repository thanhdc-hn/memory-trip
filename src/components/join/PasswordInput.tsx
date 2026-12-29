import { useTranslation } from 'react-i18next';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@/services/public-team.service';

export function PasswordInput({
  value,
  onChange,
  create,
  error,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Chooses the password of a new team instead of entering it. */
  create?: boolean;
  error?: boolean;
  disabled?: boolean;
}) {
  const { t } = useTranslation('join');
  return (
    <div className="w-full space-y-2 text-left">
      <Label
        htmlFor="password"
        className="font-handwritten text-paper-text ml-2 block text-lg"
      >
        {t(create ? 'password.createLabel' : 'password.label')}
      </Label>
      <Input
        id="password"
        type="password"
        autoComplete={create ? 'new-password' : undefined}
        maxLength={create ? PASSWORD_MAX_LENGTH : undefined}
        aria-describedby={create ? 'password-hint' : undefined}
        placeholder={t(
          create ? 'password.createPlaceholder' : 'password.placeholder',
        )}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={cn(
          'bg-paper text-paper-text text-center text-[16px] transition-transform sm:text-lg',
          error && 'border-coral animate-shake',
        )}
      />
      {create && (
        <p
          id="password-hint"
          className="text-paper-text-muted font-rounded px-2 text-center text-xs"
        >
          {t('password.createHint', { min: PASSWORD_MIN_LENGTH })}
        </p>
      )}
      {error && (
        <p className="text-coral font-rounded px-2 text-center text-xs">
          {t('password.error')}
        </p>
      )}
    </div>
  );
}
