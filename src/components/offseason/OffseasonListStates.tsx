import { AlertCircleIcon, RefreshIcon, SearchIcon, XIcon } from '../icons/OffseasonIcons';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Skeleton } from '../ui/skeleton';
import { normalizeOffseasonErrorMessage } from './offseasonError';

export function OffseasonListSkeleton() {
    return (
        <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                    <Skeleton key={`summary-${index}`} className="h-24 rounded-xl bg-zinc-200/80 dark:bg-zinc-800/70" />
                ))}
            </div>
            <Card className="overflow-hidden rounded-xl border border-border">
                <div className="space-y-3 p-5">
                    {Array.from({ length: 6 }, (_, index) => (
                        <Skeleton key={`row-${index}`} className="h-20 rounded-xl bg-zinc-200/80 dark:bg-zinc-800/70" />
                    ))}
                </div>
            </Card>
        </div>
    );
}

export function OffseasonErrorState({
    error,
    onRetry,
}: {
    error: unknown;
    onRetry: () => void;
}) {
    const message = normalizeOffseasonErrorMessage(error);

    return (
        <Card className="rounded-xl border border-border bg-card p-6 text-center sm:p-8">
            <div className="mx-auto flex max-w-md flex-col items-center gap-4">
                <div className="text-red-600 dark:text-red-500">
                    <AlertCircleIcon className="h-8 w-8" />
                </div>
                <div className="space-y-2">
                    <h3 className="text-xl font-black tracking-tight text-foreground">이적 현황을 가져오지 못했습니다.</h3>
                    <p className="text-15 font-semibold text-muted-foreground">{message}</p>
                </div>
                <Button size="touch" onClick={onRetry} className="px-5">
                    <RefreshIcon className="h-4 w-4" />
                    다시 시도
                </Button>
            </div>
        </Card>
    );
}

export function OffseasonEmptyState({
    hasSearchTerm,
    hasActiveFilters,
    onReset,
}: {
    hasSearchTerm: boolean;
    hasActiveFilters: boolean;
    onReset: () => void;
}) {
    return (
        <Card className="rounded-xl border-2 border-dashed border-border bg-card p-6 text-center sm:p-12">
            <div className="mx-auto flex max-w-sm flex-col items-center gap-4">
                <div className="text-muted-foreground">
                    <SearchIcon className="h-7 w-7" />
                </div>
                <div className="space-y-2">
                    <h3 className="text-xl font-black tracking-tight text-foreground">
                        {hasActiveFilters ? '조건에 맞는 이적이 없습니다.' : '등록된 이적이 없습니다.'}
                    </h3>
                    {hasSearchTerm && (
                        <p className="text-15 font-semibold text-muted-foreground">선수 이름이나 구단명을 확인해 주세요.</p>
                    )}
                </div>
                {hasActiveFilters && (
                    <Button variant="outline" size="touch" onClick={onReset} className="px-5">
                        <XIcon className="h-4 w-4" />
                        필터 초기화
                    </Button>
                )}
            </div>
        </Card>
    );
}
