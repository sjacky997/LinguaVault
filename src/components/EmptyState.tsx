import type { ComponentChildren } from 'preact';

interface EmptyStateProps {
  icon?: string;
  title: string;
  children?: ComponentChildren;
}

export function EmptyState({ icon = '✦', title, children }: EmptyStateProps) {
  return (
    <div class="empty-state">
      <div class="empty-state-icon" aria-hidden="true">
        {icon}
      </div>
      <h2 class="empty-state-title">{title}</h2>
      {children ? <div class="empty-state-body">{children}</div> : null}
    </div>
  );
}
