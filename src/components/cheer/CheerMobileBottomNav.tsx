import { Link } from 'react-router-dom';

import { cn } from '../../lib/utils';
import MobilePageActions, { mobilePageActionClass, mobilePageActionLabelClass } from '../layout/MobilePageActions';
import { BookmarkIcon, MegaphoneIcon, PenSquareIcon } from '../icons/CheerShellIcons';

interface CheerMobileBottomNavProps {
  activeItem: 'team' | 'bookmarks';
  onWriteClick: () => void;
  teamAccent?: string;
}

export default function CheerMobileBottomNav({
  activeItem,
  onWriteClick,
  teamAccent = 'hsl(var(--primary))',
}: CheerMobileBottomNavProps) {
  const isBookmarks = activeItem === 'bookmarks';
  const SecondaryIcon = isBookmarks ? MegaphoneIcon : BookmarkIcon;
  const secondaryLabel = isBookmarks ? '응원석' : '저장한 글';

  return (
    <MobilePageActions
      label="응원석 모바일 네비게이션"
      testId="cheer-mobile-bottom-nav"
      homeTestId="cheer-bottom-nav-home"
    >
      <button
        type="button"
        onClick={onWriteClick}
        className={cn(mobilePageActionClass, 'bg-primary/10 font-bold text-foreground hover:bg-primary/15')}
        aria-label="글쓰기"
        data-testid="cheer-bottom-nav-write"
      >
        <PenSquareIcon aria-hidden="true" className="h-5 w-5" style={{ color: teamAccent }} />
        <span className={mobilePageActionLabelClass}>글쓰기</span>
      </button>
      <Link
        to={isBookmarks ? '/cheer' : '/cheer/bookmarks'}
        className={mobilePageActionClass}
        aria-label={secondaryLabel}
        data-testid={isBookmarks ? 'cheer-bottom-nav-team' : 'cheer-bottom-nav-bookmarks'}
      >
        <SecondaryIcon aria-hidden="true" className="h-5 w-5" />
        <span className={mobilePageActionLabelClass}>{secondaryLabel}</span>
      </Link>
    </MobilePageActions>
  );
}
