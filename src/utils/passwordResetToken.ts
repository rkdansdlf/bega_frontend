export const readPasswordResetToken = (search: string, hash: string): string => {
  const fragmentToken = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash).get('token');
  const queryToken = new URLSearchParams(search).get('token');
  return fragmentToken || queryToken || '';
};

export const stripPasswordResetTokenFromUrl = (href: string): string => {
  const url = new URL(href);
  url.searchParams.delete('token');

  const fragment = new URLSearchParams(url.hash.slice(1));
  fragment.delete('token');
  url.hash = fragment.toString() ? `#${fragment}` : '';

  return `${url.pathname}${url.search}${url.hash}`;
};
