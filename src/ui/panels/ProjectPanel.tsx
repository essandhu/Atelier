'use client';

import { Fragment } from 'react';
import type { Project } from '@/content/projects/schemas';
import { PanelFrame } from '@/ui/panels/PanelFrame';
import { describeRepository } from '@/ui/repository-facts';

export interface ProjectPanelProps {
  project: Project;
  onClose: () => void;
}

const sectionLabel: React.CSSProperties = {
  fontFamily: 'var(--font-title)',
  fontSize: '0.8rem',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: 'rgb(var(--panel-ink-rgb) / 0.74)',
  marginBottom: '0.25rem',
};

const sectionStyle: React.CSSProperties = {
  marginTop: '1.25rem',
};

const bodyStyle: React.CSSProperties = {
  fontSize: '1rem',
  lineHeight: 1.6,
};

const Section = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <section style={sectionStyle}>
    <div style={sectionLabel}>{label}</div>
    <div style={bodyStyle}>{children}</div>
  </section>
);

export const ProjectPanel = ({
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
          <ul
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.4rem',
              padding: 0,
              margin: 0,
              listStyle: 'none',
            }}
          >
            {project.stack.map((s) => (
              <li
                key={s}
                style={{
                  padding: '0.2rem 0.6rem',
                  fontSize: '0.8rem',
                  borderRadius: '999px',
                  border: '1px solid rgb(var(--panel-ink-rgb) / 0.18)',
                  color: 'rgb(var(--panel-ink-rgb) / 0.82)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {s}
              </li>
            ))}
          </ul>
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
            <dl
              data-testid="repository-facts"
              style={{
                display: 'grid',
                gridTemplateColumns: 'max-content 1fr',
                columnGap: '1rem',
                margin: 0,
              }}
            >
              {facts.map(({ label, value }) => (
                <Fragment key={label}>
                  <dt style={{ color: 'rgb(var(--panel-ink-rgb) / 0.74)' }}>
                    {label}
                  </dt>
                  <dd style={{ margin: 0 }}>{value}</dd>
                </Fragment>
              ))}
            </dl>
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
