import { useState, useMemo, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchGames,
  fetchDiaries,
  saveDiary,
  updateDiary,
  deleteDiary,
  uploadDiaryImages,
  submitSeatViewSelections,
  type UploadDiaryImagesResponse,
} from '../api/diary';
import {
  AchievementDto,
  DiaryEntry,
  DiaryFormData,
  Game,
  SaveDiaryRequest,
  SeatViewCandidate,
} from '../types/diary';
import { formatDateString } from '../utils/diary';
import { createInitialDiaryFormData, useDiaryForm } from './useDiaryForm';
import { toast } from 'sonner';
import { useConfirmDialog } from '../components/contexts/ConfirmDialogContext';
import { useDiaryStore } from '../store/diaryStore';
import { PRIVATE_QUERY_KEYS } from '../utils/privateQueryKeys';
import { isViewerQueryScopeCurrent, type ViewerQueryScope } from '../utils/viewerQueryScope';
import { useViewerQueryScope } from './useViewerQueryScope';

const DEFAULT_IMAGE_UPLOAD_RESULT: UploadDiaryImagesResponse = {
  photos: [],
  candidates: [],
};

const AUTO_SELECT_CONFIDENCE = 0.7;

interface SeatViewSelectionState {
  open: boolean;
  diaryId: number | null;
  candidates: SeatViewCandidate[];
  selectedIds: number[];
  submitting: boolean;
  viewerScope?: ViewerQueryScope;
}

interface DiaryMutationContext {
  viewerScope: ViewerQueryScope;
}

export interface DiaryViewVisualQaStateOverride {
  selectedDate: Date;
  currentMonth: Date;
  isEditMode: boolean;
  selectedDiary: DiaryEntry | undefined;
  availableGames: Game[];
  diaryEntries: DiaryEntry[];
  diaryForm: DiaryFormData;
  seatViewSelectionState?: SeatViewSelectionState;
  currentAchievement?: AchievementDto | null;
}

const createEmptySeatViewSelectionState = (): SeatViewSelectionState => ({
  open: false,
  diaryId: null,
  candidates: [],
  selectedIds: [],
  submitting: false,
});

const parseInitialDate = (dateString?: string | null): Date => {
  if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return new Date();
  }

  const parsed = new Date(`${dateString}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const getAutoSelectedCandidateIds = (candidates: SeatViewCandidate[]): number[] =>
  candidates
    .filter(
      (candidate) =>
        candidate.shareEligible &&
        candidate.sourceType === 'DIARY_UPLOAD' &&
        candidate.aiSuggestedLabel === 'SEAT_VIEW' &&
        (candidate.aiConfidence ?? 0) >= AUTO_SELECT_CONFIDENCE
    )
    .map((candidate) => candidate.id);

export const useDiaryView = (
  initialDateString?: string,
  visualQaStateOverride?: DiaryViewVisualQaStateOverride,
) => {
  const viewerScope = useViewerQueryScope();
  const queryClient = useQueryClient();
  const { confirm } = useConfirmDialog();
  const pendingDraft = useDiaryStore((state) => (
    state.viewerId === viewerScope.viewerId ? state.pendingDraft : null
  ));
  const clearPendingDraft = useDiaryStore((state) => state.clearPendingDraft);
  const seatViewDialogResolverRef = useRef<(() => void) | null>(null);
  const appliedDraftKeyRef = useRef<string | null>(null);
  const previousViewerScopeRef = useRef(viewerScope);

  useEffect(() => {
    const viewerId = viewerScope.viewerId;
    if (viewerId === null) return;

    let isCurrentViewer = true;
    void Promise.resolve(useDiaryStore.persist.rehydrate()).then(() => {
      if (!isCurrentViewer) return;
      const store = useDiaryStore.getState();
      if (store.viewerId !== viewerId) {
        store.setViewerId(viewerId);
      }
    });

    return () => {
      isCurrentViewer = false;
    };
  }, [viewerScope.sessionEpoch, viewerScope.viewerId]);

  const [selectedDate, setSelectedDate] = useState(
    () => visualQaStateOverride?.selectedDate ?? parseInitialDate(initialDateString),
  );
  const [currentMonth, setCurrentMonth] = useState(
    () => visualQaStateOverride?.currentMonth ?? parseInitialDate(initialDateString),
  );
  const [isEditMode, setIsEditMode] = useState(
    () => visualQaStateOverride?.isEditMode ?? false,
  );
  const [seatViewSelectionState, setSeatViewSelectionState] = useState<SeatViewSelectionState>(
    () => visualQaStateOverride?.seatViewSelectionState ?? createEmptySeatViewSelectionState(),
  );
  const [achievementQueue, setAchievementQueue] = useState<AchievementDto[]>([]);

  const {
    diaryForm,
    isDirty: isDiaryFormDirtyState,
    resetForm,
    updateForm,
    handlePhotoUpload,
    removePhoto,
    validateForm,
  } = useDiaryForm();
  const isDiaryFormForCurrentViewer = previousViewerScopeRef.current.viewerId === viewerScope.viewerId;
  const isAchievementQueueForCurrentScope = previousViewerScopeRef.current.viewerId === viewerScope.viewerId
    && previousViewerScopeRef.current.sessionEpoch === viewerScope.sessionEpoch;
  const effectiveDiaryForm = visualQaStateOverride?.diaryForm
    ?? (isDiaryFormForCurrentViewer ? diaryForm : createInitialDiaryFormData());

  useEffect(() => {
    const previousScope = previousViewerScopeRef.current;
    if (previousScope.viewerId === viewerScope.viewerId
      && previousScope.sessionEpoch === viewerScope.sessionEpoch) {
      return;
    }

    previousViewerScopeRef.current = viewerScope;
    if (previousScope.viewerId !== viewerScope.viewerId) {
      appliedDraftKeyRef.current = null;
      resetForm();
    }

    seatViewDialogResolverRef.current?.();
    seatViewDialogResolverRef.current = null;
    setSeatViewSelectionState(createEmptySeatViewSelectionState());
    setAchievementQueue([]);
  }, [resetForm, viewerScope]);

  const dateStr = useMemo(() => formatDateString(selectedDate), [selectedDate]);

  const { data: diaryEntries = [], isLoading: entriesLoading } = useQuery({
    queryKey: PRIVATE_QUERY_KEYS.diaries(viewerScope),
    queryFn: () => fetchDiaries(),
    enabled: visualQaStateOverride === undefined,
    staleTime: 1 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const selectedDiaryFromQuery = useMemo(() => {
    return diaryEntries.find((e: DiaryEntry) => e.date === dateStr);
  }, [diaryEntries, dateStr]);
  const effectiveDiaryEntries = visualQaStateOverride?.diaryEntries ?? diaryEntries;
  const selectedDiary = visualQaStateOverride
    ? visualQaStateOverride.selectedDiary
    : selectedDiaryFromQuery;

  useEffect(() => {
    if (!initialDateString) {
      return;
    }

    const nextDate = parseInitialDate(initialDateString);
    const nextDateString = formatDateString(nextDate);
    const entry = effectiveDiaryEntries.find((diaryEntry: DiaryEntry) => diaryEntry.date === nextDateString);

    setSelectedDate(nextDate);
    setCurrentMonth(nextDate);
    resetForm(entry);
    setIsEditMode(!entry);
  }, [effectiveDiaryEntries, initialDateString]);

  useEffect(() => {
    if (!pendingDraft?.date) {
      return;
    }

    const nextDate = new Date(`${pendingDraft.date}T12:00:00`);
    if (Number.isNaN(nextDate.getTime())) {
      clearPendingDraft();
      return;
    }

    const existingEntry = effectiveDiaryEntries.find((entry: DiaryEntry) => entry.date === pendingDraft.date);

    setSelectedDate(nextDate);
    setCurrentMonth(nextDate);
    setIsEditMode(true);
    resetForm(existingEntry);
    updateForm({
      gameId: pendingDraft.gameId ?? existingEntry?.gameId ?? 0,
      section: pendingDraft.section ?? existingEntry?.section ?? '',
      block: pendingDraft.block ?? existingEntry?.block ?? '',
      seatRow: pendingDraft.seatRow ?? existingEntry?.seatRow ?? '',
      seatNumber: pendingDraft.seatNumber ?? existingEntry?.seatNumber ?? '',
    });
    const draftKey = `${pendingDraft.stadium ?? ''}:${pendingDraft.date}:${pendingDraft.section ?? ''}:${pendingDraft.block ?? ''}`;
    const stadiumDraftToastLabels: Record<string, string> = {
      CHANGWON: '창원',
      INCHEON: '인천',
      DAEGU: '대구',
      DAEJEON: '대전',
      SAJIK: '사직',
    };
    const stadiumDraftToastLabel = pendingDraft.stadium ? stadiumDraftToastLabels[pendingDraft.stadium] : null;
    if (stadiumDraftToastLabel && appliedDraftKeyRef.current !== draftKey) {
      appliedDraftKeyRef.current = draftKey;
      toast.success(`${stadiumDraftToastLabel} 좌석 정보가 반영되었습니다`);
    }
    clearPendingDraft();
  }, [clearPendingDraft, effectiveDiaryEntries, pendingDraft, resetForm, updateForm]);

  const { data: availableGames = [], isLoading: gamesLoading } = useQuery({
    queryKey: ['games', dateStr],
    queryFn: () => fetchGames(dateStr),
    enabled: visualQaStateOverride === undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
  const effectiveAvailableGames = visualQaStateOverride?.availableGames ?? availableGames;

  // 수정 중인 내용이 있을 때 날짜 이동·취소로 입력이 사라지기 전에 한 번 확인한다.
  const confirmDiscardDiaryChanges = async (): Promise<boolean> => {
    if (visualQaStateOverride || !isEditMode || !isDiaryFormDirtyState) {
      return true;
    }
    return confirm({
      title: '작성 중인 내용이 있어요',
      description: '이동하면 지금 작성한 내용이 저장되지 않고 사라집니다.',
      confirmLabel: '저장 안 하고 이동',
      cancelLabel: '계속 작성',
      variant: 'destructive',
    });
  };

  const handleDateSelect = async (date: Date) => {
    if (!(await confirmDiscardDiaryChanges())) {
      return;
    }
    selectDateImmediately(date);
  };

  const selectDateImmediately = (date: Date) => {
    setSelectedDate(date);
    setIsEditMode(false);

    const newDateStr = formatDateString(date);
    const entry = effectiveDiaryEntries.find((e: DiaryEntry) => e.date === newDateStr);

    if (entry) {
      resetForm(entry);
    } else {
      setIsEditMode(true);
      resetForm();
    }
  };

  const resetSeatViewSelectionDialog = () => {
    setSeatViewSelectionState(createEmptySeatViewSelectionState());
  };

  const finishSeatViewSelectionDialog = () => {
    seatViewDialogResolverRef.current?.();
    seatViewDialogResolverRef.current = null;
    resetSeatViewSelectionDialog();
  };

  const openSeatViewSelectionDialog = async (
    diaryId: number,
    candidates: SeatViewCandidate[],
    scope: ViewerQueryScope,
  ) => {
    const shareEligibleCandidates = candidates.filter((candidate) => candidate.shareEligible);
    if (shareEligibleCandidates.length === 0) {
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      seatViewDialogResolverRef.current = resolve;
      setSeatViewSelectionState({
        open: true,
        diaryId,
        candidates,
        selectedIds: getAutoSelectedCandidateIds(candidates),
        submitting: false,
        viewerScope: scope,
      });
    });
  };

  const handleImageUpload = async (
    diaryId: number,
    photoFiles: typeof diaryForm.photoFiles,
    scope: ViewerQueryScope,
  ): Promise<UploadDiaryImagesResponse> => {
    if (photoFiles.length === 0 || !isViewerQueryScopeCurrent(scope)) {
      return DEFAULT_IMAGE_UPLOAD_RESULT;
    }

    try {
      const result = await uploadDiaryImages(
        diaryId,
        photoFiles,
        () => isViewerQueryScopeCurrent(scope),
      );
      if (!isViewerQueryScopeCurrent(scope)) {
        return DEFAULT_IMAGE_UPLOAD_RESULT;
      }
      toast.success(`${result.photos.length}장의 사진이 저장되었습니다.`);
      return result;
    } catch (error) {
      if (isViewerQueryScopeCurrent(scope)) {
        toast.error('일부 사진 업로드에 실패했습니다.');
      }
      return DEFAULT_IMAGE_UPLOAD_RESULT;
    }
  };

  const refreshDiaryQueries = async (scope: ViewerQueryScope) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (!isViewerQueryScopeCurrent(scope)) return;

    await queryClient.invalidateQueries({ queryKey: PRIVATE_QUERY_KEYS.diaries(scope), refetchType: 'all' });
    if (!isViewerQueryScopeCurrent(scope)) return;

    await queryClient.refetchQueries({ queryKey: PRIVATE_QUERY_KEYS.diaries(scope), type: 'active' });
    if (!isViewerQueryScopeCurrent(scope)) return;

    await queryClient.invalidateQueries({ queryKey: PRIVATE_QUERY_KEYS.diaryStatistics(scope) });
  };

  const saveMutation = useMutation({
    mutationFn: (data: SaveDiaryRequest) => saveDiary(data),
    onMutate: (): DiaryMutationContext => ({ viewerScope }),
    onSuccess: async (result, variables, mutationContext) => {
      const scope = mutationContext?.viewerScope;
      if (!scope || !isViewerQueryScopeCurrent(scope)) return;

      const diaryId = Number(result.id || (result as Record<string, unknown>)['data']);
      const uploadResult = await handleImageUpload(diaryId, diaryForm.photoFiles, scope);
      if (!isViewerQueryScopeCurrent(scope)) return;

      if (uploadResult.photos.length > 0) {
        await updateDiary({
          id: diaryId,
          data: {
            ...variables,
            photos: [...variables.photos, ...uploadResult.photos],
            ticketVerificationToken: undefined,
          },
        });
        if (!isViewerQueryScopeCurrent(scope)) return;
      }

      await openSeatViewSelectionDialog(diaryId, uploadResult.candidates, scope);
      if (!isViewerQueryScopeCurrent(scope)) return;
      await refreshDiaryQueries(scope);
      if (!isViewerQueryScopeCurrent(scope)) return;

      if (result.unlockedAchievements && result.unlockedAchievements.length > 0) {
        setAchievementQueue((prev) => [...prev, ...(result.unlockedAchievements ?? [])]);
      }

      toast.success('다이어리가 작성되었습니다!');
      setIsEditMode(false);
    },
    onError: (_error, _variables, mutationContext) => {
      if (mutationContext?.viewerScope
        && isViewerQueryScopeCurrent(mutationContext.viewerScope)) {
        toast.error('다이어리 저장에 실패했습니다.');
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: (params: { id: number; data: SaveDiaryRequest }) => updateDiary(params),
    onMutate: (): DiaryMutationContext => ({ viewerScope }),
    onSuccess: async (_result, variables, mutationContext) => {
      const scope = mutationContext?.viewerScope;
      if (!scope || !isViewerQueryScopeCurrent(scope)) return;

      const diaryId = variables.id;

      if (diaryForm.photoFiles.length > 0) {
        const uploadResult = await handleImageUpload(diaryId, diaryForm.photoFiles, scope);
        if (!isViewerQueryScopeCurrent(scope)) return;

        if (uploadResult.photos.length > 0) {
          const allPhotos = [...(diaryForm.photoStoragePaths || []), ...uploadResult.photos];
          await updateDiary({
            id: diaryId,
            data: {
              ...variables.data,
              photos: allPhotos,
              ticketVerificationToken: undefined,
            },
          });
          if (!isViewerQueryScopeCurrent(scope)) return;
        }

        await openSeatViewSelectionDialog(diaryId, uploadResult.candidates, scope);
        if (!isViewerQueryScopeCurrent(scope)) return;
      }

      await refreshDiaryQueries(scope);
      if (!isViewerQueryScopeCurrent(scope)) return;

      toast.success('다이어리가 수정되었습니다!');
      setIsEditMode(false);
    },
    onError: (_error, _variables, mutationContext) => {
      if (mutationContext?.viewerScope
        && isViewerQueryScopeCurrent(mutationContext.viewerScope)) {
        toast.error('다이어리 수정에 실패했습니다.');
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteDiary(id),
    onMutate: (): DiaryMutationContext => ({ viewerScope }),
    onSuccess: async (_result, _variables, mutationContext) => {
      const scope = mutationContext?.viewerScope;
      if (!scope || !isViewerQueryScopeCurrent(scope)) return;

      await queryClient.invalidateQueries({ queryKey: PRIVATE_QUERY_KEYS.diaries(scope), refetchType: 'active' });
      if (!isViewerQueryScopeCurrent(scope)) return;
      await queryClient.refetchQueries({ queryKey: PRIVATE_QUERY_KEYS.diaries(scope) });
      if (!isViewerQueryScopeCurrent(scope)) return;
      await queryClient.invalidateQueries({ queryKey: PRIVATE_QUERY_KEYS.diaryStatistics(scope) });
      if (!isViewerQueryScopeCurrent(scope)) return;

      toast.success('다이어리가 삭제되었습니다.');
      setIsEditMode(false);
      resetForm();
    },
    onError: (_error, _variables, mutationContext) => {
      if (mutationContext?.viewerScope
        && isViewerQueryScopeCurrent(mutationContext.viewerScope)) {
        toast.error('다이어리 삭제에 실패했습니다.');
      }
    },
  });

  const handleSeatViewSelectionSubmit = async (candidateIds: number[]) => {
    const scope = seatViewSelectionState.viewerScope ?? viewerScope;
    if (!seatViewSelectionState.diaryId || !isViewerQueryScopeCurrent(scope)) {
      finishSeatViewSelectionDialog();
      return;
    }

    setSeatViewSelectionState((prev) => ({ ...prev, submitting: true }));
    try {
      await submitSeatViewSelections(seatViewSelectionState.diaryId, candidateIds);
      if (!isViewerQueryScopeCurrent(scope)) return;
      toast.success(
        candidateIds.length > 0
          ? '시야뷰가 검토 대기 상태로 제출되었습니다.'
          : '공개 시야뷰 제출을 건너뛰었습니다.'
      );
      finishSeatViewSelectionDialog();
    } catch (error) {
      if (!isViewerQueryScopeCurrent(scope)) return;
      toast.error('시야뷰 제출 처리에 실패했습니다.');
      setSeatViewSelectionState((prev) => ({ ...prev, submitting: false }));
    }
  };

  const toggleSeatViewCandidate = (candidateId: number, checked: boolean) => {
    setSeatViewSelectionState((prev) => {
      const candidate = prev.candidates.find((item) => item.id === candidateId);
      if (!candidate || !candidate.shareEligible || prev.submitting) {
        return prev;
      }

      const nextSelectedIds = checked
        ? [...prev.selectedIds, candidateId]
        : prev.selectedIds.filter((id) => id !== candidateId);

      return {
        ...prev,
        selectedIds: Array.from(new Set(nextSelectedIds)),
      };
    });
  };

  const handleSaveDiary = async () => {
    if (!isDiaryFormForCurrentViewer) return;

    const validation = validateForm(effectiveDiaryForm);
    if (!validation.valid) {
      toast.error(validation.error ?? '입력값을 확인해주세요.');
      return;
    }

    const game = effectiveAvailableGames.find((g: Game) => g.id === effectiveDiaryForm.gameId);
    const isAttended = effectiveDiaryForm.type === 'attended';

    const entry: SaveDiaryRequest = {
      date: dateStr,
      type: effectiveDiaryForm.type,
      emoji: effectiveDiaryForm.emoji,
      emojiName: effectiveDiaryForm.emojiName,
      winningName: isAttended ? effectiveDiaryForm.winningName : null,
      gameId: effectiveDiaryForm.gameId,
      memo: isAttended ? effectiveDiaryForm.memo : '',
      photos: isAttended ? effectiveDiaryForm.photoStoragePaths : [],
      team: game ? `${game.homeTeam} vs ${game.awayTeam}` : '',
      stadium: game?.stadium || '',
      section: isAttended ? effectiveDiaryForm.section : '',
      block: isAttended ? effectiveDiaryForm.block : '',
      seatRow: isAttended ? effectiveDiaryForm.seatRow : '',
      seatNumber: isAttended ? effectiveDiaryForm.seatNumber : '',
      ticketVerificationToken: isAttended ? effectiveDiaryForm.ticketVerificationToken : undefined,
    };

    if (selectedDiary) {
      updateMutation.mutate({
        id: selectedDiary.id,
        data: entry,
      });
    } else {
      saveMutation.mutate(entry);
    }
  };

  const dismissCurrentAchievement = () => {
    setAchievementQueue((prev) => prev.slice(1));
  };

  const handleDeleteDiary = async () => {
    if (!selectedDiary) return;
    const scope = viewerScope;
    const confirmed = await confirm({
      title: '다이어리 삭제',
      description: '정말로 이 다이어리를 삭제하시겠습니까?',
      confirmLabel: '삭제',
      variant: 'destructive',
    });
    if (confirmed && isViewerQueryScopeCurrent(scope)) {
      deleteMutation.mutate(selectedDiary.id);
    }
  };

  const visibleSeatViewSelectionState = seatViewSelectionState.viewerScope
    && (seatViewSelectionState.viewerScope.viewerId !== viewerScope.viewerId
      || seatViewSelectionState.viewerScope.sessionEpoch !== viewerScope.sessionEpoch)
    ? createEmptySeatViewSelectionState()
    : seatViewSelectionState;

  return {
    selectedDate,
    currentMonth,
    setCurrentMonth,
    isEditMode,
    setIsEditMode,
    dateStr,
    selectedDiary,
    availableGames: effectiveAvailableGames,
    gamesLoading: visualQaStateOverride ? false : gamesLoading,
    diaryForm: effectiveDiaryForm,
    updateForm,
    handlePhotoUpload,
    removePhoto,
    handleDateSelect,
    handleSaveDiary,
    handleDeleteDiary,
    saveMutation,
    updateMutation,
    deleteMutation,
    diaryEntries: effectiveDiaryEntries,
    entriesLoading: visualQaStateOverride ? false : entriesLoading,
    seatViewSelectionState: visibleSeatViewSelectionState,
    toggleSeatViewCandidate,
    handleSeatViewSelectionConfirm: () =>
      handleSeatViewSelectionSubmit(seatViewSelectionState.selectedIds),
    handleSeatViewSelectionSkip: () => handleSeatViewSelectionSubmit([]),
    currentAchievement: visualQaStateOverride
      ? visualQaStateOverride.currentAchievement ?? null
      : isAchievementQueueForCurrentScope ? achievementQueue[0] ?? null : null,
    dismissCurrentAchievement,
  };
};
