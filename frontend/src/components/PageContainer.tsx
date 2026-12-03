import { ReactNode } from 'react';

export interface PageContainerProps {
  variant: 'narrow' | 'wide';
  className?: string;
  children: ReactNode;
}

export function PageContainer({
  variant,
  className = '',
  children,
}: PageContainerProps) {
  const widthClass = variant === 'narrow' ? 'max-w-3xl mx-auto w-full' : 'w-full';
  return (
    <div className={`${widthClass} flex flex-col ${className}`}>
      {children}
    </div>
  );
}
