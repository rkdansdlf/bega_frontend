import type { Application } from '../types/mate';

export interface ApplicationPageCount {
  content?: readonly Application[];
  totalElements?: number;
}

export interface HostApplicationCounts {
  pending: number;
  approved: number;
}

export const resolveHostApplicationCounts = (
  pages?: { pending?: ApplicationPageCount; approved?: ApplicationPageCount },
  fallbackApplications: readonly Application[] = [],
): HostApplicationCounts => {
  const fallbackCounts = fallbackApplications.reduce<HostApplicationCounts>((counts, application) => {
    if (application.isApproved) {
      counts.approved += 1;
    } else if (!application.isRejected) {
      counts.pending += 1;
    }
    return counts;
  }, { pending: 0, approved: 0 });

  return {
    pending: pages?.pending?.totalElements ?? fallbackCounts.pending,
    approved: pages?.approved?.totalElements ?? fallbackCounts.approved,
  };
};
