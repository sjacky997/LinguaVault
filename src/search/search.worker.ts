import { SearchIndex } from './searchIndex';
import type { SearchWorkerRequest, SearchWorkerResponse } from './types';

interface WorkerScope {
  onmessage: ((event: MessageEvent<SearchWorkerRequest>) => void) | null;
  postMessage: (message: SearchWorkerResponse) => void;
}

const workerScope = self as unknown as WorkerScope;
let index = new SearchIndex([]);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '搜尋索引發生未知錯誤。';
}

workerScope.onmessage = (event) => {
  const request = event.data;

  if (request.type === 'build') {
    const started = performance.now();
    try {
      const next = new SearchIndex(request.entries);
      index = next;
      workerScope.postMessage({
        type: 'ready',
        requestId: request.requestId,
        documentCount: next.documentCount,
        durationMs: performance.now() - started,
      });
    } catch (error) {
      workerScope.postMessage({
        type: 'error',
        requestId: request.requestId,
        phase: 'build',
        message: errorMessage(error),
      });
    }
    return;
  }

  const started = performance.now();
  try {
    const results = index.search(request.query, {
      languageId: request.languageId,
      foldDiacritics: request.foldDiacritics,
    });
    workerScope.postMessage({
      type: 'results',
      requestId: request.requestId,
      results,
      durationMs: performance.now() - started,
    });
  } catch (error) {
    workerScope.postMessage({
      type: 'error',
      requestId: request.requestId,
      phase: 'search',
      message: errorMessage(error),
    });
  }
};
