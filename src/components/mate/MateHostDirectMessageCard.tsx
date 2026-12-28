import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bootstrapDirectMessageRoom } from '../../api/dm';
import { PrivateApiError } from '../../api/privateClient';

interface MateHostDirectMessageCardProps {
  hostHandle: string;
  hostName?: string | null;
  section?: string | null;
}

export const isDmFollowRequiredError = (error: unknown): boolean =>
  error instanceof PrivateApiError && error.data?.code === 'DM_FOLLOW_REQUIRED';

export default function MateHostDirectMessageCard({
  hostHandle,
  hostName,
  section,
}: MateHostDirectMessageCardProps) {
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [followRequired, setFollowRequired] = useState(false);

  const normalizedHandle = hostHandle.trim();
  if (!normalizedHandle) {
    return null;
  }

  const targetPath = `/messages/${encodeURIComponent(normalizedHandle)}`;
  const profilePath = `/profile/${encodeURIComponent(normalizedHandle.replace(/^@/, ''))}`;

  const handleOpenHostDm = async () => {
    if (opening) {
      return;
    }
    if (followRequired) {
      navigate(profilePath);
      return;
    }
    setOpening(true);
    try {
      await bootstrapDirectMessageRoom(normalizedHandle);
    } catch (error) {
      if (isDmFollowRequiredError(error)) {
        setFollowRequired(true);
        setOpening(false);
        return;
      }
      // 그 밖의 오류는 DirectMessagePage가 안내와 재시도를 처리한다
    }
    setOpening(false);
    navigate(targetPath);
  };

  const inquirySubject = section ? `${section} 좌석·집합 시간` : '좌석·집합 시간';
  const buttonLabel = followRequired ? '프로필에서 팔로우하기' : '호스트에게 1:1 문의';

  return (
    <section
      data-testid="mate-host-dm-card"
      aria-label="호스트 1:1 DM 문의"
      className="rounded-2xl border border-slate-200/90 bg-slate-50/90 p-4 dark:border-white/15 dark:bg-secondary/60"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            참여 전 궁금한 점이 있나요?
          </h3>
          <p role="status" className="mt-1 text-xs leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">
            {followRequired
              ? '호스트를 팔로우하면 1:1 DM을 보낼 수 있습니다.'
              : `${hostName || normalizedHandle} 호스트를 팔로우하면 ${inquirySubject}을 1:1 DM으로 문의할 수 있습니다.`}
          </p>
        </div>
        <button
          type="button"
          data-testid="mate-host-dm-cta"
          disabled={opening}
          onClick={handleOpenHostDm}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-900 shadow-sm transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/20 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
        >
          {opening ? '대화방 여는 중...' : buttonLabel}
        </button>
      </div>
    </section>
  );
}
