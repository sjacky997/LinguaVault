import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export function FavoritesPage() {
  return (
    <div class="page">
      <PageHeader
        title="收藏"
        description="按語言分組管理你收藏的字詞，加上備註與標籤，方便日後複習。"
      />
      <EmptyState icon="♡" title="還沒有收藏">
        <p>
          在詞條詳情按一下收藏，就能把詞彙加到這裡。M5 會加入按語言分組的收藏卡片、備註編輯與取消收藏。
        </p>
      </EmptyState>
    </div>
  );
}
