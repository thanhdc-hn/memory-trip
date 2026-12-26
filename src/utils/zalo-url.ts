/** Opens a chat with the Zalo account of this phone number. */
export const zaloUrl = (phone: string) =>
  `https://zalo.me/${phone.replace(/\D/g, '')}`;
