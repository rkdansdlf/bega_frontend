import assert from 'node:assert/strict';
import test from 'node:test';
import { Children, createElement, isValidElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { Application } from '../../types/mate';

const { default: MateManageApplicationsRuntime } = await import('./MateManageApplicationsRuntime');

const application: Application = {
  id: 18,
  partyId: 42,
  applicantHandle: 'applicant-18',
  applicantName: '신청자 18',
  applicantBadge: 'NEW',
  applicantRating: 5,
  message: '함께 응원하고 싶습니다.',
  isApproved: false,
  isRejected: false,
  createdAt: '2026-10-01T00:00:00Z',
};

test('MateManage 신청 탭은 페이지 길이가 아니라 전체 상태별 건수와 페이지 이동을 표시한다', () => {
  const html = renderToStaticMarkup(createElement(
    MateManageApplicationsRuntime as unknown as ComponentType<Record<string, unknown>>,
    {
      pendingApplications: [application],
      approvedApplications: [],
      rejectedApplications: [],
      applicationCounts: { pending: 61, approved: 8, rejected: 3 },
      selectedApplicationTab: 'pending',
      applicationPage: 1,
      applicationTotalPages: 3,
      onApplicationPageChange: () => undefined,
      onSelectApplicationTab: () => undefined,
      onApprove: () => undefined,
      onReject: () => undefined,
      onOpenChat: () => undefined,
      onOpenCheckIn: () => undefined,
    },
  ));

  assert.match(html, /대기 \(61\)/);
  assert.match(html, /승인 \(8\)/);
  assert.match(html, /거절 \(3\)/);
  assert.match(html, /mate-manage-application-pagination/);
  assert.match(html, /mate-manage-application-page-count[^>]*>2 \/ 3/);
  assert.match(html, /aria-label="이전 신청 페이지"/);
  assert.match(html, /aria-label="다음 신청 페이지"/);
});

test('MateManage 신청 페이지 이전·다음 버튼은 현재 페이지 기준으로 이동을 요청한다', () => {
  const requestedPages: number[] = [];
  const view = MateManageApplicationsRuntime({
    pendingApplications: [application],
    approvedApplications: [],
    rejectedApplications: [],
    applicationCounts: { pending: 61, approved: 8, rejected: 3 },
    selectedApplicationTab: 'pending',
    applicationPage: 1,
    applicationTotalPages: 3,
    onApplicationPageChange: (page) => requestedPages.push(page),
    onSelectApplicationTab: () => undefined,
    onApprove: () => undefined,
    onReject: () => undefined,
    onOpenChat: () => undefined,
    onOpenCheckIn: () => undefined,
  });

  const findButtonProps = (node: ReactNode, label: string): { onClick?: () => void } | null => {
    for (const child of Children.toArray(node)) {
      if (!isValidElement(child)) continue;
      const props = child.props as { 'aria-label'?: string; children?: ReactNode; onClick?: () => void };
      if (props['aria-label'] === label) return props;
      const nested = findButtonProps(props.children, label);
      if (nested) return nested;
    }
    return null;
  };

  const previousButton = findButtonProps(view, '이전 신청 페이지');
  const nextButton = findButtonProps(view, '다음 신청 페이지');
  assert.ok(previousButton?.onClick);
  assert.ok(nextButton?.onClick);

  previousButton.onClick();
  nextButton.onClick();

  assert.deepEqual(requestedPages, [0, 2]);
});
