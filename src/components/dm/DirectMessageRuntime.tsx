import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { bootstrapDirectMessageRoom, deleteDirectMessage, fetchDirectMessages, sendDirectMessage } from '../../api/dm';
import { useDmSocket } from '../../hooks/useDmSocket';
import { useAuthProfileSnapshot, useAuthSession } from '../../store/authStore';
import type { DirectMessage } from '../../types/dm';
import { PRIVATE_QUERY_KEYS } from '../../utils/privateQueryKeys';
import { useViewerQueryScope } from '../../hooks/useViewerQueryScope';
import { parseError, type ParsedError } from '../../utils/errorUtils';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/skeleton';
import {
  DirectMessageArrowLeftIcon as ArrowLeftIcon,
  DirectMessageMessageCircleIcon as MessageCircleIcon,
  DirectMessageSpinnerIcon as SpinnerIcon,
  DirectMessageTrashIcon as TrashIcon,
  DirectMessageXCircleIcon as XCircleIcon,
} from './DirectMessageIcons';
import { sortDirectMessages } from './messageOrdering';

type DmRecoveryEvent =
  | { kind: 'message'; message: DirectMessage }
  | { kind: 'deleted'; messageId: number };

type DmRecoveryBuffer = {
  roomId: number;
  events: DmRecoveryEvent[];
};

const normalizeHandle = (value?: string): string | undefined => {
  if (!value) {
    return undefined;
  }

  return value.startsWith('@') ? value : `@${value}`;
};

const mergeMessage = (current: DirectMessage[], incoming: DirectMessage): DirectMessage[] => {
  let replaced = false;
  const next = current.map((message) => {
    const sameId = String(message.id) === String(incoming.id);
    const sameClientMessage = Boolean(
      incoming.clientMessageId
      && message.clientMessageId
      && incoming.clientMessageId === message.clientMessageId
      && Number(incoming.senderId) === Number(message.senderId),
    );

    if (!sameId && !sameClientMessage) {
      return message;
    }

    replaced = true;
    return {
      ...message,
      ...incoming,
      isPending: false,
    };
  });

  if (!replaced) {
    next.push(incoming);
  }

  return sortDirectMessages(next);
};

const replayRecoveryEvents = (
  current: DirectMessage[],
  events: DmRecoveryEvent[],
): DirectMessage[] => events.reduce((next, event) => {
  if (event.kind === 'deleted') {
    return next.filter((message) => Number(message.id) !== event.messageId);
  }
  return mergeMessage(next, event.message);
}, current);

const buildProfilePath = (handle?: string): string => {
  if (!handle) {
    return '/home';
  }
  return `/profile/${encodeURIComponent(handle.replace(/^@/, ''))}`;
};

export default function DirectMessageRuntime() {
  const viewerScope = useViewerQueryScope();
  const { handle } = useParams<{ handle: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { userId: currentUserId } = useAuthSession();
  const {
    userName: currentUserName,
    userHandle: currentUserHandle,
  } = useAuthProfileSnapshot();
  const [messageText, setMessageText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [inlineAccessError, setInlineAccessError] = useState<string | null>(null);
  const messageViewportRef = useRef<HTMLDivElement | null>(null);
  const recoveryBufferRef = useRef<DmRecoveryBuffer | null>(null);

  const normalizedHandle = normalizeHandle(handle);

  const bootstrapQuery = useQuery({
    queryKey: normalizedHandle ? PRIVATE_QUERY_KEYS.dmRoomBootstrap(normalizedHandle, viewerScope) : ['dmRoomBootstrap', 'missing'],
    queryFn: () => bootstrapDirectMessageRoom(normalizedHandle!),
    enabled: Boolean(normalizedHandle),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const roomId = bootstrapQuery.data?.roomId ?? null;
  const targetUser = bootstrapQuery.data?.targetUser ?? null;
  const profilePath = buildProfilePath(targetUser?.handle ?? normalizedHandle);

  useEffect(() => {
    recoveryBufferRef.current = roomId == null ? null : { roomId, events: [] };
  }, [roomId]);

  const messagesQuery = useQuery({
    queryKey: roomId ? PRIVATE_QUERY_KEYS.dmMessages(roomId, viewerScope) : ['dmMessages', 'missing'],
    queryFn: () => fetchDirectMessages(roomId!),
    enabled: roomId != null,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const messages = messagesQuery.data ?? [];

  const updateMessagesCache = (updater: (current: DirectMessage[]) => DirectMessage[]) => {
    if (roomId == null) {
      return;
    }

    const queryKey = PRIVATE_QUERY_KEYS.dmMessages(roomId, viewerScope);
    queryClient.setQueryData<DirectMessage[]>(queryKey, (current) => {
      // 기록 조회가 실패해 받아 둔 메시지가 없을 때 빈 목록을 쓰면 오류가 지워지고 '첫 메시지' 안내로 바뀐다.
      if (current === undefined && queryClient.getQueryState(queryKey)?.status === 'error') {
        return undefined;
      }
      return updater(Array.isArray(current) ? current : []);
    });
  };

  useEffect(() => {
    if (roomId == null || messagesQuery.isFetching || messagesQuery.isLoadingError) {
      return;
    }

    const recovery = recoveryBufferRef.current;
    if (!recovery || recovery.roomId !== roomId) {
      return;
    }

    queryClient.setQueryData<DirectMessage[]>(PRIVATE_QUERY_KEYS.dmMessages(roomId, viewerScope), (current) => (
      replayRecoveryEvents(Array.isArray(current) ? current : [], recovery.events)
    ));
    recoveryBufferRef.current = null;
  }, [messagesQuery.dataUpdatedAt, messagesQuery.isFetching, messagesQuery.isLoadingError, queryClient, roomId]);

  const handleDeleteMessage = useCallback(async (messageId: number | string) => {
    if (roomId == null) {
      return;
    }

    const snapshot = queryClient.getQueryData<DirectMessage[]>(PRIVATE_QUERY_KEYS.dmMessages(roomId, viewerScope));
    updateMessagesCache((current) => current.filter((m) => String(m.id) !== String(messageId)));
    try {
      await deleteDirectMessage(messageId);
    } catch (error) {
      if (snapshot) {
        queryClient.setQueryData(PRIVATE_QUERY_KEYS.dmMessages(roomId, viewerScope), snapshot);
      }
      toast.error(parseError(error).message);
    }
  }, [roomId, queryClient, updateMessagesCache]);

  const { isConnected } = useDmSocket({
    roomId: roomId ?? '',
    enabled: roomId != null && inlineAccessError == null,
    onMessageReceived: (message) => {
      if (recoveryBufferRef.current?.roomId === roomId) {
        recoveryBufferRef.current.events.push({ kind: 'message', message });
      }
      updateMessagesCache((current) => mergeMessage(current, message));
      queryClient.invalidateQueries({ queryKey: ['dm', 'inbox'] });
    },
    onMessageDeleted: (messageId) => {
      if (recoveryBufferRef.current?.roomId === roomId) {
        recoveryBufferRef.current.events.push({ kind: 'deleted', messageId });
      }
      updateMessagesCache((current) => current.filter((m) => Number(m.id) !== messageId));
      queryClient.invalidateQueries({ queryKey: ['dm', 'inbox'] });
    },
    onConnectionRestored: async () => {
      if (roomId == null) {
        return;
      }

      const previousRecovery = recoveryBufferRef.current;
      const recovery: DmRecoveryBuffer = {
        roomId,
        events: previousRecovery?.roomId === roomId ? [...previousRecovery.events] : [],
      };
      recoveryBufferRef.current = recovery;

      try {
        await Promise.all([
          queryClient.refetchQueries({
            queryKey: PRIVATE_QUERY_KEYS.dmMessages(roomId, viewerScope),
            exact: true,
            type: 'active',
          }),
          queryClient.invalidateQueries({ queryKey: ['dm', 'inbox'] }),
        ]);
      } finally {
        if (recoveryBufferRef.current !== recovery) {
          return;
        }

        updateMessagesCache((current) => replayRecoveryEvents(current, recovery.events));
        recoveryBufferRef.current = null;
      }
    },
  });

  const resolvedInlineError = useMemo<ParsedError | null>(() => {
    if (inlineAccessError) {
      return {
        type: 'PERMISSION',
        message: inlineAccessError,
        statusCode: 403,
      };
    }

    if (bootstrapQuery.error) {
      return parseError(bootstrapQuery.error);
    }

    if (messagesQuery.error) {
      return parseError(messagesQuery.error);
    }

    return null;
  }, [bootstrapQuery.error, inlineAccessError, messagesQuery.error]);

  useEffect(() => {
    // 메시지 영역 안에서만 맨 아래로 내린다. 끝 요소에 scrollIntoView를 쓰면 영역뿐 아니라 창(window)까지
    // 스크롤돼서, 낮은 화면(가로로 눕힌 폰)에서 "프로필로 돌아가기"가 sticky 상단바 뒤로 밀려 가려진다.
    const viewport = messageViewportRef.current;
    viewport?.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  const handleRetry = () => {
    setInlineAccessError(null);
    void bootstrapQuery.refetch();
    if (roomId != null) {
      void messagesQuery.refetch();
    }
  };

  const handleSendMessage = async () => {
    if (roomId == null || currentUserId == null) {
      return;
    }

    const trimmed = messageText.trim();
    if (!trimmed) {
      return;
    }

    const clientMessageId = `dm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const optimisticMessage: DirectMessage = {
      id: `pending-${clientMessageId}`,
      roomId,
      senderId: currentUserId,
      content: trimmed,
      clientMessageId,
      createdAt: new Date().toISOString(),
      isPending: true,
    };

    setMessageText('');
    setIsSending(true);
    updateMessagesCache((current) => mergeMessage(current, optimisticMessage));

    try {
      const savedMessage = await sendDirectMessage(roomId, trimmed, clientMessageId);
      updateMessagesCache((current) => mergeMessage(current, savedMessage));
    } catch (error) {
      updateMessagesCache((current) => current.filter((message) => message.clientMessageId !== clientMessageId));
      const parsed = parseError(error);
      if (parsed.type === 'PERMISSION' || parsed.type === 'NOT_FOUND') {
        setInlineAccessError(parsed.message);
      } else {
        toast.error(parsed.message);
        setMessageText(trimmed);
      }
    } finally {
      setIsSending(false);
    }
  };

  if (!normalizedHandle) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center px-4">
        <div className="rounded-2xl border border-gray-100 bg-white px-6 py-8 text-center shadow-sm dark:border-border dark:bg-card">
          <XCircleIcon className="mx-auto mb-3 h-10 w-10 text-red-600 dark:text-red-500" />
          <p className="text-base text-gray-600 dark:text-white">대화 상대 핸들이 올바르지 않습니다.</p>
        </div>
      </div>
    );
  }

  if (bootstrapQuery.isLoading || (roomId != null && messagesQuery.isLoading && !messagesQuery.data)) {
    return (
      <div className="min-h-screen bg-background px-4 py-8 transition-colors duration-200 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl space-y-4">
          <Skeleton className="h-6 w-20" />
          <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm dark:border-border dark:bg-card">
            <div className="mb-6 flex items-center gap-3">
              <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-28 max-w-full" />
                <Skeleton className="h-3 w-20 max-w-full" />
              </div>
            </div>
            <div className="space-y-3">
              <Skeleton className="h-14 w-2/3 rounded-2xl" />
              <Skeleton className="ml-auto h-14 w-1/2 rounded-2xl" />
              <Skeleton className="h-14 w-3/4 rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (resolvedInlineError) {
    const isAccessIssue = resolvedInlineError.type === 'PERMISSION' || resolvedInlineError.type === 'NOT_FOUND';

    return (
      <div className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-10">
        <div className="w-full rounded-3xl border border-gray-100 bg-white px-[min(1rem,5vw)] py-8 text-center sm:px-8 shadow-sm dark:border-border dark:bg-card">
          <XCircleIcon className="mx-auto mb-4 h-12 w-12 text-red-600 dark:text-red-500" />
          <h1 className="mb-2 break-keep text-[min(1.5rem,9vw)] font-bold leading-tight text-gray-900 dark:text-white">
            {isAccessIssue ? '메시지 대화방에 접근할 수 없습니다.' : '메시지 화면을 불러오지 못했습니다.'}
          </h1>
          <p className="mx-auto max-w-md break-keep text-body leading-7 text-gray-500 dark:text-white">
            {resolvedInlineError.message}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {!isAccessIssue && (
              <Button variant="outline" size="touch" onClick={handleRetry}>
                다시 시도
              </Button>
            )}
            <Button size="touch" className="px-3 sm:px-4" onClick={() => navigate(profilePath)}>
              프로필로 돌아가기
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const submitDisabled = isSending || messageText.trim().length === 0 || roomId == null;

  return (
    <div className="min-h-screen bg-background px-4 pb-8 pt-8 transition-colors duration-200 sm:px-6 md:pt-14 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-4">
        <button
          type="button"
          onClick={() => navigate(profilePath)}
          className="-ml-3 break-keep text-left inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-gray-500 transition-colors hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 dark:text-white dark:hover:text-gray-100 md:min-h-0"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          프로필로 돌아가기
        </button>

        <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm dark:border-border dark:bg-card">
          <div className="border-b border-gray-100 px-5 py-4 dark:border-border">
            <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex min-w-0 flex-wrap items-center gap-3 md:flex-1">
                <ProfileAvatar
                  src={targetUser?.profileImageUrl}
                  alt={targetUser?.name || '대화 상대'}
                  fallbackName={targetUser?.name || targetUser?.handle || 'DM'}
                  width={48}
                  height={48}
                  showRing
                  ringClassName="p-0.5 bg-black/5 dark:bg-white/10"
                />
                <div className="min-w-0 flex-[1_1_7rem]">
                  <div className="break-keep break-words text-base font-bold text-gray-900 dark:text-white sm:text-lg">
                    {targetUser?.name}
                  </div>
                  <div className="break-words text-sm text-gray-500 dark:text-white">
                    {targetUser?.handle}
                  </div>
                </div>
              </div>
              <div className="inline-flex max-w-full shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-full bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-500 dark:bg-secondary/40 dark:text-white">
                {isConnected ? <MessageCircleIcon className="h-3.5 w-3.5" /> : <SpinnerIcon className="h-3.5 w-3.5 animate-spin" />}
                {isConnected ? '실시간 연결됨' : '실시간 연결 중'}
              </div>
            </div>
          </div>

          <div ref={messageViewportRef} data-testid="dm-message-viewport" style={{ minHeight: '14rem' }} className="h-[52vh] overflow-y-auto bg-gray-50/80 px-[min(1rem,5vw)] py-5 dark:bg-background">
            {messages.length === 0 ? (
              <div className="flex min-h-full flex-col items-center justify-center break-keep rounded-2xl border border-dashed border-gray-200 bg-white/70 px-[min(1.5rem,5vw)] py-4 text-center dark:border-border dark:bg-secondary/20">
                <MessageCircleIcon className="mb-3 h-10 w-10 text-gray-400 dark:text-white" />
                <p className="text-lg font-semibold text-gray-700 dark:text-white">첫 메시지를 보내보세요.</p>
                <p className="mt-1 text-sm text-gray-500 dark:text-white">
                  팔로우로 연결된 사용자와만 1:1 대화를 시작할 수 있습니다.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((message) => {
                  const isMine = Number(message.senderId) === Number(currentUserId);
                  const authorName = isMine ? (currentUserName || currentUserHandle || '나') : (targetUser?.name || targetUser?.handle || '상대');

                  return (
                    <div
                      key={`${message.id}-${message.clientMessageId || 'no-client'}`}
                      className={`group flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex min-w-0 items-start gap-1 ${isMine ? 'w-full flex-wrap justify-end' : 'max-w-[80%]'}`}>
                        <div className={`min-w-0 w-fit ${isMine ? 'max-w-[max(calc(100%_-_3rem),min(100%,9rem))]' : 'max-w-full'}`}>
                          <div
                            className={`max-w-full rounded-2xl px-[min(1rem,5vw)] py-3 shadow-sm ${
                            isMine
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-gray-100 bg-white text-gray-900 dark:border-border dark:bg-secondary/40 dark:text-white'
                            } ${message.isPending ? 'opacity-70' : ''}`}
                          >
                            <div className={`mb-1 text-xs font-semibold ${isMine ? 'text-primary-foreground' : 'text-gray-500 dark:text-white'}`}>
                              {authorName}
                            </div>
                            <p className="whitespace-pre-wrap break-words text-sm leading-6">
                              {message.content}
                            </p>
                            <div className={`mt-2 text-11 ${isMine ? 'text-primary-foreground' : 'text-gray-500 dark:text-white'}`}>
                              {new Date(message.createdAt).toLocaleTimeString('ko-KR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                              {message.isPending ? ' · 전송 중' : ''}
                            </div>
                          </div>
                        </div>
                        {isMine && !message.isPending && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteMessage(message.id)}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-100 transition-opacity hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 md:opacity-0 md:group-hover:opacity-100"
                            aria-label="메시지 삭제"
                          >
                            {/* 버튼 박스는 터치 최소 44px, 눈에 보이는 원은 기존(22px)과 거의 같은 24px이다. */}
                            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-border bg-white shadow dark:bg-secondary">
                              <TrashIcon className="h-3 w-3" />
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-gray-100 px-[min(1rem,5vw)] py-4 dark:border-border">
            <div className="rounded-2xl border border-gray-200 bg-white p-[min(0.75rem,3.75vw)] shadow-sm dark:border-border dark:bg-background">
              <textarea
                value={messageText}
                onChange={(event) => setMessageText(event.target.value)}
                onFocus={(event) => {
                  const input = event.currentTarget;
                  const rect = input.getBoundingClientRect();
                  for (const nav of document.querySelectorAll('nav[aria-label="하단 탭바"]')) {
                    const bar = nav.getBoundingClientRect();
                    if (bar.height > 0 && bar.width > 0
                      && rect.bottom > bar.top && rect.top < bar.bottom
                      && rect.right > bar.left && rect.left < bar.right) {
                      input.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
                      break;
                    }
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder="메시지를 입력하세요"
                className="min-h-[72px] w-full resize-none border-0 bg-transparent text-sm leading-6 text-gray-900 outline-none placeholder:text-gray-400 dark:text-white dark:placeholder:text-gray-400"
              />
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <p className="break-keep text-xs leading-5 text-gray-500 dark:text-white">
                  Enter로 전송, Shift+Enter로 줄바꿈
                </p>
                <Button
                  onClick={() => void handleSendMessage()}
                  disabled={submitDisabled}
                  className="w-full shrink-0 justify-center gap-1 whitespace-normal text-center has-[>svg]:px-2 sm:w-auto sm:gap-2 sm:has-[>svg]:px-3 sm:whitespace-nowrap"
                >
                  {isSending ? <SpinnerIcon className="h-4 w-4 animate-spin" /> : <MessageCircleIcon className="h-4 w-4" />}
                  메시지 보내기
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
