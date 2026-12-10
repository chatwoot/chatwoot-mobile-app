import { Channel } from './common/Channel';
import type { TwilioContentTemplates, WhatsAppMessageTemplate } from './MessageTemplate';

export type Inbox = {
  id: number;
  avatarUrl: string;
  channelId: number;
  name: string;
  channelType: Channel;
  phoneNumber: string;
  email?: string;
  medium: string;
  additionalAttributes?: {
    agentReplyTimeWindowMessage?: string;
  };
  provider?: string;
  voiceEnabled?: boolean;
  messageTemplates?: WhatsAppMessageTemplate[];
  contentTemplates?: TwilioContentTemplates;
};
