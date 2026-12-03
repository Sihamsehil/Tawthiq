import { ReactNode } from 'react';
import { ICONS } from '../lib/icons';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: typeof ICONS.info;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  icon: Icon = ICONS.info,
  action,
}: EmptyStateProps) {
  return (
    <div className="rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
      <div className="w-12 h-12 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface-variant">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="max-w-md flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-lg text-light-on-surface">{title}</h2>
        <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
      </div>
      {action}
    </div>
  );
}
