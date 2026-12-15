const readTokenParam = (params: string): string => (
  new URLSearchParams(params).get('token')?.trim() ?? ''
);

/**
 * 가입 인증 메일 링크의 토큰을 읽는다.
 * 프래그먼트(#token=)를 우선하고, 현재 백엔드가 보내는 쿼리(?token=)도 허용한다.
 */
export const readEmailVerificationToken = (search: string, hash: string): string => (
  readTokenParam(hash.startsWith('#') ? hash.slice(1) : hash)
  || readTokenParam(search.startsWith('?') ? search.slice(1) : search)
);

/** 주소창·히스토리에 토큰이 남지 않도록 쿼리와 프래그먼트에서 token 만 제거한다. */
export const stripEmailVerificationTokenFromUrl = (href: string): string => {
  const url = new URL(href);
  url.searchParams.delete('token');

  const fragment = new URLSearchParams(url.hash.slice(1));
  fragment.delete('token');
  url.hash = fragment.toString() ? `#${fragment}` : '';

  return `${url.pathname}${url.search}${url.hash}`;
};
