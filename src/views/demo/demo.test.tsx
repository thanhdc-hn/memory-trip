import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MemoryRouter } from 'react-router-dom';

import i18n, { SUPPORTED_LANGUAGES } from '@/i18n';
import { resources } from '@/i18n/resources';
import { supabase } from '@/lib/supabase';

import Demo from '.';

const renderDemo = () =>
  render(
    <MemoryRouter>
      <Demo />
    </MemoryRouter>,
  );

const fetchSpy = vi.fn(() => Promise.reject(new Error('no network')));

beforeEach(() => {
  window.scrollTo = vi.fn();
  vi.stubGlobal('fetch', fetchSpy);
  vi.spyOn(supabase, 'from');
  vi.spyOn(supabase, 'rpc');
});

afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(supabase.from).not.toHaveBeenCalled();
  expect(supabase.rpc).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Demo page', () => {
  it.each(SUPPORTED_LANGUAGES)('shows every memory in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    renderDemo();
    const { posts, notice } = resources[lng].demo;
    expect(screen.getByText(notice)).toBeInTheDocument();
    for (const { caption } of Object.values(posts))
      expect(screen.getByText(caption)).toBeInTheDocument();
  });

  it('opens comments without a form to add one', async () => {
    await i18n.changeLanguage('en');
    renderDemo();
    const { goodbye } = resources.en.demo.posts;
    fireEvent.click(screen.getAllByRole('button', { name: /comment/i })[0]);
    for (const body of goodbye.comments)
      expect(await screen.findByText(body)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('counts a heart on this page only', async () => {
    await i18n.changeLanguage('en');
    renderDemo();
    fireEvent.click(screen.getAllByRole('button', { name: '5' })[0]);
    expect(await screen.findByRole('button', { name: '6' })).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('button', { name: '6' })).toBeVisible();
  });

  it('has a text for every comment', () => {
    for (const lng of SUPPORTED_LANGUAGES)
      expect(
        Object.values(resources[lng].demo.posts).map((p) => p.comments.length),
      ).toEqual([3, 2, 2, 3, 1, 0, 2, 1, 1, 2]);
  });
});
