import baseballLogo from '../assets/d8ca714d95aedcc16fe63c80cbc299c6e3858c70.png';
import { useNavigate } from 'react-router-dom';

import { cn } from '../lib/utils';
import {
  BookmarkIcon,
  HomeIcon,
  MegaphoneIcon,
  PenSquareIcon,
  UserIcon,
} from './icons/CheerShellIcons';

export type CheerMobileBottomNavItem = 'home' | 'team' | 'bookmarks' | 'profile';

interface CheerMobileBottomNavProps {
  activeItem: CheerMobileBottomNavItem;
  userProfilePath: string;
  onWriteClick: () => void;
  teamAccent?: string;
  activeTextAccent?: string;
  onChatBotClick?: () => void;
}

const DEFAULT_ACCENT = 'hsl(var(--primary))';

export default function CheerMobileBottomNav({
  activeItem,
  userProfilePath,
  onWriteClick,
  teamAccent = DEFAULT_ACCENT,
  activeTextAccent = teamAccent,
  onChatBotClick,
}: CheerMobileBottomNavProps) {
  const navigate = useNavigate();
  const items = [
    { id: 'home', label: '홈', icon: HomeIcon, path: '/home' },
    { id: 'team', label: '응원', icon: MegaphoneIcon, path: '/cheer' },
    { id: 'write', label: '글쓰기', icon: PenSquareIcon, action: onWriteClick },
    { id: 'bookmarks', label: '저장', icon: BookmarkIcon, path: '/cheer/bookmarks' },
    { id: 'profile', label: '내정보', icon: UserIcon, path: userProfilePath },
  ] as const;

  return (
    <nav
      className="fixed inset-x-0 z-40 px-3 pt-2 md:hidden"
      style={{
        bottom: 'calc(var(--mobile-chrome-bottom-offset) + env(safe-area-inset-bottom))',
      }}
      data-testid="cheer-mobile-bottom-nav"
      data-vqa-content-overlay="allowed"
      aria-label="응원석 모바일 네비게이션"
    >
      {/* Floating glass capsule */}
      <div
        className={cn(
          'mx-auto grid h-[var(--mobile-chrome-height)] max-w-sm items-stretch gap-0.5 rounded-22 border border-white/80 bg-white/88 p-1.5 shadow-cheer-mobile-chrome backdrop-blur-xl dark:border-white/12 dark:bg-[hsl(var(--surface-raised))] dark:shadow-cheer-mobile-chrome-dark',
          onChatBotClick ? 'grid-cols-6' : 'grid-cols-5',
        )}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isWrite = item.id === 'write';
          const isActive = !isWrite && activeItem === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'write') {
                  item.action();
                  return;
                }
                navigate(item.path);
              }}
              className={cn(
                'flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-18 px-1 text-[10.5px] font-black transition-all duration-200 active:scale-[0.97]',
                isActive
                  ? 'bg-black/[0.045] font-black dark:bg-white/[0.08]'
                  : 'text-gray-500 hover:text-gray-900 dark:text-white dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8',
              )}
              style={isActive && !isWrite ? { color: activeTextAccent } : undefined}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              data-testid={`cheer-bottom-nav-${item.id}`}
            >
              {isWrite ? (
                <>
                  <span
                    className={cn(
                      'flex items-center justify-center rounded-full text-white shadow-mobile-action',
                      // 원형 버튼은 다른 탭의 18px 아이콘보다 크다. 차이만큼 위로 띄워 라벨이
                      // 다른 탭 라벨과 같은 줄에 오게 한다(가운데 정렬이면 라벨이 ~10px 내려간다).
                      onChatBotClick ? '-mt-[20px] h-[38px] w-[38px]' : '-mt-[24px] h-[42px] w-[42px]',
                    )}
                    style={{ backgroundColor: teamAccent }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span data-mobile-chrome-label className="mobile-chrome-label leading-none text-gray-500 dark:text-white">{item.label}</span>
                </>
              ) : (
                <>
                  <Icon className="h-[18px] w-[18px]" />
                  <span data-mobile-chrome-label className="mobile-chrome-label truncate leading-none">{item.label}</span>
                </>
              )}
            </button>
          );
        })}
        {onChatBotClick ? (
          <button
            type="button"
            onClick={onChatBotClick}
            className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-18 px-0.5 text-[10.5px] font-black text-gray-500 transition-all duration-200 hover:bg-black/5 hover:text-gray-900 active:scale-[0.97] dark:text-white dark:hover:bg-white/8 dark:hover:text-white"
            aria-label="BEGA 챗봇 열기"
            data-testid="cheer-bottom-nav-chatbot"
          >
            <img src={baseballLogo} alt="" aria-hidden="true" className="h-[18px] w-[18px] object-contain" />
            <span data-mobile-chrome-label className="mobile-chrome-label truncate leading-none">BEGA</span>
          </button>
        ) : null}
      </div>
    </nav>
  );
}
