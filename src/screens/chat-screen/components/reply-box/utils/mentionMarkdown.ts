import { replaceMentionValues } from '../mentions-input';

const MENTION_TRIGGER = '@';
const TEAM_ID_PREFIX = 'team:';
const USER_ID_PATTERN = /^\d+$/;
const TEAM_ID_PATTERN = /^team:(\d+)$/;

export const getTeamMentionId = (teamId: number) => `${TEAM_ID_PREFIX}${teamId}`;

const buildMentionLink = (type: 'user' | 'team', id: string, name: string) =>
  `[@${name}](mention://${type}/${id}/${encodeURIComponent(name)})`;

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
