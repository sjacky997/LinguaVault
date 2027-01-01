import type { ComponentChildren } from 'preact';

interface PageHeaderProps {
  title: string;
  description: string;
  children?: ComponentChildren;
}

export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <header class="page-header">
      <div>
        <h1 class="page-title">{title}</h1>
        <p class="page-description">{description}</p>
      </div>
      {children ? <div class="page-actions">{children}</div> : null}
    </header>
  );
}
