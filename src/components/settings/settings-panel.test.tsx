import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ReactNode } from 'react';

import { DEFAULT_SELECTION } from '@/components/effects/effect-utils';
import { EFFECTS, type EffectId } from '@/components/effects/effects';
import { ThemeProvider } from '@/components/theme/theme-provider';
import { THEMES, type ThemeId } from '@/components/theme/themes';
import i18n from '@/i18n';
import { useEffectStore } from '@/store/effect.store';
import { pickOnWheel } from '@/test/pick-on-wheel';
import { STORAGE_KEY } from '@/utils/constants';

import { SettingsPanel } from './settings-panel';

const wrapper = ({ children }: { children: ReactNode }) => (
  <ThemeProvider>{children}</ThemeProvider>
);

const themeSteps = (id: ThemeId) => THEMES.findIndex((t) => t.id === id);
// "Auto" and "Off" come before the effects on the wheel.
const effectSteps = (id: EffectId) => EFFECTS.findIndex((e) => e.id === id) + 2;

beforeEach(async () => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  useEffectStore.setState({ selection: DEFAULT_SELECTION });
  await i18n.changeLanguage('en');
});

afterEach(() => {
  localStorage.clear();
});

describe('SettingsPanel', () => {
  it('switches the language', () => {
    render(<SettingsPanel />, { wrapper });
    fireEvent.click(screen.getByRole('combobox', { name: /language/i }));
    fireEvent.click(screen.getByRole('option', { name: /Tiếng Việt/i }));
    expect(i18n.language).toBe('vi');
    expect(document.documentElement.getAttribute('data-lang')).toBe('vi');
  });

  it.each(['ocean', 'night'] as const)(
    'selects the %s theme and persists it',
    (id) => {
      render(<SettingsPanel />, { wrapper });
      pickOnWheel(/Summer/, themeSteps(id));
      expect(document.documentElement.getAttribute('data-theme')).toBe(id);
      expect(localStorage.getItem(STORAGE_KEY.THEME)).toBe(JSON.stringify(id));
    },
  );

  it.each(['snow', 'spring-leaves'] as const)(
    'selects the %s effect and persists it',
    (id) => {
      render(<SettingsPanel />, { wrapper });
      pickOnWheel(/Auto/, effectSteps(id));
      expect(useEffectStore.getState().selection).toBe(id);
      expect(localStorage.getItem(STORAGE_KEY.EFFECT)).toContain(id);
    },
  );

  it('discards the previewed theme when cancelled', () => {
    render(<SettingsPanel />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: /Summer/ }));
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowRight' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('summer');
  });

  it('switches effects from Auto (the default) to Off', () => {
    render(<SettingsPanel />, { wrapper });
    pickOnWheel(/Auto/, 1);
    expect(useEffectStore.getState().selection).toBe('off');
    expect(screen.getByRole('button', { name: /Off/ })).toBeInTheDocument();
  });
});
