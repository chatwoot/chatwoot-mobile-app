import { replaceMentionValues } from '../mentions-input';

const MENTION_TRIGGER = '@';
const TEAM_ID_PREFIX = 'team:';
const USER_ID_PATTERN = /^\d+$/;
const TEAM_ID_PATTERN = /^team:(\d+)$/;

export const getTeamMentionId = (teamId: number) => `${TEAM_ID_PREFIX}${teamId}`;

const MARKDOWN_SPECIAL_CHARS = /[`*\\~[\]_]/g;
const WORD_CHAR = /\w/;

// Escapes Markdown characters in the label; underscores inside words stay as is.
const escapeLabel = (label: string) =>
  label.replace(MARKDOWN_SPECIAL_CHARS, (char, index: number) =>
    char === '_' && WORD_CHAR.test(label[index - 1] ?? '') && WORD_CHAR.test(label[index + 1] ?? '')
      ? char
      : `\\${char}`,
  );

const buildMentionLink = (type: 'user' | 'team', id: string, name: string) =>
  `[${escapeLabel(`@${name}`)}](mention://${type}/${id}/${encodeURIComponent(name)})`;

export const toMentionMarkdown = (content: string) =>
  replaceMentionValues(content, ({ original, trigger, name, id }) => {
    if (trigger !== MENTION_TRIGGER) {
      return original;
    }
    if (USER_ID_PATTERN.test(id)) {
      return buildMentionLink('user', id, name);
    }
    const teamMatch = TEAM_ID_PATTERN.exec(id);
    if (teamMatch) {
      return buildMentionLink('team', teamMatch[1], name);
    }
    return original;
  });
