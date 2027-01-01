import { EmptyState } from '../components/EmptyState';

export function NotFoundPage() {
  return (
    <div class="page">
      <EmptyState icon="？" title="找不到這個頁面">
        <p>這個網址沒有對應的頁面，可能是連結有誤。</p>
        <p>
          <a class="text-link" href="#/">
            回到 Dashboard
          </a>
        </p>
      </EmptyState>
    </div>
  );
}
