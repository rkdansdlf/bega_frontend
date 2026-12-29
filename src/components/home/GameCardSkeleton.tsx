const GAME_CARD_MIN_HEIGHT = 'min-h-[168px]';
const SKELETON_BLOCK_CLASS = 'animate-pulse rounded-md bg-input dark:bg-input/40 motion-reduce:animate-none';

function SkeletonBlock({ className }: { className: string }) {
    return <div className={`${SKELETON_BLOCK_CLASS} ${className}`} />;
}

export const GameCardSkeleton = () => (
    <div
        className={`overflow-hidden ${GAME_CARD_MIN_HEIGHT} rounded-xl border border-border bg-card`}
    >
        <div className="flex h-full flex-col gap-3 p-3">
            <div className="flex items-center justify-between gap-2">
                <SkeletonBlock className="h-5 w-16 rounded-full" />
                <SkeletonBlock className="h-6 w-24 rounded-full" />
            </div>
            <div className="space-y-2">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-2.5 py-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <SkeletonBlock className="h-9 w-9 rounded-full" />
                        <div className="min-w-0 space-y-2">
                            <SkeletonBlock className="h-5 w-20 rounded-full" />
                            <SkeletonBlock className="h-3 w-24 rounded-full" />
                        </div>
                    </div>
                    <SkeletonBlock className="h-8 w-10" />
                </div>
                <SkeletonBlock className="mx-auto h-6 w-16 rounded-full" />
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-2.5 py-2">
                    <SkeletonBlock className="h-8 w-10" />
                    <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5">
                        <div className="min-w-0 space-y-2">
                            <SkeletonBlock className="ml-auto h-5 w-20 rounded-full" />
                            <SkeletonBlock className="ml-auto h-3 w-24 rounded-full" />
                        </div>
                        <SkeletonBlock className="h-9 w-9 rounded-full" />
                    </div>
                </div>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
                <SkeletonBlock className="h-4 w-24 rounded-full" />
                <SkeletonBlock className="h-7 w-20 rounded-full" />
            </div>
        </div>
    </div>
);
