import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MemoryRouter } from 'react-router-dom';

import i18n from '@/i18n';
import { CONTACT_ZALO, URL_PATH } from '@/utils/constants';
import { zaloUrl } from '@/utils/zalo-url';

import Home from './home';

function renderHome() {
  return render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
}

afterEach(() => localStorage.clear());

describe('Home localization', () => {
  it.each(['vi', 'en'])('renders %s strings', async (lng) => {
    await i18n.changeLanguage(lng);
    renderHome();
    expect(screen.getByText(i18n.t('home:recentTitle'))).toBeInTheDocument();
    expect(screen.getByText(i18n.t('home:howItWorks'))).toBeInTheDocument();
  });
});

describe('Home contact options', () => {
  it('offers Zalo, and the contact page to people without a code', async () => {
    await i18n.changeLanguage('en');
    renderHome();
    expect(
      screen.getByRole('link', { name: i18n.t('contact:zalo.action') }),
    ).toHaveAttribute('href', zaloUrl(CONTACT_ZALO));

    fireEvent.click(screen.getByRole('button', { name: /READY/ }));
    expect(
      screen.getByRole('link', { name: i18n.t('join:codeModal.contact') }),
    ).toHaveAttribute('href', URL_PATH.CONTACT);
  });
});
