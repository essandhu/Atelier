'use client';

import { Fragment } from 'react';
import type { describeRepository } from '@/ui/repository-facts';

export const sectionLabel: React.CSSProperties = {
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

export const bodyStyle: React.CSSProperties = {
  fontSize: '1rem',
  lineHeight: 1.6,
};

export const Section = ({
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

export const StackList = ({
  stack,
}: {
  stack: readonly string[];
}): React.ReactElement => (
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
    {stack.map((s) => (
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
);

export const RepositoryList = ({
  facts,
}: {
  facts: ReturnType<typeof describeRepository>;
}): React.ReactElement => (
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
        <dt style={{ color: 'rgb(var(--panel-ink-rgb) / 0.74)' }}>{label}</dt>
        <dd style={{ margin: 0 }}>{value}</dd>
      </Fragment>
    ))}
  </dl>
);
