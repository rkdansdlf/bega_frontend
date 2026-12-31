import { lazy, Suspense, useEffect, type ChangeEvent, type FormEvent, type MutableRefObject } from 'react';

import {
  MateAlertCircleIcon,
  MateInfoIcon,
  MateUsersIcon,
  MateWifiIcon,
  MateWifiOffIcon,
} from '../icons/MateFlowIcons';
import { Alert, AlertDescription } from '../ui/alert';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Skeleton } from '../ui/skeleton';
import { type ChatMessage } from '../../types/mate';
import { cn } from '../../lib/utils';
import {
  mateSectionCardClass,
  mateSubtlePanelClass,
} from '../../utils/mateFlowUi';

const MateChatComposerPanel = lazy(() => import('./MateChatComposerPanel'));

type GroupedMessages = {
  date: string;
  messages: ChatMessage[];
};

type MateChatConversationPanelProps = {
  currentUserId: number;
  isHost: boolean;
  isConnected: boolean;
  groupedMessages: GroupedMessages[];
  chatLoadError: string | null;
  hasOlderMessages: boolean;
  isLoadingOlderMessages: boolean;
  messageText: string;
  imagePreviewUrl: string | null;
  isUploadingImage: boolean;
  fileInputRef: MutableRefObject<HTMLInputElement | null>;
  scrollAreaRef: MutableRefObject<HTMLDivElement | null>;
  onMessageTextChange: (value: string) => void;
  onImageSelect: (event: ChangeEvent<HTMLInputElement>) => void;
  onOpenImagePicker: () => void;
  onCancelImageSelection: () => void;
  onSubmit: (event: FormEvent) => void;
  onRefetchMessages: () => void;
  onLoadOlderMessages: () => void;
  formatMessageTime: (dateString: string) => string;
  visualQaComposerPhase?: 'fallback' | 'runtime';
};

function ChatEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className={`${mateSubtlePanelClass} flex min-h-60 flex-col items-center justify-center px-6 py-10 text-center`}>
      <div className="rounded-md border border-border bg-muted/40 p-3">
        <MateUsersIcon className="h-8 w-8 text-gray-400 dark:text-white" />
      </div>
      <p className="mt-4 text-base font-semibold text-gray-900 dark:text-white">{title}</p>
      <p className="mt-2 max-w-md text-body leading-6 text-gray-500 dark:text-white">{description}</p>
    </div>
  );
}

function SectionDivider({ className = '' }: { className?: string }) {
  return <div className={`h-px w-full bg-gray-200 dark:bg-border ${className}`} aria-hidden="true" />;
}

export default function MateChatConversationPanel({
  currentUserId,
  isHost,
  isConnected,
  groupedMessages,
  chatLoadError,
  hasOlderMessages,
  isLoadingOlderMessages,
  messageText,
  imagePreviewUrl,
  isUploadingImage,
  fileInputRef,
  scrollAreaRef,
  onMessageTextChange,
  onImageSelect,
  onOpenImagePicker,
  onCancelImageSelection,
  onSubmit,
  onRefetchMessages,
  onLoadOlderMessages,
  formatMessageTime,
  visualQaComposerPhase,
}: MateChatConversationPanelProps) {
  // 입장 시 최신 메시지가 보이도록 대화 영역을 맨 아래로 맞추고,
  // 모바일에서는 길게 늘어선 상단 요약을 건너뛰어 대화 카드가 화면에 오게 한다.
  useEffect(() => {
    const scrollArea = scrollAreaRef.current;
    if (!scrollArea) return;
    scrollArea.scrollTop = scrollArea.scrollHeight;
    if (typeof window === 'undefined' || window.scrollY > 80) return;
    if (!window.matchMedia?.('(max-width: 1023px)').matches) return;
    scrollArea.closest('[data-testid="mate-chat-shell"]')?.scrollIntoView({ block: 'end' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const composerPhase = import.meta.env?.PROD === true
    ? 'runtime'
    : visualQaComposerPhase ?? 'runtime';
  const composerFallback = (
    <div
      data-testid="mate-chat-composer-fallback"
      role="status"
      aria-busy="true"
      aria-label="메시지 작성 도구 준비 중"
    >
      <Card className={`p-3 sm:p-4 ${mateSectionCardClass}`}>
        <div className="flex items-end gap-2">
          <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
          <Skeleton className="h-10 min-w-0 flex-1 rounded-md" />
          <Skeleton className="h-10 w-16 shrink-0 rounded-md" />
        </div>
      </Card>
      <Card className={`mt-4 p-4 ${mateSectionCardClass}`}>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-5/6" />
        <Skeleton className="mt-2 h-4 w-4/6" />
      </Card>
    </div>
  );

  return (
    <div
      className="mate-chat-column min-w-0 max-w-full overflow-x-clip break-keep"
      data-testid="mate-chat-conversation-panel"
    >
      {chatLoadError && (
        <Alert className="mt-4 min-w-0 border-amber-200 bg-amber-50 px-[12px] py-[12px] dark:border-amber-900 dark:bg-amber-950/20 sm:px-4 sm:py-3">
          <MateAlertCircleIcon className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <AlertDescription className="flex min-w-0 flex-wrap items-center justify-between gap-[8px] text-amber-800 [overflow-wrap:anywhere] dark:text-amber-200 sm:gap-2">
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{chatLoadError}</span>
            <Button
              variant="outline"
              size="sm"
              className="h-auto min-h-[44px] min-w-[44px] max-w-full whitespace-normal border-amber-300 px-[12px] py-2 text-amber-800 [overflow-wrap:anywhere] hover:bg-amber-100 dark:border-amber-900 dark:text-amber-200 dark:hover:bg-amber-950/40 sm:min-h-[44px]"
              onClick={onRefetchMessages}
              data-testid="mate-chat-retry"
            >
              다시 시도
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <Card className={`mt-4 min-w-0 max-w-full flex-1 mate-dock-anchor overflow-hidden p-[12px] sm:p-4 ${mateSectionCardClass}`} data-testid="mate-chat-shell">
        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-[12px] sm:gap-3">
          <div className="min-w-0 flex-1 basis-[min(100%,9rem)]">
            <p className="break-words text-body font-semibold text-gray-500 [overflow-wrap:anywhere] dark:text-white">
              대화
            </p>
            <h2 className="mt-2 min-w-0 break-keep text-lg font-black text-gray-900 [overflow-wrap:anywhere] dark:text-white">대화 기록</h2>
            <p className="mt-1 min-w-0 break-keep text-body text-gray-600 [overflow-wrap:anywhere] dark:text-white">
              만날 시간과 장소, 티켓 전달 방법을 정해보세요.
            </p>
          </div>
          <span
            className={cn(
              'inline-flex max-w-full shrink-0 items-center rounded-md border border-border bg-card px-[8px] py-[4px] text-body font-semibold text-foreground [overflow-wrap:anywhere] sm:px-2.5 sm:py-1',
            )}
          >
            {isConnected ? (
              <>
                <MateWifiIcon className="mr-1.5 h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                실시간 연결
              </>
            ) : (
              <>
                <MateWifiOffIcon className="mr-1.5 h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                재연결 중
              </>
            )}
          </span>
        </div>

        <div ref={scrollAreaRef} className="mate-chat-scroll min-h-[360px] min-w-0 max-w-full flex-1 overflow-y-auto pr-[8px] sm:min-h-[420px] sm:pr-4">
          {hasOlderMessages && (
            <div className="mb-4 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                disabled={isLoadingOlderMessages}
                onClick={onLoadOlderMessages}
                className="border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-border dark:text-white dark:hover:bg-input/50"
                data-testid="mate-chat-load-older"
              >
                {isLoadingOlderMessages ? '이전 메시지 불러오는 중…' : '이전 메시지 불러오기'}
              </Button>
            </div>
          )}
          {groupedMessages.length === 0 ? (
            <ChatEmptyState
              title="아직 대화가 시작되지 않았습니다"
              description={
                isHost
                  ? '승인된 참여자에게 먼저 인사를 건네고, 만날 시간과 장소를 선점하세요.'
                  : '호스트에게 인사하고, 경기장 도착 동선과 체크인 준비를 먼저 맞춰두세요.'
              }
            />
          ) : (
            <div className="space-y-6">
              {groupedMessages.map((group) => (
                <div key={group.date}>
                  <div className="mb-4 flex items-center gap-4">
                    <SectionDivider className="flex-1" />
                    <span className="rounded-md border border-border bg-card px-2.5 py-0.5 text-body tabular-nums text-muted-foreground">
                      {group.date}
                    </span>
                    <SectionDivider className="flex-1" />
                  </div>

                  <div className="space-y-3">
                    {group.messages.map((message) => {
                      const isMyMessage = Number(message.senderId) === Number(currentUserId);
                      return (
                        <div
                          key={message.id}
                          className={cn('flex min-w-0 w-full', isMyMessage ? 'justify-end' : 'justify-start')}
                        >
                          <div
                            className={cn(
                              'flex min-w-0 max-w-[84%] flex-col sm:max-w-[78%]',
                              isMyMessage ? 'items-end' : 'items-start',
                            )}
                          >
                            {!isMyMessage && (
                              <span className="mb-1 text-body text-gray-600 dark:text-white">
                                {message.senderName}
                              </span>
                            )}
                            <div
                              className={cn(
                                'min-w-0 max-w-full rounded-3xl px-[min(1rem,5vw)] py-3 shadow-sm',
                                isMyMessage
                                  ? 'bg-primary text-white'
                                  : 'border border-gray-200/80 bg-gray-100 text-gray-900 dark:border-border/70 dark:bg-secondary/80 dark:text-white',
                              )}
                            >
                              {message.imageUrl && (
                                <div className="mb-2 -mx-1 -mt-1 overflow-hidden rounded-2xl border border-black/5 bg-white/20 dark:border-white/10">
                                  <img
                                    src={message.imageUrl}
                                    alt="채팅 첨부 이미지"
                                    className="h-auto w-full max-w-[240px] rounded-xl object-cover"
                                    loading="lazy"
                                    onError={(event) => {
                                      event.currentTarget.hidden = true;
                                      event.currentTarget.nextElementSibling?.removeAttribute('hidden');
                                    }}
                                  />
                                  <span
                                    hidden
                                    className="w-full max-w-[240px] items-center [&:not([hidden])]:flex justify-center rounded-xl p-[min(1rem,5vw)] text-center text-body [overflow-wrap:anywhere]"
                                    data-testid="mate-chat-attachment-fallback"
                                  >
                                    첨부 이미지를 불러올 수 없습니다.
                                  </span>
                                </div>
                              )}
                              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                                {message.message}
                              </p>
                            </div>
                            <span className="mt-1 text-body text-gray-500 dark:text-white">
                              {formatMessageTime(message.createdAt)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div
        data-testid="mate-chat-composer-dock"
        className="mate-dock z-30 mt-4"
      >
        {composerPhase === 'fallback' ? composerFallback : (
          <Suspense fallback={composerFallback}>
            <MateChatComposerPanel
              chatImageInputId="mate-chat-image-upload"
              fileInputRef={fileInputRef}
              messageText={messageText}
              imagePreviewUrl={imagePreviewUrl}
              isUploadingImage={isUploadingImage}
              isConnected={isConnected}
              onMessageTextChange={onMessageTextChange}
              onImageSelect={onImageSelect}
              onOpenImagePicker={onOpenImagePicker}
              onCancelImageSelection={onCancelImageSelection}
              onSubmit={onSubmit}
            />
          </Suspense>
        )}
      </div>
      <Alert className={`mt-4 px-[min(1rem,5vw)] has-[>svg]:gap-x-[min(0.75rem,3.75vw)] ${mateSectionCardClass}`}>
        <MateInfoIcon className="h-4 w-4" />
        <AlertDescription className="min-w-0 text-body">
          <ul className="w-full min-w-0 list-disc space-y-1 pl-[min(1.25rem,5vw)] [overflow-wrap:anywhere]">
            <li>경기 당일까지 채팅에서 만날 위치와 시간을 확정해두세요.</li>
            <li>개인정보나 결제 민감 정보는 과도하게 공유하지 마세요.</li>
            <li>체크인 단계가 열리면 이 화면 위의 체크인 버튼으로 바로 이어질 수 있습니다.</li>
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  );
}
