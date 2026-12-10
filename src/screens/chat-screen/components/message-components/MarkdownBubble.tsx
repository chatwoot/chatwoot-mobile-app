import { useTailwind, ThemeTailwind } from '@/theme/useTailwind';
import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Markdown, { MarkdownIt, renderRules, type RenderRules } from 'react-native-markdown-display';
import { openURL } from '@/utils/urlUtils';
import { expandTabs } from '@/utils/expandTabs';

import { MESSAGE_VARIANTS } from '@/constants';
import { appFont } from '@/theme/appFont';
import { useAppSelector } from '@/hooks';
import { selectUserId } from '@/store/auth/authSelectors';

// Shared parser instance; the options are static.
const markdownItInstance = MarkdownIt({ linkify: true, typographer: true, breaks: true });

type MarkdownBubbleProps = {
  messageContent: string;
  variant: string;
};

const variantTextMap = {
  [MESSAGE_VARIANTS.AGENT]: 'text-gray-950',
  [MESSAGE_VARIANTS.USER]: 'text-white',
  [MESSAGE_VARIANTS.BOT]: 'text-gray-950',
  [MESSAGE_VARIANTS.TEMPLATE]: 'text-gray-950',
  [MESSAGE_VARIANTS.ERROR]: 'text-white',
  [MESSAGE_VARIANTS.PRIVATE]: 'text-amber-950',
  [MESSAGE_VARIANTS.EMAIL]: 'text-gray-950',
};

const variantFontMap: Record<string, string> = {
  [MESSAGE_VARIANTS.PRIVATE]: 'font-inter-medium-24',
};

const variantMentionPillMap: Record<string, string> = {
  [MESSAGE_VARIANTS.PRIVATE]: 'bg-amber-300',
  [MESSAGE_VARIANTS.USER]: 'bg-whiteA-A6',
  [MESSAGE_VARIANTS.ERROR]: 'bg-whiteA-A6',
};
const DEFAULT_MENTION_PILL = 'bg-blackA-A4';
const SELF_MENTION_PILL = 'bg-amber-700';
const SELF_MENTION_TEXT = 'text-[#2E1B0F]';
const MENTION_URL_PREFIX = 'mention://';
// A word joiner sets the text line height and baseline on a line that holds only a pill,
// and keeps the pill on the same line.
const LINE_STRUT = '\u2060';

const buildMarkdownRules = (userId?: number): RenderRules => {
  const selfMentionPrefix = `${MENTION_URL_PREFIX}user/${userId}/`;

  return {
    link: (node, children, parent, styles, onLinkPress) => {
      const href = String(node.attributes.href ?? '');
      if (!href.startsWith(MENTION_URL_PREFIX)) {
        return renderRules.link?.(node, children, parent, styles, onLinkPress);
      }
      const isSelf = userId != null && href.startsWith(selfMentionPrefix);
      return (
        <React.Fragment key={node.key}>
          <Text style={styles.text}>{LINE_STRUT}</Text>
          <View style={styles.mentionInset}>
            <View style={isSelf ? styles.selfMentionPill : styles.mentionPill} />
            <Text style={isSelf ? styles.selfMention : styles.mention}>
              {node.children.map(child => child.content).join('')}
            </Text>
          </View>
        </React.Fragment>
      );
    },
  };
};

const handleURL = (url: string) => {
  openURL({ URL: url });
  return true;
};

const TEXT_METRICS = { fontSize: 16, letterSpacing: 0.32, lineHeight: 22 };
const variantLineHeightMap: Record<string, number> = {
  [MESSAGE_VARIANTS.PRIVATE]: 26,
};
const MENTION_LINE_HEIGHT = 18;
// Android grows the line for a tall inline view and clips the neighbouring text, so the
// pill keeps an 18px layout box and paints beyond it. iOS clips the inline view instead.
const MENTION_PILL_INSET =
  Platform.OS === 'android'
    ? { paddingHorizontal: 7, transform: [{ translateY: 3 }] }
    : { paddingHorizontal: 7, paddingTop: 1, paddingBottom: 3, transform: [{ translateY: 2 }] };
const MENTION_PILL_BACKGROUND = {
  position: 'absolute',
  top: Platform.OS === 'android' ? -1 : 0,
  bottom: Platform.OS === 'android' ? -3 : 0,
  left: 0,
  right: 0,
  borderRadius: 5,
} as const;

const buildStyles = (variant: string, tailwind: ThemeTailwind) => {
  const textStyle = tailwind.style(variantTextMap[variant]);
  const lineHeight = variantLineHeightMap[variant] ?? TEXT_METRICS.lineHeight;
  const mentionTextStyle = { ...TEXT_METRICS, lineHeight: MENTION_LINE_HEIGHT };

  return StyleSheet.create({
    body: {
      rowGap: 12,
    },
    textgroup: tailwind.style(variantFontMap[variant] ?? ''),
    text: {
      ...TEXT_METRICS,
      lineHeight,
      ...textStyle,
    },
    strong: {
      ...appFont('Inter-600-20'),
      fontWeight: '600',
    },
    em: {
      fontStyle: 'italic',
    },
    mention: {
      ...mentionTextStyle,
      ...appFont('Inter-580-24'),
      ...textStyle,
    },
    mentionInset: MENTION_PILL_INSET,
    mentionPill: {
      ...MENTION_PILL_BACKGROUND,
      ...tailwind.style(variantMentionPillMap[variant] ?? DEFAULT_MENTION_PILL),
    },
    selfMention: {
      ...mentionTextStyle,
      ...appFont('Inter-580-24'),
      ...tailwind.style(SELF_MENTION_TEXT),
    },
    selfMentionPill: {
      ...MENTION_PILL_BACKGROUND,
      ...tailwind.style(SELF_MENTION_PILL),
    },
    blockquote: {
      backgroundColor: tailwind.color('bg-blackA-A3'),
      borderColor: tailwind.color('text-blackA-A6'),
    },
    paragraph: {
      marginTop: 0,
      marginBottom: 0,
      ...appFont('Inter-400-20'),
    },
    bullet_list: {
      minWidth: 200,
    },
    ordered_list: {
      minWidth: 200,
    },
    list_item: {
      flexDirection: 'row',
      justifyContent: 'flex-start',
      alignItems: 'center',
      ...textStyle,
    },
    bullet_list_icon: {
      marginLeft: 0,
      marginRight: 8,
      fontWeight: '900',
      ...textStyle,
    },
    ordered_list_icon: {
      marginLeft: 0,
      marginRight: 8,
      fontWeight: '900',
      ...textStyle,
    },
  });
};

// Markdown compares its props by identity, and on a miss it re-tokenises the
// message and rebuilds the Text tree beneath it. A fresh tree is a new
// attributed string on the native side, which iOS lays out again on the main
// thread. Styles are built once per variant so a re-render of the surrounding
// row does not invalidate the whole tree.
const stylesByVariant = new Map<string, ReturnType<typeof buildStyles>>();

const getStyles = (variant: string, tailwind: ThemeTailwind) => {
  const cacheKey = `${tailwind.isDark}:${variant}`;
  const cachedStyles = stylesByVariant.get(cacheKey);
  if (cachedStyles) {
    return cachedStyles;
  }

  const styles = buildStyles(variant, tailwind);
  stylesByVariant.set(cacheKey, styles);
  return styles;
};

export const MarkdownBubble = React.memo((props: MarkdownBubbleProps) => {
  const tailwind = useTailwind();
  const { variant } = props;
  const userId = useAppSelector(selectUserId);
  const rules = useMemo(() => buildMarkdownRules(userId), [userId]);
  const text = expandTabs(props.messageContent);

  return (
    <Markdown
      mergeStyle
      markdownit={markdownItInstance}
      rules={rules}
      onLinkPress={handleURL}
      style={getStyles(variant, tailwind)}>
      {text}
    </Markdown>
  );
});

MarkdownBubble.displayName = 'MarkdownBubble';
