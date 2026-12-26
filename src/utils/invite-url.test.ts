import { describe, expect, it } from 'vitest';

import { getInviteUrl } from '@/utils/invite-url';

describe('getInviteUrl', () => {
  it('uses the current site by default', () => {
    expect(getInviteUrl('da-lat')).toBe(
      `${window.location.origin}/join/da-lat`,
    );
  });

  it.each(['https://trip.example', 'https://trip.example/'])(
    'points to the public site when given %s',
    (siteUrl) => {
      expect(getInviteUrl('da-lat', siteUrl)).toBe(
        'https://trip.example/join/da-lat',
      );
    },
  );
});
