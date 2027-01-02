import { sceneStore, type ActivePanel } from '@/store/scene-store';

/** A page on another site, opened in a new tab. */
export interface PageLink {
  kind: 'link';
  id: string;
  href: string;
}

/** What happens when an object is chosen. */
export type Target = ActivePanel | PageLink;

/** The id an object uses for hover and focus. */
export const targetId = (target: Target): string =>
  target.kind === 'project' || target.kind === 'link' ? target.id : target.kind;

/** Opens a panel, or a link if no panel is in the way. */
export const choose = (target: Target): void => {
  const { phase, open } = sceneStore.getState();
  if (target.kind !== 'link') open(target);
  else if (phase === 'closed') {
    window.open(target.href, '_blank', 'noopener,noreferrer');
  }
};
