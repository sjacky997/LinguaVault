import type { Entry } from '../models/types';

export type SearchField =
  | 'headword'
  | 'readings'
  | 'meanings'
  | 'examples'
  | 'synonyms'
  | 'antonyms'
  | 'usage'
  | 'etymology'
  | 'tags';

export interface SearchResultItem {
  id: string;
  languageId: string;
  score: number;
  matchedFields: SearchField[];
}

export interface SearchOptions {
  languageId?: string | null;
  foldDiacritics?: boolean;
}

export interface SearchWorkerBuildRequest {
  type: 'build';
  requestId: number;
  entries: Entry[];
}

export interface SearchWorkerSearchRequest {
  type: 'search';
  requestId: number;
  query: string;
  languageId: string | null;
  foldDiacritics: boolean;
}

export type SearchWorkerRequest = SearchWorkerBuildRequest | SearchWorkerSearchRequest;

export interface SearchWorkerReadyResponse {
  type: 'ready';
  requestId: number;
  documentCount: number;
  durationMs: number;
}

export interface SearchWorkerResultsResponse {
  type: 'results';
  requestId: number;
  results: SearchResultItem[];
  durationMs: number;
}

export interface SearchWorkerErrorResponse {
  type: 'error';
  requestId: number;
  phase: 'build' | 'search';
  message: string;
}

export type SearchWorkerResponse =
  | SearchWorkerReadyResponse
  | SearchWorkerResultsResponse
  | SearchWorkerErrorResponse;
