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

async function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  if (typeof document === 'undefined') {
    throw new Error('이미지 업로드는 브라우저 환경에서만 지원됩니다.');
  }

  const objectUrl = URL.createObjectURL(file);
  let probe: HTMLImageElement | null = null;
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const nextImage = new Image();
      probe = nextImage;
      nextImage.onload = () => resolve(nextImage);
      nextImage.onerror = () => reject(new Error('이미지 크기를 확인할 수 없습니다.'));
      nextImage.src = objectUrl;
    });
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  } finally {
    // Drop the handlers so the decoded image can be collected, then release the blob URL.
    const settledProbe = probe as HTMLImageElement | null;
    if (settledProbe) {
      settledProbe.onload = null;
      settledProbe.onerror = null;
    }
    URL.revokeObjectURL(objectUrl);
  }
}

async function uploadToPresignedUrl(
  uploadUrl: string,
  requiredHeaders: Record<string, string>,
  file: File,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: requiredHeaders,
    body: file,
    signal,
  });

  if (!response.ok) {
    throw new Error(`스토리지 업로드 실패 (${response.status})`);
  }
}

const UPLOAD_SESSION_CHANGED_MESSAGE = 'Upload cancelled because the viewer session changed.';
const UPLOAD_CANCELLED_MESSAGE = 'Upload cancelled because another file in the batch failed.';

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

export async function uploadMediaFile(
  domain: MediaDomain,
  file: File,
  isCurrent?: () => boolean,
  cancelSignal?: AbortSignal,
): Promise<FinalizeMediaUploadResponse> {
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
  const assertNotCancelled = () => {
    if (cancelSignal?.aborted) throw new Error(UPLOAD_CANCELLED_MESSAGE);
  };
  let assetId: number | null = null;
  try {
    assertNotCancelled();
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    assertNotCancelled();
    const fileToUpload = await compressImage(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1920,
      initialQuality: 0.82,
      useWebWorker: true,
    });
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    assertNotCancelled();
    const dimensions = await getImageDimensions(fileToUpload);
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    assertNotCancelled();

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
    assertNotCancelled();
    await uploadToPresignedUrl(
      initResponse.data.uploadUrl,
      initResponse.data.requiredHeaders || {},
      fileToUpload,
      abortController.signal,
    );
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    assertNotCancelled();

    const finalizeResponse = await privatePost<ApiEnvelope<FinalizeMediaUploadResponse>>(
      `/media/uploads/${assetId}/finalize`,
      undefined,
      { signal: abortController.signal },
    );
    assertUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    assertNotCancelled();

    if (!finalizeResponse.success || !finalizeResponse.data) {
      throw new Error(finalizeResponse.message || '미디어 업로드 완료 처리에 실패했습니다.');
    }

    return finalizeResponse.data;
  } catch (error: unknown) {
    const sessionIsCurrent = isUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent);
    if (assetId != null && sessionIsCurrent) {
      try {
        await privateDelete(`/media/uploads/${assetId}`, { signal: cleanupController.signal });
      } catch {
        // Best effort cleanup only.
      }
    }
    if (!isUploadSessionCurrent(sessionEpoch, operationRevision, isCurrent)) {
      throw new Error(UPLOAD_SESSION_CHANGED_MESSAGE);
    }
    throw new Error(getApiErrorMessage(error, '미디어 업로드에 실패했습니다.'));
  } finally {
    unsubscribeFromAuthOperationRevision();
    cancelSignal?.removeEventListener('abort', abortForCancel);
  }
}

export async function uploadMediaFiles(
  domain: MediaDomain,
  files: File[],
  isCurrent?: () => boolean,
): Promise<FinalizeMediaUploadResponse[]> {
  // One failed file cancels its siblings: otherwise they keep uploading (and leaving
  // finalized assets nobody references) after the caller has already given up.
  const batchController = new AbortController();
  return Promise.all(files.map((file) => uploadMediaFile(domain, file, isCurrent, batchController.signal)
    .catch((error: unknown) => {
      batchController.abort();
      throw error;
    })));
}
