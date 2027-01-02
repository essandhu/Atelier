'use client';

import type { Project } from '@/content/projects/schemas';
import { PanelFrame } from '@/ui/panels/PanelFrame';
import { PictureBook } from '@/ui/panels/PictureBook';
import {
  bodyStyle,
  RepositoryList,
  Section,
  StackList,
} from '@/ui/panels/project-sections';
import { describeRepository } from '@/ui/repository-facts';

export interface ProjectPanelProps {
  project: Project;
  onClose: () => void;
}

/** A project's page: a short picture book if it has pictures, else one text. */
export const ProjectPanel = ({
  project,
  onClose,
}: ProjectPanelProps): React.ReactElement =>
  project.pictures ? (
    <PictureBook
      project={project}
      pictures={project.pictures}
      onClose={onClose}
    />
  ) : (
    <ProjectText project={project} onClose={onClose} />
  );

const ProjectText = ({
  project,
  onClose,
}: ProjectPanelProps): React.ReactElement => {
  const facts = project.github ? describeRepository(project.github) : [];
  const titleId = `project-panel-${project.id}-title`;

  return (
    <PanelFrame
      titleId={titleId}
      ariaLabel={`${project.title} details`}
      onClose={onClose}
    >
      <div data-testid={`project-panel-${project.id}`}>
        <h2
          id={titleId}
          style={{
            fontFamily: 'var(--font-title)',
            fontSize: '1.9rem',
            fontWeight: 600,
            margin: 0,
            letterSpacing: '-0.01em',
          }}
        >
          {project.title}
        </h2>
        <p
          style={{
            ...bodyStyle,
            marginTop: '0.5rem',
            color: 'rgb(var(--panel-ink-rgb) / 0.82)',
          }}
        >
          {project.summary}
        </p>

        <Section label="Role">{project.role}</Section>
        <Section label="Problem">{project.problem}</Section>
        <Section label="Approach">{project.approach}</Section>

        <Section label="Stack">
          <StackList stack={project.stack} />
        </Section>

        <Section label="Outcome">{project.outcome}</Section>

        {project.screenshots.length > 0 ? (
          <Section label="Screenshots">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '0.6rem',
              }}
            >
              {project.screenshots.map((s) => (
                <figure key={s.src} style={{ margin: 0 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={s.src}
                    alt={s.alt}
                    style={{ width: '100%', borderRadius: '0.25rem' }}
                  />
                  {s.caption ? (
                    <figcaption
                      style={{
                        fontSize: '0.75rem',
                        color: 'rgb(var(--panel-ink-rgb) / 0.74)',
                        marginTop: '0.25rem',
                      }}
                    >
                      {s.caption}
                    </figcaption>
                  ) : null}
                </figure>
              ))}
            </div>
          </Section>
        ) : null}

        {facts.length > 0 ? (
          <Section label="On GitHub">
            <RepositoryList facts={facts} />
          </Section>
        ) : null}

        {project.links.length > 0 ? (
          <Section label="Links">
            <ul style={{ padding: 0, margin: 0, listStyle: 'none' }}>
              {project.links.map((l) => (
                <li key={l.href} style={{ marginBottom: '0.25rem' }}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: 'var(--accent)',
                      textDecoration: 'underline',
                      textUnderlineOffset: '0.2em',
                    }}
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div>
    </PanelFrame>
  );
};
