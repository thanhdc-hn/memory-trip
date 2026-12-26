import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import i18n, { SUPPORTED_LANGUAGES } from '@/i18n';
import { resources } from '@/i18n/resources';
import { CONTACT_EMAIL } from '@/utils/constants';

import Privacy from '.';

beforeEach(() => {
  // Newer browsers return a promise, which must not end up as effect cleanup.
  window.scrollTo = vi.fn(() => Promise.resolve()) as typeof window.scrollTo;
});

describe('Privacy page', () => {
  it.each(SUPPORTED_LANGUAGES)('shows every section in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    render(
      <StrictMode>
        <MemoryRouter>
          <Privacy />
        </MemoryRouter>
      </StrictMode>,
    );
    const { title, sections, contact } = resources[lng].privacy;
    const headings = screen.getAllByRole('heading').map((h) => h.textContent);
    expect(headings).toEqual([
      title,
      ...sections.map((s) => s.title),
      contact.title,
    ]);
    for (const item of sections.flatMap((s) => s.items))
      expect(screen.getByText(item)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: CONTACT_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${CONTACT_EMAIL}`,
    );
  });
});
