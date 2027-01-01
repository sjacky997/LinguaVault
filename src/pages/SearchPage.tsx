import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export function SearchPage() {
  return (
    <div class="page">
      <PageHeader
        title="搜尋"
        description="輸入任何已收錄的詞或字，跨欄位找出不同語言的釋義與對應詞條。"
      />
      <EmptyState icon="⌕" title="搜尋功能將在 M4 上線">
        <p>
          索引會涵蓋詞彙、讀音、釋義、例句、同義詞、反義詞、用法與標籤，並以 Web Worker
          在背景建立，目標是 1,000 筆詞條下 200ms 內回應。
        </p>
        <p>搜尋結果會按語言分組，並在詞條詳情顯示跨語言的概念連結。</p>
      </EmptyState>
    </div>
  );
}
