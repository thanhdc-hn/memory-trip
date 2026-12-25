import { fireEvent, screen } from '@testing-library/react';

/** Opens the wheel behind a settings button, moves it and confirms. */
export function pickOnWheel(current: RegExp, steps: number) {
  fireEvent.click(screen.getByRole('button', { name: current }));
  const key = steps > 0 ? 'ArrowRight' : 'ArrowLeft';
  for (let i = 0; i < Math.abs(steps); i++)
    fireEvent.keyDown(screen.getByRole('listbox'), { key });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
}
