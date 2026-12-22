import baseballLogo from '../../assets/d8ca714d95aedcc16fe63c80cbc299c6e3858c70.png';

interface ChatBotFloatingButtonProps {
  ariaLabel?: string;
  className?: string;
  compactOnMobile?: boolean;
  onClick: () => void;
  testId?: string;
}

export default function ChatBotFloatingButton({
  ariaLabel = '챗봇 열기',
  className = '',
  compactOnMobile = true,
  onClick,
  testId = 'chatbot-floating-button',
}: ChatBotFloatingButtonProps) {
  const sizeClassName = compactOnMobile
    ? 'h-12 w-12 sm:h-[4.5rem] sm:w-[4.5rem]'
    : 'h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem]';

  // Above the sticky header (60) and below every dialog (80 and up), so it never covers dialog buttons.
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`fixed z-[70] inline-flex items-center justify-center rounded-full
                  ${sizeClassName} bg-primary-dark text-white
                  shadow-md hover:bg-primary-hover active:bg-primary-deep
                  transition-colors duration-200 active:scale-95
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-light
                  focus-visible:ring-offset-2 focus-visible:ring-offset-background
                  dark:bg-primary dark:hover:bg-primary/90
                  ${className}`}
      aria-label={ariaLabel}
      style={{ WebkitTapHighlightColor: 'transparent' }}
    >
      <span className="relative inline-flex h-full w-full items-center justify-center" aria-hidden="true">
        <img
          src={baseballLogo}
          alt=""
          className="h-[88%] w-[88%] object-contain"
          loading="eager"
          decoding="async"
        />
      </span>
    </button>
  );
}
