import type { Application, PartyStatus } from '../../types/mate';
import { buildSettlementTimeline, type TimelineStepState } from '../../utils/mateSettlementTimeline';

const stateClassNames: Record<TimelineStepState, string> = {
  done: 'border-primary bg-primary/10 text-primary dark:border-emerald-400 dark:text-emerald-300',
  current: 'border-primary text-gray-900 dark:border-emerald-400 dark:text-white',
  upcoming: 'border-gray-200 text-gray-500 dark:border-zinc-700 dark:text-white/60',
  issue: 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300',
};

const stateLabels: Record<TimelineStepState, string> = {
  done: '완료',
  current: '진행 중',
  upcoming: '예정',
  issue: '확인 필요',
};

interface MatePaymentSettlementTimelineProps {
  application: Pick<Application, 'isApproved' | 'isRejected' | 'paymentStatus' | 'settlementStatus'>;
  partyStatus: PartyStatus;
}

export default function MatePaymentSettlementTimeline({
  application,
  partyStatus,
}: MatePaymentSettlementTimelineProps) {
  const steps = buildSettlementTimeline(application, partyStatus);

  return (
    <section
      data-testid="mate-detail-settlement-timeline"
      aria-label="결제·정산 진행 상황"
      className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900"
    >
      <h2 className="mb-2 text-body font-semibold text-gray-900 dark:text-white">결제·정산 진행 상황</h2>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((step) => (
          <li
            key={step.key}
            data-state={step.state}
            aria-current={step.state === 'current' ? 'step' : undefined}
            className={`min-w-0 rounded-lg border px-3 py-2 [overflow-wrap:anywhere] ${stateClassNames[step.state]}`}
          >
            <p className="text-body font-semibold">{step.title}</p>
            <p className="text-body">{step.detail}</p>
            <span className="sr-only">{stateLabels[step.state]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
