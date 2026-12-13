type MobileChromeLabelTextProps = {
  label: string;
};

const wordBreakParts: Record<string, readonly [string, string]> = {
  구장가이드: ['구장', '가이드'],
  전력분석실: ['전력', '분석실'],
  같이가요: ['같이', '가요'],
};

export default function MobileChromeLabelText({ label }: MobileChromeLabelTextProps) {
  const parts = wordBreakParts[label];
  if (!parts) return label;

  return (
    <>
      <span data-mobile-chrome-label-part className="whitespace-nowrap">{parts[0]}</span>
      <wbr />
      <span data-mobile-chrome-label-part className="whitespace-nowrap">{parts[1]}</span>
    </>
  );
}
