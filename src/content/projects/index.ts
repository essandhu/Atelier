import { artisanProject } from '@/content/projects/artisan';
import { atelierProject } from '@/content/projects/atelier';
import { clarityProject } from '@/content/projects/clarity';
import { ledgerServiceProject } from '@/content/projects/ledger-service';
import { notchProject } from '@/content/projects/notch';
import { sentinelProject } from '@/content/projects/sentinel';
import { synapseOmsProject } from '@/content/projects/synapse-oms';
import { twitchChatLabProject } from '@/content/projects/twitch-chat-lab';
import type { Project } from '@/content/projects/schemas';

// The first is the open book, and the rest are stacked from the top down.
// Order is the on-desk Tab order: stack[0] gets tabIndex 100, stack[1] → 101,
// etc. ProjectBookStack caps at MAX_BOOKS (stack-config.ts, derived from
// TAB_ORDER.projectBookMax).
const projects: Project[] = [
  atelierProject,
  artisanProject,
  notchProject,
  twitchChatLabProject,
  sentinelProject,
  synapseOmsProject,
  ledgerServiceProject,
  clarityProject,
];

export default projects;
