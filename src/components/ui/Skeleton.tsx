import React from 'react';
import { cn } from '../../lib/utils';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
    rounded?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | 'full';
}

const ROUNDED_MAP: Record<NonNullable<SkeletonProps['rounded']>, string> = {
    sm: 'rounded-sm',
    md: 'rounded-md',
    lg: 'rounded-lg',
    xl: 'rounded-xl',
    '2xl': 'rounded-2xl',
    '3xl': 'rounded-3xl',
    '4xl': 'rounded-4xl',
    full: 'rounded-full',
};

/**
 * Theme-aware shimmer skeleton placeholder.
 */
export function Skeleton({
    className,
    rounded = '2xl',
    ...props
}: SkeletonProps) {
    return (
        <div
            aria-hidden="true"
            className={cn('skeleton-shimmer select-none', ROUNDED_MAP[rounded], className)}
            {...props}
        />
    );
}

interface SkeletonRevealProps {
    loading: boolean;
    skeleton: React.ReactNode;
    children: React.ReactNode;
    className?: string;
}

/**
 * Renders `skeleton` while loading and smoothly fades/settles in `children` once ready.
 */
export function SkeletonReveal({
    loading,
    skeleton,
    children,
    className,
}: SkeletonRevealProps) {
    if (loading) {
        return <div className={className}>{skeleton}</div>;
    }

    return <div className={cn('skeleton-reveal-enter', className)}>{children}</div>;
}
