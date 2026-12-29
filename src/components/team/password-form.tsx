import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSetPassword } from '@/hooks/use-team-leader';
import { useHoldAppUpdate } from '@/lib/app-update';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  isPasswordTooShort,
} from '@/services/public-team.service';

import { NoPasswordDialog } from './no-password-dialog';

export function PasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation('team');
  const [password, setPassword] = useState('');
  const [tooShort, setTooShort] = useState(false);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const save = useSetPassword(onDone);
  useHoldAppUpdate(password.length > 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const invalid = isPasswordTooShort(password);
    setTooShort(invalid);
    if (invalid) return;
    if (password.trim()) save.mutate(password);
    else setConfirmEmpty(true);
  };

  const error =
    (tooShort && t('password.tooShort', { min: PASSWORD_MIN_LENGTH })) ||
    (save.isError && t('password.failed'));

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4 pt-4">
        <div className="space-y-2">
          <Label htmlFor="new-password">{t('password.label')}</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX_LENGTH}
            placeholder={t('password.placeholder')}
            aria-describedby="new-password-hint"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={save.isPending}
            className="text-[16px]"
          />
          <p id="new-password-hint" className="text-text/60 text-xs">
            {t('password.hint', { min: PASSWORD_MIN_LENGTH })}
          </p>
        </div>
        {error && (
          <p role="alert" className="text-coral text-sm">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={save.isPending}>
          {t('password.save')}
        </Button>
      </form>
      <NoPasswordDialog
        open={confirmEmpty}
        onOpenChange={setConfirmEmpty}
        onConfirm={() => save.mutate('')}
      />
    </>
  );
}
