import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useState } from 'react';

import { SettingsButton } from '@/components/settings/settings-button';
import { ThemeProvider } from '@/components/theme/theme-provider';
import i18n from '@/i18n';
import { STORAGE_KEY } from '@/utils/constants';

import { TimelineTutorial } from './timeline-tutorial';
import { getTutorialSteps } from './tutorial-steps';

const onMenuOpenChange = vi.fn();

function Page({ ready = true, closed = false, canPost = true }) {
  const [running, setRunning] = useState(false);
  return (
    <ThemeProvider>
      <button onClick={() => setRunning(true)}>Tutorial menu item</button>
      <SettingsButton />
      <TimelineTutorial
        ready={ready}
        running={running}
        onRunningChange={setRunning}
        onMenuOpenChange={onMenuOpenChange}
        closed={closed}
        canPost={canPost}
      />
    </ThemeProvider>
  );
}

const invite = () => screen.queryByText('Take a quick tour?');
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const seen = () => localStorage.getItem(STORAGE_KEY.TUTORIAL_SEEN);

beforeEach(async () => {
  localStorage.clear();
  window.scrollTo = vi.fn();
  onMenuOpenChange.mockClear();
  await i18n.changeLanguage('en');
});

afterEach(() => localStorage.clear());

describe('getTutorialSteps', () => {
  const ids = (options: Parameters<typeof getTutorialSteps>[0]) =>
    getTutorialSteps(options).map(({ id }) => id);

  it('covers everything on an open trip', () => {
    expect(ids({ closed: false, canPost: true, canInstall: true })).toEqual([
      'post',
      'manage',
      'heart',
      'comments',
      'sort',
      'share',
      'menuExport',
      'menuBook',
      'menuPhotos',
      'menuTutorial',
      'menuQuit',
      'settings',
      'install',
    ]);
  });

  it('leaves out posting when the trip is full', () => {
    expect(ids({ closed: false, canPost: false, canInstall: false })).toEqual([
      'heart',
      'comments',
      'sort',
      'share',
      'menuExport',
      'menuBook',
      'menuPhotos',
      'menuTutorial',
      'menuQuit',
      'settings',
    ]);
  });

  it('leaves out posting and inviting when the trip is closed', () => {
    expect(ids({ closed: true, canPost: false, canInstall: false })).toEqual([
      'heart',
      'commentsClosed',
      'sort',
      'menuExport',
      'menuBook',
      'menuPhotos',
      'menuTutorial',
      'menuQuitClosed',
      'settings',
    ]);
  });
});

describe('TimelineTutorial', () => {
  it('waits until the page is ready', () => {
    const { rerender } = render(<Page ready={false} />);
    expect(invite()).toBeNull();
    rerender(<Page />);
    expect(invite()).toBeInTheDocument();
  });

  it.each(['Not now', 'Close'])('does not ask again after "%s"', (name) => {
    const { unmount } = render(<Page />);
    click(name);
    expect(invite()).toBeNull();
    expect(seen()).toBe('true');
    unmount();

    render(<Page />);
    expect(invite()).toBeNull();
  });

  it('goes through every step and turns off the hints it covers', () => {
    render(<Page />);
    expect(screen.getByText('Settings live here')).toBeInTheDocument();
    click('Start');
    expect(screen.getByText('Step 1 of 12')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();

    click('Next');
    click('Back');
    expect(screen.getByText('Step 1 of 12')).toBeInTheDocument();

    for (let i = 1; i < 12; i++) click('Next');
    expect(screen.getByText('Step 12 of 12')).toBeInTheDocument();
    click('Done');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Settings live here')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY.HEART_TOOLTIP)).toBe('true');
  });

  it('opens the header menu only for the steps inside it', () => {
    render(<Page />);
    click('Start');
    while (!screen.queryByText('Export memories 📖')) {
      expect(onMenuOpenChange).not.toHaveBeenCalled();
      click('Next');
    }
    expect(onMenuOpenChange.mock.calls).toEqual([[true]]);
    for (let i = 0; i < 4; i++) click('Next');
    expect(screen.getByText('Quit the team 👋')).toBeInTheDocument();
    expect(onMenuOpenChange.mock.calls).toEqual([[true]]);
    click('Next');
    expect(onMenuOpenChange.mock.calls).toEqual([[true], [false]]);

    click('Back');
    click('Skip');
    expect(onMenuOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps the hints when it is skipped', () => {
    render(<Page />);
    click('Start');
    click('Skip');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Settings live here')).toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY.HEART_TOOLTIP)).toBeNull();
  });

  it('can be opened again from the menu and closed with Escape', () => {
    localStorage.setItem(STORAGE_KEY.TUTORIAL_SEEN, 'true');
    render(<Page />);
    click('Tutorial menu item');
    expect(screen.getByText('Step 1 of 12')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
