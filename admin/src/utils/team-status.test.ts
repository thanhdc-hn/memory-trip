import dayjs from 'dayjs';
import { expect, it } from 'vitest';

import { getTeamStatus } from './team-status';

const past = dayjs().subtract(1, 'minute').toISOString();
const future = dayjs().add(7, 'day').toISOString();

it.each([
  ['Active', null, false],
  ['Active', future, false],
  ['Locked', null, true],
  ['Locked', future, true],
  ['Closed', past, false],
  ['Closed', past, true],
])('is %s with close_at %s and is_locked %s', (status, close_at, is_locked) => {
  expect(getTeamStatus({ close_at, is_locked })).toBe(status);
});
