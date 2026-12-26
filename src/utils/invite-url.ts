import { URL_PATH } from '@/utils/constants';

export function getInviteUrl(
  inviteCode: string,
  siteUrl: string = window.location.origin,
): string {
  return new URL(`${URL_PATH.JOIN}/${inviteCode}`, siteUrl).href;
}
