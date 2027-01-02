'use client';

import { Component, Suspense, type ReactNode } from 'react';

interface ModelBoundaryProps {
  /** Placeholder geometry, shown while loading and if the model fails. */
  fallback: ReactNode;
  children: ReactNode;
}

/** A model that is slow or broken shows its placeholder, not an empty scene. */
export class ModelBoundary extends Component<
  ModelBoundaryProps,
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: Error): void {
    console.error('[ModelBoundary] model failed to load', error.message);
  }

  override render(): ReactNode {
    if (this.state.failed) return this.props.fallback;
    return (
      <Suspense fallback={this.props.fallback}>{this.props.children}</Suspense>
    );
  }
}
