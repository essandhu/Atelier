'use client';

import '@/styles/picture-book.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from 'lucide-react';
import type { Picture, Pictures, Project } from '@/content/projects/schemas';
import { useMediaQuery } from '@/lib/use-narrow-viewport';
import { headStore } from '@/store/head-store';
import { usePrefsStore } from '@/store/prefs-store';
import { captureFrame, DemoVideo, StillFrame } from '@/ui/panels/DemoVideo';
import { PanelFrame } from '@/ui/panels/PanelFrame';
import { usePanelSurface } from '@/ui/panels/panel-surface';
import {
  RepositoryList,
  Section,
  StackList,
} from '@/ui/panels/project-sections';
import { useMoreBelow } from '@/ui/panels/scrolling';
import { describeRepository } from '@/ui/repository-facts';

export interface PictureBookProps {
  project: Project;
  pictures: Pictures;
  onClose: () => void;
}

interface PageProps {
  project: Project;
  pictures: Pictures;
  titleId: string;
  isShown: boolean;
}

type Page = (props: PageProps) => React.ReactElement;

const Figure = ({ picture }: { picture: Picture }): React.ReactElement => (
  <figure>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={picture.src}
      width={picture.width}
      height={picture.height}
      alt={picture.alt}
    />
    {picture.title || picture.caption ? (
      <figcaption>
        {picture.title ? <h3>{picture.title}</h3> : null}
        {picture.caption}
      </figcaption>
    ) : null}
  </figure>
);

const Links = ({ links }: Pick<Project, 'links'>): React.ReactElement => (
  <ul className="picture-book-links">
    {links.map((l) => (
      <li key={l.href}>
        <a href={l.href} target="_blank" rel="noopener noreferrer">
          {l.label}
        </a>
      </li>
    ))}
  </ul>
);

const Demo: Page = ({ pictures, isShown }) => (
  <figure>
    <DemoVideo demo={pictures.demo} isShown={isShown} />
    <figcaption>{pictures.demo.caption}</figcaption>
  </figure>
);

const Title: Page = ({ project, titleId }) => (
  <div className="picture-book-title">
    <h2 id={titleId}>{project.title}</h2>
    <p>{project.summary}</p>
    <Links links={project.links} />
  </div>
);

/** What a printed book has at the top of its pages. The dialog says it too. */
const Running = ({ children }: { children: string }): React.ReactElement => (
  <div aria-hidden className="picture-book-running">
    {children}
  </div>
);

const HowLeft: Page = ({ project, pictures }) => (
  <>
    <Running>{project.title}</Running>
    <Figure picture={pictures.how[0]} />
    <p>{project.approach}</p>
  </>
);

const HowRight: Page = ({ pictures }) => (
  <>
    <Running>How it works</Running>
    <Figure picture={pictures.how[1]} />
  </>
);

const DetailsLeft: Page = ({ project, pictures }) => (
  <>
    <Running>{project.title}</Running>
    <Section label="Problem">{project.problem}</Section>
    <Section label="Outcome">{project.outcome}</Section>
    {pictures.outcome ? <Figure picture={pictures.outcome} /> : null}
  </>
);

const DetailsRight: Page = ({ project }) => {
  const facts = project.github ? describeRepository(project.github) : [];
  return (
    <>
      <Running>Details</Running>
      <Section label="Role">{project.role}</Section>
      <Section label="Stack">
        <StackList stack={project.stack} />
      </Section>
      {facts.length > 0 ? (
        <Section label="On GitHub">
          <RepositoryList facts={facts} />
        </Section>
      ) : null}
      <Links links={project.links} />
    </>
  );
};

const SPREADS: readonly { name: string; left: Page; right: Page }[] = [
  { name: 'See it', left: Demo, right: Title },
  { name: 'How it works', left: HowLeft, right: HowRight },
  { name: 'Details', left: DetailsLeft, right: DetailsRight },
];
const LAST = SPREADS.length - 1;

/** How far a finger or a trackpad moves sideways to turn a page, in pixels. */
const SWIPE_PX = 48;
/** A trackpad keeps sending for a while after one swipe. */
const WHEEL_REST_MS = 180;

interface Turn {
  from: number;
  to: number;
  /** How far down the old spread was scrolled. */
  scrolled: number;
  frame: string;
}

/**
 * A project as a short book: see it, how it works, details. With room for two
 * pages side by side, a leaf turns between them. Otherwise left and right go
 * below each other, and the visitor swipes from one to the next.
 */
export const PictureBook = ({
  project,
  pictures,
  onClose,
}: PictureBookProps): React.ReactElement => {
  const isOnObject = usePanelSurface() === 'object';
  const isWide = useMediaQuery(
    '(min-width: 800px) and (min-aspect-ratio: 1/1)',
  );
  const isSpread = isOnObject || isWide;
  const reducedMotion = usePrefsStore((s) => s.reducedMotion);
  const [at, setAt] = useState(0);
  const [turn, setTurn] = useState<Turn | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const titleId = `project-panel-${project.id}-title`;

  const goTo = useCallback(
    (to: number): void => {
      if (to < 0 || to > LAST || to === at) return;
      if (!isSpread) {
        const el = strip.current;
        el?.scrollTo({
          left: to * el.clientWidth,
          behavior: reducedMotion ? 'instant' : 'smooth',
        });
        return;
      }
      if (!reducedMotion) {
        setTurn({
          from: at,
          to,
          scrolled:
            root.current?.querySelector('[data-page-scroll]')?.scrollTop ?? 0,
          frame: captureFrame(root.current?.querySelector('video') ?? null),
        });
      }
      setAt(to);
    },
    [at, isSpread, reducedMotion],
  );

  useEffect(() => {
    headStore.getState().setTurnsPages(true);
    return () => headStore.getState().setTurnsPages(false);
  }, []);

  // On the document, because on an object the dialog itself has the focus.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!by) return;
      event.preventDefault();
      goTo(at + by);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [at, goTo]);

  const parts = { project, pictures, titleId };
  const closeSide = at === 0 ? 'left' : at === LAST ? 'right' : undefined;
  return (
    <PanelFrame
      titleId={titleId}
      ariaLabel={`${project.title} details`}
      onClose={onClose}
      maxWidth={isSpread ? '74rem' : undefined}
      pages={{ closeSide }}
    >
      <div
        ref={root}
        className="picture-book"
        data-testid={`project-panel-${project.id}`}
        data-layout={isSpread ? 'spread' : 'single'}
      >
        {isSpread ? (
          <Spread
            at={at}
            parts={parts}
            turn={turn}
            onTurned={() => setTurn(null)}
            goTo={goTo}
          />
        ) : (
          <div
            ref={strip}
            className="picture-book-strip"
            onScroll={({ currentTarget: el }) => {
              const nearest = Math.round(el.scrollLeft / el.clientWidth);
              if (nearest !== at && SPREADS[nearest]) setAt(nearest);
            }}
          >
            {SPREADS.map(({ name, left: Left, right: Right }, i) => (
              <Scroller key={name} name={name} isShown={i === at}>
                <Left {...parts} isShown={i === at} />
                <Right {...parts} isShown={i === at} />
              </Scroller>
            ))}
          </div>
        )}
        <nav aria-label="Pages">
          <TurnButton by={-1} at={at} goTo={goTo} />
          <ol>
            {SPREADS.map(({ name }, i) => (
              <li key={name}>
                <button
                  type="button"
                  aria-current={i === at ? 'page' : undefined}
                  onClick={() => goTo(i)}
                >
                  {name}
                </button>
              </li>
            ))}
          </ol>
          <TurnButton by={1} at={at} goTo={goTo} />
        </nav>
        <div className="sr-only" role="status">
          {`Page ${at + 1} of ${SPREADS.length}: ${SPREADS[at]!.name}`}
        </div>
      </div>
    </PanelFrame>
  );
};

const TurnButton = ({
  by,
  at,
  goTo,
}: {
  by: 1 | -1;
  at: number;
  goTo: (to: number) => void;
}): React.ReactElement => {
  const canTurn = at + by >= 0 && at + by <= LAST;
  return (
    <button
      type="button"
      className="picture-book-turn"
      aria-label={by > 0 ? 'Next page' : 'Previous page'}
      // Not `disabled`, which would drop the focus on the last page.
      aria-disabled={!canTurn}
      onClick={() => goTo(at + by)}
      {...(canTurn && {
        'data-head-target': by > 0 ? 'next' : 'previous',
        'data-head-side': by > 0 ? 'right' : 'left',
      })}
    >
      {by > 0 ? <ChevronRightIcon /> : <ChevronLeftIcon />}
    </button>
  );
};

/** One page that scrolls if it has to, and says so. */
const Scroller = ({
  name,
  isShown,
  children,
  ...events
}: {
  name: string;
  isShown: boolean;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLDivElement>): React.ReactElement => {
  const ref = useRef<HTMLDivElement>(null);
  const { hasMoreBelow, update } = useMoreBelow(ref, name);

  // Another spread starts at its top.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [name]);

  return (
    <div className="picture-book-page" inert={!isShown}>
      <div
        {...events}
        ref={ref}
        className="picture-book-scroll"
        role="group"
        aria-label={name}
        tabIndex={0}
        data-page-scroll={isShown || undefined}
        data-head-scroll={isShown || undefined}
        onScroll={(event) => {
          event.stopPropagation();
          update();
        }}
      >
        {children}
      </div>
      <div
        aria-hidden
        data-testid="scroll-cue"
        className="picture-book-cue"
        hidden={!hasMoreBelow}
      >
        <ChevronDownIcon size={20} />
      </div>
    </div>
  );
};

const Spread = ({
  at,
  parts,
  turn,
  onTurned,
  goTo,
}: {
  at: number;
  parts: Omit<PageProps, 'isShown'>;
  turn: Turn | null;
  onTurned: () => void;
  goTo: (to: number) => void;
}): React.ReactElement => {
  const { name, left: Left, right: Right } = SPREADS[at]!;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const wheel = useRef({ moved: 0, hasTurned: false, last: 0 });

  const onWheel = ({ deltaX, deltaY, timeStamp }: React.WheelEvent): void => {
    const w = wheel.current;
    if (timeStamp - w.last > WHEEL_REST_MS) {
      w.moved = 0;
      w.hasTurned = false;
    }
    w.last = timeStamp;
    if (w.hasTurned || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    w.moved += deltaX;
    if (Math.abs(w.moved) < SWIPE_PX) return;
    w.hasTurned = true;
    goTo(at + Math.sign(w.moved));
  };

  return (
    <div className="picture-book-spread">
      <Scroller
        name={name}
        isShown
        onWheel={onWheel}
        onTouchStart={({ touches }) => {
          const finger = touches[0];
          touch.current = finger
            ? { x: finger.clientX, y: finger.clientY }
            : null;
        }}
        onTouchEnd={({ changedTouches }) => {
          const finger = changedTouches[0];
          if (!touch.current || !finger) return;
          const x = finger.clientX - touch.current.x;
          const y = finger.clientY - touch.current.y;
          touch.current = null;
          if (Math.abs(x) < SWIPE_PX || Math.abs(x) < Math.abs(y) * 1.5) return;
          goTo(at - Math.sign(x));
        }}
      >
        {/* The key starts the demo over, and resets what was scrolled. */}
        <div key={`left ${at}`} className="picture-book-half">
          <Left {...parts} isShown />
        </div>
        <div key={`right ${at}`} className="picture-book-half">
          <Right {...parts} isShown />
        </div>
      </Scroller>
      {turn ? (
        <TurningLeaf
          key={`${turn.from} ${turn.to}`}
          turn={turn}
          parts={parts}
          onTurned={onTurned}
        />
      ) : null}
    </div>
  );
};

/**
 * The new spread is already there. Over it lie copies of the old one: the half
 * that stays until the leaf lands on it, and the leaf itself, which has the
 * other old half on its front and the new one on its back.
 */
const TurningLeaf = ({
  turn: { from, to, scrolled, frame },
  parts,
  onTurned,
}: {
  turn: Turn;
  parts: Omit<PageProps, 'isShown'>;
  onTurned: () => void;
}): React.ReactElement => {
  const isForward = to > from;
  const old = SPREADS[from]!;
  const next = SPREADS[to]!;
  const [Stays, Front, Back] = isForward
    ? [old.left, old.right, next.left]
    : [old.right, old.left, next.right];
  // The title's id must stay unique.
  const copies = { ...parts, titleId: '', isShown: false };
  const copy = (Part: Page, offset: number, still: string) => (
    <StillFrame.Provider value={still}>
      <div
        className="picture-book-half"
        style={{ transform: `translateY(${-offset}px)` }}
      >
        <Part {...copies} />
      </div>
    </StillFrame.Provider>
  );
  return (
    <div
      inert
      aria-hidden
      className="picture-book-turning"
      data-direction={isForward ? 'forward' : 'back'}
    >
      <div className="picture-book-stays">{copy(Stays, scrolled, frame)}</div>
      <div
        className="picture-book-leaf"
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) onTurned();
        }}
      >
        <div className="picture-book-front">{copy(Front, scrolled, frame)}</div>
        <div className="picture-book-back">{copy(Back, 0, '')}</div>
      </div>
    </div>
  );
};
