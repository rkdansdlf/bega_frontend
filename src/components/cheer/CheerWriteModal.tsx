import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { useTheme } from '../../hooks/useTheme';
import { Button } from '../ui/button';
import AutosizeTextarea from '../ui/autosize-textarea';
import TeamLogo from '../common/TeamLogo';
import {
    CheerModalImagePlusIcon as ImagePlusIcon,
    CheerModalSmileIcon as SmileIcon,
    CheerModalXIcon as XIcon,
} from '../icons/CheerModalIcons';
import { useAuthProfileSnapshot } from '../../store/authStore';
import { ProfileAvatar } from '../ui/ProfileAvatar';
import type { CheerPostType, LinkedContent, ShareMode } from '../../api/cheerApi';
import LazyEmojiPicker from '../common/LazyEmojiPicker';
import { useAnchoredPopoverPlacement } from '../../hooks/useAnchoredPopoverPlacement';
import PlainDialog from '../ui/plain-dialog';
import CheerLinkedContentCard from './CheerLinkedContentCard';
import {
    constrainCheerContentInput,
    getCheerContentLength,
    isCheerContentWithinLimits,
} from '../../utils/cheerContentLimits';

// Opened below a dialog's scrolling body, the picker landed under its fold (3-4% visible);
// the hook flips it above the button or scrolls it into view, and keeps it inside the dialog.
const emojiPickerSize = { width: 300, height: 320 };

export interface CheerWritePayload {
    content: string;
    files: File[];
    shareMode: ShareMode;
    sourceUrl?: string;
    sourceTitle?: string;
    sourceAuthor?: string;
    sourceLicense?: string;
    sourceLicenseUrl?: string;
    sourceChangedNote?: string;
    sourceSnapshotType?: string;
}

export interface CheerWriteModalVisualQaStateOverride {
    content?: string;
    isSubmitting?: boolean;
    shareMode?: ShareMode;
    sourceUrl?: string;
    sourceTitle?: string;
    sourceAuthor?: string;
    sourceLicense?: string;
    sourceLicenseUrl?: string;
    sourceChangedNote?: string;
    sourceSnapshotType?: string;
    showEmojiPicker?: boolean;
}

type LinkedCheerPostType = Extract<CheerPostType, 'CHECKIN' | 'RECRUITMENT'>;

export interface CheerWriteModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (payload: CheerWritePayload) => Promise<void>;
    teamColor: string;
    teamAccent: string;
    teamContrastText: string;
    teamLabel: string;
    teamId?: string;
    linkedContent?: LinkedContent;
    linkedPostType?: LinkedCheerPostType;
    visualQaStateOverride?: CheerWriteModalVisualQaStateOverride;
}

export interface CheerWriteModalContentProps extends Omit<CheerWriteModalProps, 'isOpen'> {
    isOpen?: boolean;
    contentOnly?: boolean;
}

interface CheerWriteDraft extends CheerWritePayload {}

const EXTERNAL_SHARE_MODES: ShareMode[] = [
    'EXTERNAL_LINK',
    'EXTERNAL_COPY',
    'EXTERNAL_EMBED',
    'EXTERNAL_SUMMARY',
];

export async function submitCheerWriteModalDraft({
    draft,
    linked,
    onSubmit,
    onSuccess,
}: {
    draft: CheerWriteDraft;
    linked: boolean;
    onSubmit: (payload: CheerWritePayload) => Promise<void>;
    onSuccess: () => void;
}): Promise<'blank' | 'missing-external-source' | 'submitted' | 'too-long'> {
    if (!isCheerContentWithinLimits(draft.content)) return 'too-long';
    const trimmedContent = draft.content.trim();
    if (!trimmedContent) return 'blank';
    if (!linked && EXTERNAL_SHARE_MODES.includes(draft.shareMode) && !draft.sourceUrl?.trim()) {
        return 'missing-external-source';
    }

    const submitPayload: CheerWritePayload = linked
        ? {
            content: trimmedContent,
            files: draft.files,
            shareMode: 'INTERNAL_REPOST',
        }
        : {
            content: draft.content,
            files: draft.files,
            shareMode: draft.shareMode,
            sourceUrl: draft.sourceUrl || undefined,
            sourceTitle: draft.sourceTitle || undefined,
            sourceAuthor: draft.sourceAuthor || undefined,
            sourceLicense: draft.sourceLicense || undefined,
            sourceLicenseUrl: draft.sourceLicenseUrl || undefined,
            sourceChangedNote: draft.sourceChangedNote || undefined,
            sourceSnapshotType: draft.sourceSnapshotType || undefined,
        };

    await onSubmit(submitPayload);
    onSuccess();
    return 'submitted';
}

export function CheerWriteModalContent({
    isOpen = true,
    contentOnly = true,
    onClose,
    onSubmit,
    teamColor,
    teamAccent,
    teamContrastText,
    teamLabel,
    teamId,
    linkedContent,
    linkedPostType,
    visualQaStateOverride: requestedVisualQaStateOverride,
}: CheerWriteModalContentProps) {
    const visualQaStateOverride = import.meta.env?.PROD === true
        ? undefined
        : requestedVisualQaStateOverride;
    const {
        userName,
        userProfileImageUrl,
        userFavoriteTeam,
    } = useAuthProfileSnapshot();
    const userDisplayName = userName || '프로필';
    const isLinkedComposer = Boolean(
        linkedContent
        && linkedPostType
        && linkedContent.kind === linkedPostType
    );
    const [content, setContent] = useState(visualQaStateOverride?.content ?? '');
    const [files, setFiles] = useState<File[]>([]);
    const [previews, setPreviews] = useState<{ file: File; url: string }[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(visualQaStateOverride?.isSubmitting ?? false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(visualQaStateOverride?.showEmojiPicker ?? false);
    const [shareMode, setShareMode] = useState<ShareMode>(visualQaStateOverride?.shareMode ?? 'INTERNAL_REPOST');
    const [sourceUrl, setSourceUrl] = useState(visualQaStateOverride?.sourceUrl ?? '');
    const [sourceTitle, setSourceTitle] = useState(visualQaStateOverride?.sourceTitle ?? '');
    const [sourceAuthor, setSourceAuthor] = useState(visualQaStateOverride?.sourceAuthor ?? '');
    const [sourceLicense, setSourceLicense] = useState(visualQaStateOverride?.sourceLicense ?? '');
    const [sourceLicenseUrl, setSourceLicenseUrl] = useState(visualQaStateOverride?.sourceLicenseUrl ?? '');
    const [sourceChangedNote, setSourceChangedNote] = useState(visualQaStateOverride?.sourceChangedNote ?? '');
    const [sourceSnapshotType, setSourceSnapshotType] = useState(visualQaStateOverride?.sourceSnapshotType ?? '');
    const [contentLimitReached, setContentLimitReached] = useState(false);
    const contentLength = getCheerContentLength(content);
    const contentWithinLimits = isCheerContentWithinLimits(content);
    const { theme, resolvedTheme } = useTheme();
    const isDarkMode = resolvedTheme === 'dark' || theme === 'dark';
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const emojiPickerRef = useRef<HTMLDivElement>(null);
    const emojiPopupRef = useRef<HTMLDivElement>(null);
    const emojiPlacement = useAnchoredPopoverPlacement(showEmojiPicker, emojiPickerRef, emojiPopupRef, emojiPickerSize);
    const previewsRef = useRef(previews);
    useEffect(() => { previewsRef.current = previews; }, [previews]);

    // 모달 닫힐 때 Object URL 누수 방지
    useEffect(() => {
        if (!isOpen) {
            previewsRef.current.forEach(p => URL.revokeObjectURL(p.url));
        }
    }, [isOpen]);
    const resolveProfileImage = (imageUrl?: string) => {
        if (!imageUrl) return null;
        if (imageUrl.includes('/assets/') || imageUrl.includes('/src/assets/')) return null;
        return imageUrl;
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node)) {
                setShowEmojiPicker(false);
            }
        };
        if (showEmojiPicker) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showEmojiPicker]);

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files) {
            const MAX_SIZE = 5 * 1024 * 1024; // 5MB
            const incomingFiles = Array.from(event.target.files).filter(f => f.type.startsWith('image/'));

            const validFiles: File[] = [];
            let skippedCount = 0;

            incomingFiles.forEach(file => {
                if (file.size > MAX_SIZE) {
                    skippedCount++;
                } else {
                    validFiles.push(file);
                }
            });

            if (skippedCount > 0) {
                toast.warning(`이미지 크기는 5MB 이하여야 합니다. (${skippedCount}개 파일 제외됨)`);
            }

            if (validFiles.length === 0) {
                event.target.value = '';
                return;
            }

            const combinedFiles = [...files, ...validFiles].slice(0, 10);
            const newPreviews = validFiles.map(file => ({
                file,
                url: URL.createObjectURL(file)
            }));
            setFiles(combinedFiles);
            setPreviews(prev => [...prev, ...newPreviews].slice(0, 10));
            event.target.value = '';
        }
    };

    const handleRemoveFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        setPreviews(prev => {
            URL.revokeObjectURL(prev[index].url);
            return prev.filter((_, i) => i !== index);
        });
    };

    const handleEmojiSelect = (emoji: string) => {
        const candidate = content + emoji;
        const nextContent = constrainCheerContentInput(content, candidate);
        setContentLimitReached(nextContent !== candidate);
        setContent(nextContent);
    };

    const handleSubmit = async () => {
        setIsSubmitting(true);
        try {
            const result = await submitCheerWriteModalDraft({
                draft: {
                    content,
                    files,
                    shareMode,
                    sourceUrl,
                    sourceTitle,
                    sourceAuthor,
                    sourceLicense,
                    sourceLicenseUrl,
                    sourceChangedNote,
                    sourceSnapshotType,
                },
                linked: isLinkedComposer,
                onSubmit,
                onSuccess: () => {
                    setContent('');
                    setFiles([]);
                    previews.forEach(p => URL.revokeObjectURL(p.url));
                    setPreviews([]);
                    setShareMode('INTERNAL_REPOST');
                    setSourceUrl('');
                    setSourceTitle('');
                    setSourceAuthor('');
                    setSourceLicense('');
                    setSourceLicenseUrl('');
                    setSourceChangedNote('');
                    setSourceSnapshotType('');
                    onClose();
                },
            });
            if (result === 'missing-external-source') {
                toast.error('외부 공유 모드에서는 출처 URL이 필요합니다.');
            } else if (result === 'too-long') {
                toast.error('내용은 5,000자 및 UTF-8 20KB 이하여야 합니다.');
            }
        } catch (error) {
            console.error('게시글 작성 실패:', error);
            // 상위 컴포넌트가 사용자 노출용 오류/로그인 복귀를 처리한다.
        } finally {
            setIsSubmitting(false);
        }
    };

    const isExternalShareMode = !isLinkedComposer && shareMode.startsWith('EXTERNAL_');

    const modalBody = (
                    <div data-testid="cheer-write-modal-content" className="flex flex-wrap gap-3 break-keep [overflow-wrap:break-word] sm:gap-4">
                        {userProfileImageUrl ? (
                            <ProfileAvatar
                                src={resolveProfileImage(userProfileImageUrl) || undefined}
                                alt={userDisplayName}
                                fallbackName={userDisplayName}
                                width={40}
                                height={40}
                                showRing
                                ringVariant="cheerFeed"
                            />
                        ) : userFavoriteTeam && userFavoriteTeam !== '없음' ? (
                            <span className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-slate-200/90 p-0.5 flex-shrink-0 dark:bg-slate-700/80">
                                <div className="h-full w-full rounded-full bg-slate-100 dark:bg-secondary flex items-center justify-center overflow-hidden">
                                    <TeamLogo teamId={teamId} team={teamLabel} size={40} />
                                </div>
                            </span>
                        ) : (
                            <ProfileAvatar
                                alt={userDisplayName}
                                fallbackName={userDisplayName}
                                width={40}
                                height={40}
                                showRing
                                ringVariant="cheerFeed"
                            />
                        )}
                        <div className="flex min-w-0 flex-1 basis-40 flex-col gap-2 sm:gap-3">
                            {isLinkedComposer && linkedContent && linkedPostType ? (
                                <div className="space-y-2" data-testid="cheer-linked-preview">
                                    <span className="inline-flex rounded-full bg-[var(--cheer-chip-bg)] px-2.5 py-1 text-caption font-bold text-slate-700 dark:text-white">
                                        {linkedPostType === 'CHECKIN' ? '직관 인증' : '동행 모집'}
                                    </span>
                                    <CheerLinkedContentCard linkedContent={linkedContent} variant="detail" />
                                </div>
                            ) : null}
                            {!isLinkedComposer ? (
                              <div>
                                <label htmlFor="cheer-write-share-mode" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                    공유 방식
                                </label>
                                <select
                                    id="cheer-write-share-mode"
                                    data-testid="cheer-write-share-mode"
                                    value={shareMode}
                                    onChange={(e) => setShareMode(e.target.value as ShareMode)}
                                    className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                >
                                    <option value="INTERNAL_REPOST">내부 공유</option>
                                    <option value="INTERNAL_QUOTE">내부 인용</option>
                                    <option value="EXTERNAL_LINK">외부 링크</option>
                                    <option value="EXTERNAL_EMBED">외부 임베드</option>
                                    <option value="EXTERNAL_SUMMARY">외부 요약</option>
                                    <option value="EXTERNAL_COPY">외부 재게시</option>
                                </select>
                              </div>
                            ) : null}
                            {isExternalShareMode && (
                                <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--cheer-line-10)] bg-[var(--cheer-sub-card)] p-3 sm:grid-cols-2">
                                    <div className="sm:col-span-2">
                                        <label htmlFor="cheer-write-source-url" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                            출처 URL (필수)
                                        </label>
                                        <input
                                            id="cheer-write-source-url"
                                            value={sourceUrl}
                                            onChange={(e) => setSourceUrl(e.target.value)}
                                            className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="cheer-write-source-title" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                            원문 제목 (선택)
                                        </label>
                                        <input
                                            id="cheer-write-source-title"
                                            value={sourceTitle}
                                            onChange={(e) => setSourceTitle(e.target.value)}
                                            className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="cheer-write-source-author" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                            작성자/권리자 (선택)
                                        </label>
                                        <input
                                            id="cheer-write-source-author"
                                            value={sourceAuthor}
                                            onChange={(e) => setSourceAuthor(e.target.value)}
                                            className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="cheer-write-source-license" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                            라이선스 (선택)
                                        </label>
                                        <input
                                            id="cheer-write-source-license"
                                            value={sourceLicense}
                                            onChange={(e) => setSourceLicense(e.target.value)}
                                            className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="cheer-write-source-license-url" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                            라이선스 URL (선택)
                                        </label>
                                        <input
                                            id="cheer-write-source-license-url"
                                            value={sourceLicenseUrl}
                                            onChange={(e) => setSourceLicenseUrl(e.target.value)}
                                            className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="cheer-write-source-changed-note" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                            변경사항 (선택)
                                        </label>
                                        <input
                                            id="cheer-write-source-changed-note"
                                            value={sourceChangedNote}
                                            onChange={(e) => setSourceChangedNote(e.target.value)}
                                            className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="cheer-write-source-snapshot-type" className="mb-1 block text-caption font-bold text-slate-500 dark:text-white/70">
                                            자료 유형 (선택)
                                        </label>
                                        <input
                                            id="cheer-write-source-snapshot-type"
                                            value={sourceSnapshotType}
                                            onChange={(e) => setSourceSnapshotType(e.target.value)}
                                            className="min-h-11 w-full rounded-md border border-[var(--cheer-line-10)] bg-[var(--cheer-chip-bg)] px-[min(0.75rem,3vw)] py-2 text-body text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>
                            )}
                            <AutosizeTextarea
                                autoFocus
                                placeholder="우리 팀에게 응원을 남겨주세요."
                                className="w-full resize-none border-none bg-transparent text-base sm:text-19 lg:text-20 leading-relaxed text-[#0f1419] dark:text-white placeholder:text-[#536471] dark:placeholder:text-slate-500 focus:outline-none focus:ring-0 min-h-[150px] sm:min-h-[200px] lg:min-h-[300px]"
                                minRows={8}
                                maxRows={15}
                                value={content}
                                onChange={(e) => {
                                    const nextContent = constrainCheerContentInput(content, e.target.value);
                                    setContentLimitReached(nextContent !== e.target.value);
                                    setContent(nextContent);
                                }}
                                data-testid="cheer-write-content"
                            />
                            <p className={`text-caption ${contentWithinLimits && !contentLimitReached ? 'text-slate-500 dark:text-white/60' : 'text-red-600 dark:text-red-400'}`}>
                                {contentLength.codePoints.toLocaleString()} / 5,000자 · {contentLength.utf8Bytes.toLocaleString()} / 20,000 bytes
                            </p>
                            {(!contentWithinLimits || contentLimitReached) && (
                                <p role="alert" className="text-caption text-red-600 dark:text-red-400">
                                    내용은 5,000자 및 UTF-8 20KB 이하여야 합니다.
                                </p>
                            )}

                            {previews.length > 0 && (
                                <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,6rem),1fr))] gap-2 sm:grid-cols-3">
                                    {previews.map((preview, index) => (
                                        <div key={preview.url} className="relative aspect-square overflow-hidden rounded-xl border border-[var(--cheer-line-10)]">
                                            <img src={preview.url} alt="preview" className="h-full w-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveFile(index)}
                                                aria-label={`첨부 이미지 ${index + 1} 제거`}
                                                className="group absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-white"
                                            >
                                                {/* 누르는 영역은 44px, 보이는 원은 작게 둔다. */}
                                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 transition-colors group-hover:bg-black/80">
                                                    <XIcon className="h-3 w-3" />
                                                </span>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* 본문 열이 좁은 320px대에서는 게시 버튼이 쪼그라들어 라벨이 접히므로, 자리가 모자라면 다음 줄로 내린다. */}
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-y-1 border-t border-[var(--cheer-line-10)] pt-3">
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        data-testid="cheer-write-attach"
                                        onClick={() => fileInputRef.current?.click()}
                                        className="flex h-11 w-11 items-center justify-center rounded-full text-indigo-500 transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                                        aria-label="이미지 첨부"
                                    >
                                        <ImagePlusIcon className="w-5 h-5" />
                                    </button>
                                    <div className="relative" ref={emojiPickerRef}>
                                        <button
                                            type="button"
                                            data-testid="cheer-write-emoji"
                                            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                            className="flex h-11 w-11 items-center justify-center rounded-full text-indigo-500 transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                                            aria-label="이모지 선택"
                                        >
                                            <SmileIcon className="w-5 h-5" />
                                        </button>
                                        {showEmojiPicker && (
                                            <div
                                                ref={emojiPopupRef}
                                                className={`absolute left-0 z-50 ${emojiPlacement.above ? 'bottom-full mb-2' : 'top-full mt-2'}`}
                                                style={{ left: emojiPlacement.offsetX, maxWidth: emojiPlacement.maxWidth }}
                                            >
                                                {/* Left-aligned: right-aligned at sm+ it grew past the dialog's left edge (docs §12-18). */}
                                                <LazyEmojiPicker
                                                    isDarkMode={isDarkMode}
                                                    onEmojiSelect={handleEmojiSelect}
                                                    height={emojiPickerSize.height}
                                                />
                                            </div>
                                        )}
                                    </div>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        className="hidden"
                                        onChange={handleFileSelect}
                                    />
                                </div>
                                <Button
                                    data-testid="cheer-write-submit"
                                    size="touch"
                                    onClick={handleSubmit}
                                    disabled={!content.trim() || !contentWithinLimits || isSubmitting}
                                    // 주의: cn()은 마진(ml-*)을 padding 계열로 오분류해, ml-auto가 px-6보다 앞에 있으면 지워 버린다. 순서를 바꾸지 말 것.
                                    className="rounded-full px-6 ml-auto font-bold shadow-md hover:shadow-lg transition-all"
                                    style={{ backgroundColor: teamAccent, color: teamContrastText }}
                                >
                                    {isSubmitting ? '게시 중...' : '게시하기'}
                                </Button>
                            </div>
                        </div>
                    </div>
    );

    if (contentOnly) return modalBody;

    return (
        <PlainDialog
            open={isOpen}
            onClose={onClose}
            title="새 응원글 작성"
            contentTestId="cheer-write-modal"
            className="max-w-[95%] sm:max-w-[600px] lg:max-w-[800px] max-h-[90vh] overflow-hidden border-none rounded-2xl bg-[var(--cheer-card-bg)]"
            bodyClassName="p-4 sm:p-6 lg:p-8"
        >
            {modalBody}
        </PlainDialog>
    );
}

export default function CheerWriteModal(props: CheerWriteModalProps) {
    return <CheerWriteModalContent {...props} contentOnly={false} />;
}
