import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildSocialLoginUrl,
  checkSignUpHandleAvailability,
  confirmEmailVerification,
  confirmOAuthEmailChallenge,
  EmailNotVerifiedError,
  getSocialLoginUrl,
  getOAuthEmailChallenge,
  loginUser,
  confirmPasswordReset,
  consumeOAuth2State,
  resendEmailVerification,
  resendOAuthEmailChallenge,
  resolveOAuthLoginBaseUrl,
  requestPasswordReset,
  submitOAuthEmailChallengeEmail,
  SignUpSubmissionError,
  signupUser,
} from './authPublic';

test('loginUser는 공개 로그인 경로 응답을 정규화한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: true,
    data: {
      id: '15',
      name: 'Slugger',
      role: 'ROLE_USER',
      handle: 'slugger',
      cheerPoints: '7',
    },
  }), {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));

  const response = await loginUser({
    email: 'slugger@example.com',
    password: 'Test1234!Abc',
  });

  assert.deepEqual(response, {
    success: true,
    message: null,
    data: {
      id: 15,
      name: 'Slugger',
      role: 'ROLE_USER',
      handle: 'slugger',
      cheerPoints: 7,
    },
  });
});

test('loginUser는 느린 인증 처리를 위해 로그인 전용 타임아웃을 사용한다', async (t) => {
  const timeoutDelays: number[] = [];
  const timeoutController = new AbortController();

  t.mock.method(AbortSignal, 'timeout', (timeout: number) => {
    timeoutDelays.push(Number(timeout));
    return timeoutController.signal;
  });

  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: true,
    data: {
      id: '15',
      name: 'Slugger',
      role: 'ROLE_USER',
    },
  }), {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));

  await loginUser({
    email: 'slugger@example.com',
    password: 'Test1234!Abc',
  });

  assert.equal(timeoutDelays[0], 20_000);
});

test('signupUser는 공개 정책 조회 뒤 회원가입 요청을 보낸다', async (t) => {
  const urls: string[] = [];
  const bodies: string[] = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    urls.push(url);

    if (url.includes('/auth/policies/required')) {
      return new Response(JSON.stringify({
        success: true,
        data: {
          policies: [
            { policyType: 'TERMS', version: '2026-02-26', required: true },
            { policyType: 'PRIVACY', version: '2026-02-26', required: true },
          ],
        },
      }), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    }

    bodies.push(String(init?.body ?? ''));
    return new Response(JSON.stringify({
      success: true,
      message: '회원가입이 완료되었습니다.',
    }), {
      headers: { 'content-type': 'application/json' },
      status: 201,
    });
  });

  const response = await signupUser({
    name: '테스트유저',
    handle: '@tester',
    email: 'tester@example.com',
    password: 'Test1234!Abc',
    confirmPassword: 'Test1234!Abc',
    favoriteTeam: 'LG 트윈스',
  });

  assert.equal(response.success, true);
  assert.ok(urls.some((url) => /\/api\/auth\/policies\/required$/.test(url)));
  assert.ok(urls.some((url) => /\/api\/auth\/signup$/.test(url)));
  assert.ok(bodies.some((body) => body.includes('"policyType":"TERMS"')));
  assert.ok(bodies.some((body) => body.includes('"policyType":"PRIVACY"')));
});

test('checkSignUpHandleAvailability는 성공 응답의 handle 사용 가능 결과를 반환한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    success: true,
    data: {
      available: true,
      normalized: '@slugger',
    },
  }), {
    headers: { 'content-type': 'application/json' },
    status: 200,
  }));

  const response = await checkSignUpHandleAvailability('@Slugger');

  assert.deepEqual(response, {
    available: true,
    normalized: '@slugger',
  });
});

// [Security Fix - Critical #3] /auth/check-email 엔드포인트 제거에 따라 관련 단위 테스트 제거.
// 이메일 중복 여부는 signupUser 요청의 DUPLICATE_EMAIL 응답 경로로만 검증된다.

test('signupUser는 최종 handle 충돌을 SignUpSubmissionError로 변환한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    if (url.includes('/auth/policies/required')) {
      return new Response(JSON.stringify({
        success: true,
        data: {
          policies: [
            { policyType: 'TERMS', version: '2026-02-26', required: true },
            { policyType: 'PRIVACY', version: '2026-02-26', required: true },
          ],
        },
      }), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    }

    return new Response(JSON.stringify({
      success: false,
      code: 'HANDLE_UNAVAILABLE',
      message: '이미 사용 중인 아이디(@handle)입니다.',
      data: {
        handle: '@slugger',
      },
    }), {
      headers: { 'content-type': 'application/json' },
      status: 409,
    });
  });

  try {
    await signupUser({
      name: '테스트유저',
      handle: '@Slugger',
      email: 'tester@example.com',
      password: 'Test1234!Abc',
      confirmPassword: 'Test1234!Abc',
      favoriteTeam: 'LG 트윈스',
    });
    assert.fail('expected signupUser to throw');
  } catch (error) {
    assert.ok(error instanceof SignUpSubmissionError);
    assert.equal(error.field, 'handle');
    assert.equal(error.normalized, '@slugger');
    assert.equal(error.message, '이미 사용 중인 아이디(@handle)입니다.');
  }
});

test('signupUser는 최종 email 충돌을 SignUpSubmissionError로 변환한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    if (url.includes('/auth/policies/required')) {
      return new Response(JSON.stringify({
        success: true,
        data: {
          policies: [
            { policyType: 'TERMS', version: '2026-02-26', required: true },
            { policyType: 'PRIVACY', version: '2026-02-26', required: true },
          ],
        },
      }), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    }

    return new Response(JSON.stringify({
      success: false,
      code: 'DUPLICATE_EMAIL',
      message: '이미 사용 중인 이메일입니다.',
      data: {
        email: 'taken@example.com',
      },
    }), {
      headers: { 'content-type': 'application/json' },
      status: 409,
    });
  });

  try {
    await signupUser({
      name: '테스트유저',
      handle: '@tester',
      email: 'Taken@Example.com',
      password: 'Test1234!Abc',
      confirmPassword: 'Test1234!Abc',
      favoriteTeam: 'LG 트윈스',
    });
    assert.fail('expected signupUser to throw');
  } catch (error) {
    assert.ok(error instanceof SignUpSubmissionError);
    assert.equal(error.field, 'email');
    assert.equal(error.normalized, 'taken@example.com');
    assert.equal(error.message, '이미 사용 중인 이메일입니다.');
  }
});

test('requestPasswordReset는 redirect를 포함한 공개 reset request 경로를 호출한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;

    return new Response(JSON.stringify({
      success: true,
      message: '비밀번호 재설정 메일을 전송했습니다.',
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await requestPasswordReset('reset-user@example.com', '/mypage');

  assert.equal(response.success, true);
  assert.match(requestUrl, /\/api\/auth\/password\/reset\/request$/);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(
    requestInit?.body,
    JSON.stringify({ email: 'reset-user@example.com', redirect: '/mypage' }),
  );
});

test('confirmPasswordReset는 공개 reset confirm 경로를 호출한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;

    return new Response(JSON.stringify({
      success: true,
      message: '비밀번호가 변경되었습니다.',
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await confirmPasswordReset('reset-token', 'Reset1234!Ab', 'Reset1234!Ab');

  assert.equal(response.success, true);
  assert.match(requestUrl, /\/api\/auth\/password\/reset\/confirm$/);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(
    requestInit?.body,
    JSON.stringify({
      token: 'reset-token',
      newPassword: 'Reset1234!Ab',
      confirmPassword: 'Reset1234!Ab',
    }),
  );
});

test('consumeOAuth2State는 공개 oauth state consume 경로를 호출한다', async (t) => {
  let requestUrl = '';

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

    return new Response(JSON.stringify({
      email: 'oauth@example.com',
      name: 'OAuth User',
      role: 'ROLE_USER',
      profileImageUrl: null,
      favoriteTeam: null,
      handle: null,
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await consumeOAuth2State('oauth-state-id');

  assert.equal(requestUrl.endsWith('/api/auth/oauth2/state/oauth-state-id'), true);
  assert.equal(response.email, 'oauth@example.com');
  assert.equal(response.name, 'OAuth User');
});

test('getSocialLoginUrl는 provider와 link params를 유지한다', () => {
  const url = getSocialLoginUrl('google', { mode: 'link', linkToken: 'test-link-token' });
  assert.equal(url.includes('/oauth2/authorization/google'), true);
  assert.equal(url.includes('mode=link'), true);
  assert.equal(url.includes('linkToken=test-link-token'), true);
});

test('resolveOAuthLoginBaseUrl는 운영 VITE_API_BASE_URL에서 /api를 제거한 backend origin을 사용한다', () => {
  assert.equal(
    resolveOAuthLoginBaseUrl('https://api.begabaseball.xyz/api', 'http://localhost:8080'),
    'https://api.begabaseball.xyz',
  );
  assert.equal(
    resolveOAuthLoginBaseUrl('https://api.begabaseball.xyz', 'http://localhost:8080'),
    'https://api.begabaseball.xyz',
  );
});

test('resolveOAuthLoginBaseUrl는 로컬 상대 API base에서는 direct backend fallback을 유지한다', () => {
  assert.equal(
    resolveOAuthLoginBaseUrl('/api', 'http://localhost:8080'),
    'http://localhost:8080',
  );
});

test('resolveOAuthLoginBaseUrl는 배포 공개 호스트에서 loopback OAuth fallback 대신 API origin을 추론한다', () => {
  assert.equal(
    resolveOAuthLoginBaseUrl('/api', 'http://localhost:8080', 'https://www.begabaseball.xyz'),
    'https://api.begabaseball.xyz',
  );
});

test('buildSocialLoginUrl는 운영 backend origin으로 소셜 로그인 URL을 만든다', () => {
  const url = buildSocialLoginUrl('naver', undefined, 'https://api.begabaseball.xyz');
  assert.equal(url, 'https://api.begabaseball.xyz/oauth2/authorization/naver');
});

test('getOAuthEmailChallenge는 최종 상태 DTO를 공개 GET으로 조회한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;

    return new Response(JSON.stringify({
      success: true,
      data: {
        challengeId: 'challenge-id',
        status: 'EMAIL_SENT',
        maskedEmail: 'u***@example.com',
        expiresAt: '2026-08-08T18:30:00',
      },
    }), {
      headers: { 'content-type': 'application/json' },
      status: 200,
    });
  });

  const response = await getOAuthEmailChallenge('challenge-id');

  assert.match(requestUrl, /\/api\/auth\/oauth2\/email-challenge\/challenge-id$/);
  assert.equal(requestInit?.method, 'GET');
  assert.deepEqual(response, {
    challengeId: 'challenge-id',
    status: 'EMAIL_SENT',
    maskedEmail: 'u***@example.com',
    expiresAt: '2026-08-08T18:30:00',
  });
});

test('submitOAuthEmailChallengeEmail은 이메일을 POST body로만 전송한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;
    return new Response(JSON.stringify({
      success: true,
      data: { challengeId: 'challenge-id', status: 'EMAIL_SENT' },
    }), { headers: { 'content-type': 'application/json' }, status: 200 });
  });

  const response = await submitOAuthEmailChallengeEmail('challenge-id', 'fan@example.com');

  assert.match(requestUrl, /\/api\/auth\/oauth2\/email-challenge\/challenge-id\/email$/);
  assert.equal(requestUrl.includes('fan%40example.com'), false);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(requestInit?.body, JSON.stringify({ email: 'fan@example.com' }));
  assert.equal(response.status, 'EMAIL_SENT');
});

test('resendOAuthEmailChallenge는 공개 resend 경로를 POST로 호출한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;
    return new Response(JSON.stringify({
      success: true,
      data: { challengeId: 'challenge-id', status: 'EMAIL_SENT' },
    }), { headers: { 'content-type': 'application/json' }, status: 200 });
  });

  const response = await resendOAuthEmailChallenge('challenge-id');

  assert.match(requestUrl, /\/api\/auth\/oauth2\/email-challenge\/challenge-id\/resend$/);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(response.status, 'EMAIL_SENT');
});

test('confirmOAuthEmailChallenge는 토큰을 URL이 아닌 POST body로만 전송한다', async (t) => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    requestUrl = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    requestInit = init;
    return new Response(JSON.stringify({
      success: true,
      data: { confirmed: true, userId: 27 },
    }), { headers: { 'content-type': 'application/json' }, status: 200 });
  });

  const response = await confirmOAuthEmailChallenge('secret-confirm-token');

  assert.match(requestUrl, /\/api\/auth\/oauth2\/email-challenge\/confirm$/);
  assert.equal(requestUrl.includes('secret-confirm-token'), false);
  assert.equal(requestInit?.method, 'POST');
  assert.equal(requestInit?.body, JSON.stringify({ token: 'secret-confirm-token' }));
  assert.deepEqual(response, { confirmed: true, userId: 27 });
});

const jsonResponse = (body: unknown, status: number) => new Response(JSON.stringify(body), {
  headers: { 'content-type': 'application/json' },
  status,
});

test('loginUser는 403 EMAIL_NOT_VERIFIED를 서버가 알려 준 이메일을 담은 전용 오류로 던진다', async (t) => {
  // 백엔드 EmailNotVerifiedException: code=EMAIL_NOT_VERIFIED, data={email, emailVerificationRequired:true}
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({
    success: false,
    code: 'EMAIL_NOT_VERIFIED',
    message: '이메일 인증이 필요합니다. 가입 시 받은 인증 메일의 링크를 열어주세요.',
    data: { email: 'server@example.com', emailVerificationRequired: true },
  }, 403));

  await assert.rejects(
    loginUser({ email: 'typed@example.com', password: 'Test1234!Abc' }),
    (error: unknown) => {
      assert.ok(error instanceof EmailNotVerifiedError);
      assert.equal(error.email, 'server@example.com');
      assert.equal(error.code, 'EMAIL_NOT_VERIFIED');
      assert.match(error.message, /이메일 인증이 필요합니다/);
      return true;
    },
  );
});

test('loginUser는 403 EMAIL_NOT_VERIFIED 본문에 이메일이 없으면 입력한 이메일을 쓴다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({
    success: false,
    code: 'EMAIL_NOT_VERIFIED',
    message: '이메일 인증이 필요합니다.',
  }, 403));

  await assert.rejects(
    loginUser({ email: '  typed@example.com ', password: 'Test1234!Abc' }),
    (error: unknown) => {
      assert.ok(error instanceof EmailNotVerifiedError);
      assert.equal(error.email, 'typed@example.com');
      return true;
    },
  );
});

test('loginUser는 EMAIL_NOT_VERIFIED가 아닌 403은 전용 오류가 아닌 일반 오류로 던진다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({
    success: false,
    code: 'ACCOUNT_LOCKED',
    message: '계정이 잠겨 있습니다.',
  }, 403));

  await assert.rejects(
    loginUser({ email: 'locked@example.com', password: 'Test1234!Abc' }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.ok(!(error instanceof EmailNotVerifiedError));
      assert.equal((error as Error).message, '계정이 잠겨 있습니다.');
      return true;
    },
  );
});

test('loginUser는 비밀번호가 틀리면(401) 기존 문구를 그대로 쓴다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({
    success: false,
    code: 'INVALID_CREDENTIALS',
    message: '이메일 또는 비밀번호가 올바르지 않습니다.',
  }, 401));

  await assert.rejects(
    loginUser({ email: 'a@example.com', password: 'wrong' }),
    { message: '이메일 또는 비밀번호가 일치하지 않습니다.' },
  );
});

test('confirmEmailVerification은 토큰을 JSON 본문으로 보내고 인증된 이메일을 돌려준다', async (t) => {
  const calls: Array<{ url: string; body: unknown; method: string | undefined }> = [];
  t.mock.method(globalThis, 'fetch', async (input: unknown, init?: RequestInit) => {
    calls.push({
      url: String(input),
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
      method: init?.method,
    });
    return jsonResponse({
      success: true,
      message: '이메일 인증이 완료되었습니다. 로그인해주세요.',
      data: { verified: true, email: 'user@example.com' },
    }, 200);
  });

  const result = await confirmEmailVerification('token+with&chars');

  assert.deepEqual(result, { verified: true, email: 'user@example.com' });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/auth\/email-verification\/confirm$/);
  assert.equal(calls[0].method, 'POST');
  // 토큰은 URL 이 아니라 본문으로만 간다(서버 로그·Referer 에 남지 않게).
  assert.deepEqual(calls[0].body, { token: 'token+with&chars' });
  assert.doesNotMatch(calls[0].url, /token/);
});

test('confirmEmailVerification은 서버 오류 코드를 그대로 전파해 화면이 단계를 구분하게 한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({
    success: false,
    code: 'EMAIL_VERIFICATION_TOKEN_EXPIRED',
    message: '인증 링크가 만료되었습니다.',
  }, 400));

  const { parseError } = await import('../utils/errorUtils');
  await assert.rejects(
    confirmEmailVerification('expired-token'),
    (error: unknown) => {
      const parsed = parseError(error);
      assert.equal(parsed.statusCode, 400);
      assert.equal(parsed.responseCode, 'EMAIL_VERIFICATION_TOKEN_EXPIRED');
      return true;
    },
  );
});

test('confirmEmailVerification은 인증 성공 응답이 아니면 오류로 본다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({ success: true, data: {} }, 200));

  await assert.rejects(confirmEmailVerification('t'), /응답을 확인할 수 없습니다/);
});

test('resendEmailVerification은 이메일을 다듬어 보내고 서버 메시지를 돌려준다', async (t) => {
  const bodies: unknown[] = [];
  t.mock.method(globalThis, 'fetch', async (_input: unknown, init?: RequestInit) => {
    bodies.push(typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body);
    return jsonResponse({
      success: true,
      message: '입력한 이메일로 인증이 필요한 계정이 있다면 인증 메일을 다시 보냈습니다.',
      data: null,
    }, 200);
  });

  const message = await resendEmailVerification('  user@example.com ');

  assert.deepEqual(bodies, [{ email: 'user@example.com' }]);
  assert.match(message, /인증 메일을 다시 보냈습니다/);
});

test('resendEmailVerification은 429를 그대로 전파한다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => jsonResponse({
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: '요청이 너무 많습니다.',
  }, 429));

  const { parseError } = await import('../utils/errorUtils');
  await assert.rejects(
    resendEmailVerification('user@example.com'),
    (error: unknown) => parseError(error).statusCode === 429,
  );
});
