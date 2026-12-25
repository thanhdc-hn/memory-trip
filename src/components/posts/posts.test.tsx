import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CreatePostForm } from '@/components/posts/CreatePostForm';
import { useOutboxStore } from '@/features/outbox/outbox-store';
import i18n from '@/i18n';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/features/posts/utils/compressImage', () => ({
  compressImage: async (file: File) => file,
}));

const add = vi.fn(async (_items: any[]) => {});
const onSuccess = vi.fn();

function renderForm(remaining?: number) {
  return render(
    <CreatePostForm teamId="t1" onSuccess={onSuccess} remaining={remaining} />,
  );
}

const photo = (name: string) => new File([name], name, { type: 'image/jpeg' });
const pick = (...files: File[]) =>
  fireEvent.change(screen.getByTestId('gallery-input'), { target: { files } });
const caption = () =>
  screen.getByPlaceholderText(i18n.t('posts:captionPlaceholder'));
const type = (value: string) =>
  fireEvent.change(caption(), { target: { value } });

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  add.mockClear();
  onSuccess.mockClear();
  useOutboxStore.setState({ add });
});

afterEach(() => localStorage.clear());

describe('Posts localization', () => {
  it.each(['vi', 'en'])('renders create form in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    renderForm();
    expect(screen.getByText(i18n.t('posts:submit'))).toBeInTheDocument();
    expect(caption()).toBeInTheDocument();
  });
});

describe('CreatePostForm', () => {
  beforeEach(() => i18n.changeLanguage('en'));

  it('queues one memory per photo, each with its own caption', async () => {
    renderForm();
    type('typed first');
    pick(photo('1.jpg'), photo('2.jpg'));
    // Text typed before picking stays with the first photo.
    expect(caption()).toHaveValue('typed first');

    fireEvent.click(screen.getByRole('button', { name: 'Select photo 2' }));
    expect(caption()).toHaveValue('');
    type('second');
    fireEvent.change(screen.getByLabelText('Location'), {
      target: { value: ' Hội An ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post 2 memories' }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    // Reversed, so the first photo ends up on top of the timeline.
    expect(add.mock.calls[0][0]).toMatchObject([
      { caption: 'second', location: 'Hội An', team_id: 't1' },
      { caption: 'typed first', location: 'Hội An', team_id: 't1' },
    ]);
  });

  it('queues a text-only memory', async () => {
    renderForm();
    type('  just words ');
    fireEvent.click(screen.getByRole('button', { name: 'Post Memory' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(add.mock.calls[0][0]).toMatchObject([
      { caption: 'just words', image: null },
    ]);
  });

  it('accepts only as many photos as the trip has room for', () => {
    renderForm(1);
    pick(photo('1.jpg'), photo('2.jpg'));
    expect(screen.getByRole('alert')).toHaveTextContent('up to 1 photos');
    expect(screen.queryByRole('button', { name: 'Select photo 2' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add photos' })).toBeNull();
  });
});
