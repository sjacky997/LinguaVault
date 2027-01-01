import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export function GrammarPage() {
  return (
    <div class="page">
      <PageHeader
        title="語法"
        description="按語言記錄語法點：標題、結構公式、解釋與例句。"
      />
      <EmptyState icon="文" title="語法筆記將在 M6 上線">
        <p>你可以按語言新增、編輯與刪除語法點，並用標籤整理常見句型；語法量會計入 Dashboard。</p>
      </EmptyState>
    </div>
  );
}
