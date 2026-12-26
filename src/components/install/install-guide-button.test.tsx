import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import i18n from '@/i18n';

import { InstallGuideButton } from './install-guide-button';

const UA = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
};

function mockDevice(
  userAgent: string,
  { touchPoints = 0, displayMode = 'browser', iosStandalone = false } = {},
) {
  vi.stubGlobal('navigator', {
    userAgent,
    maxTouchPoints: touchPoints,
    standalone: iosStandalone,
    language: 'en',
  });
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === `(display-mode: ${displayMode})`,
  }));
}

const guideButton = () =>
  screen.queryByRole('button', { name: 'How to install the app' });

beforeEach(async () => {
  await i18n.changeLanguage('en');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('InstallGuideButton', () => {
  it.each([
    ['iPhone', UA.iphone, 5],
    ['iPad that reports as a Mac', UA.mac, 5],
    ['Android', UA.android, 5],
  ])('is shown in a browser on %s', (_, userAgent, touchPoints) => {
    mockDevice(userAgent, { touchPoints });
    render(<InstallGuideButton />);
    expect(guideButton()).toBeInTheDocument();
  });

  it.each([
    ['Mac', UA.mac, 0],
    ['Windows with a touch screen', UA.windows, 10],
  ])('is hidden on %s', (_, userAgent, touchPoints) => {
    mockDevice(userAgent, { touchPoints });
    render(<InstallGuideButton />);
    expect(guideButton()).toBeNull();
  });

  it('is hidden in the installed app', () => {
    mockDevice(UA.android, { displayMode: 'standalone' });
    const { unmount } = render(<InstallGuideButton />);
    expect(guideButton()).toBeNull();
    unmount();

    mockDevice(UA.iphone, { iosStandalone: true });
    render(<InstallGuideButton />);
    expect(guideButton()).toBeNull();
  });

  it('opens on the steps of the current phone and can switch to the other', () => {
    mockDevice(UA.android);
    render(<InstallGuideButton />);
    fireEvent.click(guideButton()!);

    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText(/in Chrome/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'iPhone / iPad' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText(/page in Safari/)).toBeInTheDocument();
    expect(screen.queryByText(/in Chrome/)).toBeNull();
  });
});
