import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MemoryRouter } from 'react-router-dom';

import i18n, { SUPPORTED_LANGUAGES } from '@/i18n';
import { resources } from '@/i18n/resources';
import * as constants from '@/utils/constants';

import Contact from '.';

vi.mock('@/utils/constants', async (original) => ({
  ...(await original<typeof constants>()),
  CONTACT_EMAIL: 'hello@example.com',
  CONTACT_ZALO: '',
}));

const setZalo = (value: string) =>
  Object.assign(constants, { CONTACT_ZALO: value });

const renderPage = () =>
  render(
    <MemoryRouter>
      <Contact />
    </MemoryRouter>,
  );

beforeEach(() => {
  window.scrollTo = vi.fn();
  setZalo('0900 000 000');
});

describe('Contact page', () => {
  it.each(SUPPORTED_LANGUAGES)('links to Zalo and email in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    renderPage();
    const { zalo, email, topics } = resources[lng].contact;
    expect(screen.getByRole('link', { name: zalo.action })).toHaveAttribute(
      'href',
      'https://zalo.me/0900000000',
    );
    expect(screen.getByRole('link', { name: email.action })).toHaveAttribute(
      'href',
      'mailto:hello@example.com',
    );
    for (const topic of topics)
      expect(screen.getByText(topic)).toBeInTheDocument();
  });

  it('leaves Zalo out until a number is set', async () => {
    setZalo('');
    await i18n.changeLanguage('en');
    renderPage();
    expect(screen.queryByText('Zalo')).toBeNull();
    expect(screen.getByText('hello@example.com')).toBeInTheDocument();
  });

  it('copies the address', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    await i18n.changeLanguage('en');
    renderPage();
    fireEvent.click(
      screen.getByRole('button', { name: 'Copy hello@example.com' }),
    );
    expect(await screen.findByText('Copied!')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('hello@example.com');
    vi.unstubAllGlobals();
  });
});
