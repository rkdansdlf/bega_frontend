import { getApiErrorMessage } from '../utils/errorUtils';
import { compressImage } from '../utils/imageCompression';
import type {
  FinalizeMediaUploadResponse,
  InitMediaUploadRequest,
  InitMediaUploadResponse,
  MediaDomain,
} from '../types/media';
import {
  getAuthOperationRevision,
  getAuthSessionEpoch,
  isAuthLogoutPending,
  subscribeAuthOperationRevision,
} from './authSessionGeneration';
import { privateDelete, privatePost } from './privateClient';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const STORAGE_UPLOAD_TIMEOUT_MS = 60_000;
const MEDIA_PREPARATION_TIMEOUT_MS = 60_000;

export interface MediaUploadOptions {
  signal?: AbortSignal;
  isCurrent?: () => boolean;
}

const normalizeMediaUploadOptions = (
  optionsOrIsCurrent?: MediaUploadOptions | (() => boolean),
  cancelSignal?: AbortSignal,
): MediaUploadOptions => {
  if (typeof optionsOrIsCurrent === 'function') {
    return {
      isCurrent: optionsOrIsCurrent,
      signal: cancelSignal,
    };
  }
  return {
    isCurrent: optionsOrIsCurrent?.isCurrent,
    signal: optionsOrIsCurrent?.signal ?? cancelSignal,
  };
};

function throwIfUploadCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new Error('업로드가 취소되었습니다.');
}

function waitForPreparation<T>(work: Promise<T>, signal?: AbortSignal, onTimeout?: () => void): Promise<T> {
  throwIfUploadCancelled(signal);
  return new Promise<T>((resolve, reject) => {
    const cancel = () => finish(() => reject(new Error('업로드가 취소되었습니다.')));
    const timer = setTimeout(() => {
      onTimeout?.();
      finish(() => reject(new Error('이미지 준비 시간이 초과되었습니다.')));
    }, MEDIA_PREPARATION_TIMEOUT_MS);
    const finish = (complete: () => void) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      complete();
    };
    signal?.addEventListener('abort', cancel, { once: true });
    work.then(value => finish(() => resolve(value)), error => finish(() => reject(error)));
  });
}

async function getImageDimensions(file: File, signal?: AbortSignal): Promise<{ width: number; height: number }> {
  if (typeof document === 'undefined') {
    throw new Error('이미지 업로드는 브라우저 환경에서만 지원됩니다.');
  }

  const objectUrl = URL.createObjectURL(file);
  let nextImage: HTMLImageElement | null = null;
  try {
    nextImage = new Image();
    const imageElement = nextImage;
    const image = await waitForPreparation(new Promise<HTMLImageElement>((resolve, reject) => {
      imageElement.onload = () => resolve(imageElement);
      imageElement.onerror = () => reject(new Error('이미지 크기를 확인할 수 없습니다.'));
      imageElement.src = objectUrl;
    }), signal);
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  } finally {
    // Drop the handlers so the decoded image can be collected, then release the blob URL.
    if (nextImage) {
      nextImage.onload = null;
      nextImage.onerror = null;
    }
    URL.revokeObjectURL(objectUrl);
  }
}

async function uploadToPresignedUrl(
  uploadUrl: string,
  requiredHeaders: Record<string, string>,
  file: File,
  signal?: AbortSignal,
): Promise<void> {
  throwIfUploadCancelled(signal);
  const controller = new AbortController();
  let timedOut = false;
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => {
    if (!controller.signal.aborted) {
      timedOut = true;
      controller.abort();
    }
  }, STORAGE_UPLOAD_TIMEOUT_MS);
  try {
    const response = await fetch(uploadUrl, {
      method: 'PUT',
      headers: requiredHeaders,
      body: file,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`스토리지 업로드 실패 (${response.status})`);
    }
  } catch (error) {
    if (timedOut) throw new Error('스토리지 업로드 시간이 초과되었습니다.');
    throwIfUploadCancelled(signal);
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

const UPLOAD_SESSION_CHANGED_MESSAGE = 'Upload cancelled because the viewer session changed.';

const isUploadSessionCurrent = (
  sessionEpoch: number,
  operationRevision: number,
  isCurrent?: () => boolean,
): boolean => getAuthSessionEpoch() === sessionEpoch
  && getAuthOperationRevision() === operationRevision
  && !isAuthLogoutPending()
  && (!isCurrent || isCurrent());

const assertUploadSessionCurrent = (
  sessionEpoch: number,
  operationRevision: number,
  isCurrent?: () => boolean,
): void => {
  if (!isUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent)) {
    throw new Error(UPLOAD_SESSION_CHANGED_MESSAGE);
  }
};

async function uploadMediaFileInternal(
  domain: MediaDomain,
  file: File,
  options: MediaUploadOptions,
  onFailure?: (error: Error) => void,
): Promise<FinalizeMediaUploadResponse> {
  const { isCurrent, signal: cancelSignal } = options;
  const sessionEpoch = getAuthSessionEpoch();
  const operationRevision = getAuthOperationRevision();
  // abortController stops in-flight requests (session change OR caller cancel);
  // cleanupController only trips on a session change so the best-effort asset
  // delete still runs after a caller-initiated cancel.
  const abortController = new AbortController();
  const cleanupController = new AbortController();
  const abortForCancel = () => abortController.abort();
  const unsubscribeFromAuthOperationRevision = subscribeAuthOperationRevision((revision) => {
    if (revision === operationRevision) return;
    abortController.abort();
    cleanupController.abort();
  });
  if (cancelSignal?.aborted) abortForCancel();
  else cancelSignal?.addEventListener('abort', abortForCancel, { once: true });
  let assetId: number | null = null;
  try {
    throwIfUploadCancelled(cancelSignal);
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    const compressionController = new AbortController();
    const cancelCompression = () => compressionController.abort();
    abortController.signal.addEventListener('abort', cancelCompression, { once: true });
    let fileToUpload: File;
    try {
      fileToUpload = await waitForPreparation(compressImage(file, {
        maxSizeMB: 1,
        maxWidthOrHeight: 1920,
        initialQuality: 0.82,
        useWebWorker: true,
        signal: compressionController.signal,
      }), abortController.signal, cancelCompression);
    } finally {
      abortController.signal.removeEventListener('abort', cancelCompression);
    }
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    throwIfUploadCancelled(cancelSignal);
    const dimensions = await getImageDimensions(fileToUpload, abortController.signal);
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    throwIfUploadCancelled(cancelSignal);

    const initPayload: InitMediaUploadRequest = {
      domain,
      fileName: fileToUpload.name,
      contentType: fileToUpload.type || 'application/octet-stream',
      contentLength: fileToUpload.size,
      width: dimensions.width,
      height: dimensions.height,
    };

    const initResponse = await privatePost<ApiEnvelope<InitMediaUploadResponse>, InitMediaUploadRequest>(
      '/media/uploads/init',
      initPayload,
      { signal: abortController.signal },
    );

    if (!initResponse.success || !initResponse.data) {
      throw new Error(initResponse.message || '미디어 업로드 준비에 실패했습니다.');
    }

    assetId = initResponse.data.assetId;
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    throwIfUploadCancelled(cancelSignal);
    await uploadToPresignedUrl(
      initResponse.data.uploadUrl,
      initResponse.data.requiredHeaders || {},
      fileToUpload,
      abortController.signal,
    );
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    throwIfUploadCancelled(cancelSignal);

    const finalizeResponse = await privatePost<ApiEnvelope<FinalizeMediaUploadResponse>>(
      `/media/uploads/${assetId}/finalize`,
      undefined,
      { signal: abortController.signal },
    );
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    throwIfUploadCancelled(cancelSignal);

    if (!finalizeResponse.success || !finalizeResponse.data) {
      throw new Error(finalizeResponse.message || '미디어 업로드 완료 처리에 실패했습니다.');
    }

    return finalizeResponse.data;
  } catch (error: unknown) {
    const sessionIsCurrent = isUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    const uploadError = !sessionIsCurrent
      ? new Error(UPLOAD_SESSION_CHANGED_MESSAGE)
      : new Error(getApiErrorMessage(error, '미디어 업로드에 실패했습니다.'));
    onFailure?.(uploadError);
    if (assetId != null && sessionIsCurrent) {
      try {
        await privateDelete(`/media/uploads/${assetId}`, { signal: cleanupController.signal });
      } catch {
        // Best effort cleanup only.
      }
    }
    throw uploadError;
  } finally {
    unsubscribeFromAuthOperationRevision();
    cancelSignal?.removeEventListener('abort', abortForCancel);
  }
}

export async function uploadMediaFile(
  domain: MediaDomain,
  file: File,
  optionsOrIsCurrent?: MediaUploadOptions | (() => boolean),
  cancelSignal?: AbortSignal,
): Promise<FinalizeMediaUploadResponse> {
  return uploadMediaFileInternal(
    domain,
    file,
    normalizeMediaUploadOptions(optionsOrIsCurrent, cancelSignal),
  );
}

export async function uploadMediaFiles(
  domain: MediaDomain,
  files: File[],
  optionsOrIsCurrent?: MediaUploadOptions | (() => boolean),
): Promise<FinalizeMediaUploadResponse[]> {
  const options = normalizeMediaUploadOptions(optionsOrIsCurrent);
  throwIfUploadCancelled(options.signal);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  options.signal?.addEventListener('abort', cancel, { once: true });
  const completedAssetIds = new Set<number>();
  let failed = false;
  let firstError: unknown;
  const cleanupAsset = (assetId: number) => {
    const canCleanup = !options.isCurrent || options.isCurrent();
    if (!canCleanup || isAuthLogoutPending()) {
      return Promise.resolve();
    }
    return privateDelete(`/media/uploads/${assetId}`).catch(() => {});
  };
  const cleanupCompletedAssets = async () => {
    const ids = [...completedAssetIds];
    completedAssetIds.clear();
    if (ids.length === 0) return;
    await Promise.all(ids.map(cleanupAsset));
  };
  try {
    const results = await Promise.all(files.map(async (file) => {
      try {
        const result = await uploadMediaFileInternal(
          domain,
          file,
          { signal: controller.signal, isCurrent: options.isCurrent },
          (error) => {
            failed = true;
            if (firstError === undefined) firstError = error;
            controller.abort();
          },
        );
        if (failed || controller.signal.aborted) {
          await cleanupAsset(result.assetId);
          throw firstError ?? new Error('업로드가 취소되었습니다.');
        }
        completedAssetIds.add(result.assetId);
        return result;
      } catch (error) {
        failed = true;
        if (firstError === undefined) firstError = error;
        controller.abort();
        throw error;
      }
    }));
    if (failed || controller.signal.aborted) {
      await cleanupCompletedAssets();
      throw firstError ?? new Error('업로드가 취소되었습니다.');
    }
    return results;
  } catch (error) {
    failed = true;
    controller.abort();
    await cleanupCompletedAssets();
    throw firstError ?? error;
  } finally {
    options.signal?.removeEventListener('abort', cancel);
  }
}
