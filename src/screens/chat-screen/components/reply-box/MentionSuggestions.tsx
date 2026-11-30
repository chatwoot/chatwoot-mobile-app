import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';

import { Tabs, type TabItem } from '@/components-next/common/tabs';
import i18n from '@/i18n';
import { SearchScopeTabs } from '@/screens/search/components/header/SearchScopeTabs';
import { useTailwind } from '@/theme/useTailwind';
import type { Agent, Team } from '@/types';
import { IOS_DESIGN } from '@/utils';

import type { Suggestion } from './mentions-input';
import { MentionUser } from './MentionUser';
import { getTeamMentionId } from './utils/mentionMarkdown';

type MentionFilter = 'all' | 'agents' | 'teams';

type MentionSuggestionsProps = {
  keyword: string;
  agents: Agent[];
  teams: Team[];
  composer: boolean;
  onSuggestionPress: (suggestion: Suggestion) => void;
  onDismiss: () => void;
};

const useLiquidGlass = Platform.OS === 'ios' && isLiquidGlassAvailable();
const CARD_RADIUS = 13;
const MAX_CARD_HEIGHT = 240;
const MAX_CARD_HEIGHT_RATIO = 0.3;

const isMentionFilter = (value: string): value is MentionFilter =>
  value === 'all' || value === 'agents' || value === 'teams';

export const MentionSuggestions = ({
  keyword,
  agents,
  teams,
  composer,
  onSuggestionPress,
  onDismiss,
}: MentionSuggestionsProps) => {
  const tailwind = useTailwind();
  const { height: windowHeight } = useWindowDimensions();
  const [activeFilter, setActiveFilter] = useState<MentionFilter>('all');

  const normalizedKeyword = keyword.trim().toLocaleLowerCase();
  const matchingAgents = agents.filter(agent =>
    agent.name?.toLocaleLowerCase().includes(normalizedKeyword),
  );
  const matchingTeams = teams.filter(team =>
    team.name.toLocaleLowerCase().includes(normalizedKeyword),
  );

  if (matchingAgents.length === 0 && matchingTeams.length === 0) {
    return null;
  }

  const tabItems: TabItem[] = [
    { id: 'all', label: i18n.t('CONVERSATION.MENTION.ALL') },
    { id: 'agents', label: i18n.t('CONVERSATION.MENTION.AGENTS'), count: matchingAgents.length },
    { id: 'teams', label: i18n.t('CONVERSATION.MENTION.TEAMS'), count: matchingTeams.length },
  ];
  const onTabPress = (tabId: string) => {
    if (isMentionFilter(tabId)) {
      setActiveFilter(tabId);
    }
  };

  const showAgents = activeFilter !== 'teams' && matchingAgents.length > 0;
  const showTeams = activeFilter !== 'agents' && matchingTeams.length > 0;
  const showHeaders = activeFilter === 'all';
  const sectionHeaderStyle = tailwind.style(
    'font-inter-580-24 uppercase text-[11px] leading-4 tracking-[0.66px] text-gray-700 pt-3 pb-1',
  );

  return (
    <>
      {composer ? null : (
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={onDismiss}
          style={styles.outsideArea}
        />
      )}
      <View
        style={[
          tailwind.style(
            'rounded-[13px]',
            useLiquidGlass ? '' : 'bg-white border-t border-gray-200',
            composer
              ? 'relative mx-4 mt-2'
              : 'absolute bottom-full left-0 right-0 mb-2 min-w-[240px]',
          ),
          { maxHeight: Math.min(MAX_CARD_HEIGHT, windowHeight * MAX_CARD_HEIGHT_RATIO) },
          useLiquidGlass ? null : styles.listShadow,
        ]}>
        {useLiquidGlass ? (
          <GlassView
            colorScheme={tailwind.isDark ? 'dark' : 'light'}
            glassEffectStyle="regular"
            style={[StyleSheet.absoluteFill, { borderRadius: CARD_RADIUS }]}
          />
        ) : null}
        <View style={tailwind.style(IOS_DESIGN ? 'pt-2' : 'px-2 pt-2')}>
          {IOS_DESIGN ? (
            <SearchScopeTabs
              compact
              items={tabItems}
              activeTabId={activeFilter}
              onTabPress={onTabPress}
            />
          ) : (
            <Tabs items={tabItems} activeTabId={activeFilter} onTabPress={onTabPress} />
          )}
        </View>
        <ScrollView
          keyboardShouldPersistTaps="always"
          style={tailwind.style('shrink')}
          contentContainerStyle={tailwind.style('px-2')}>
          {!showAgents && !showTeams ? (
            <Text
              style={tailwind.style('py-4 text-center text-sm font-inter-normal-20 text-gray-700')}>
              {i18n.t('CONVERSATION.MENTION.NO_RESULTS')}
            </Text>
          ) : null}
          {showAgents && showHeaders ? (
            <Text style={sectionHeaderStyle}>{i18n.t('CONVERSATION.MENTION.AGENTS')}</Text>
          ) : null}
          {showAgents
            ? matchingAgents.map(agent => (
                <MentionUser
                  key={`user-${agent.id}`}
                  name={agent.name ?? ''}
                  thumbnail={agent.thumbnail}
                  lastItem={false}
                  onPress={() =>
                    onSuggestionPress({ id: String(agent.id), name: agent.name ?? '' })
                  }
                />
              ))
            : null}
          {showTeams && showHeaders ? (
            <Text style={sectionHeaderStyle}>{i18n.t('CONVERSATION.MENTION.TEAMS')}</Text>
          ) : null}
          {showTeams
            ? matchingTeams.map(team => (
                <MentionUser
                  key={`team-${team.id}`}
                  name={team.name}
                  lastItem={false}
                  onPress={() =>
                    onSuggestionPress({ id: getTeamMentionId(team.id), name: team.name })
                  }
                />
              ))
            : null}
        </ScrollView>
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  outsideArea: {
    position: 'absolute',
    top: -4000,
    bottom: '100%',
    left: -2000,
    right: -2000,
  },
  listShadow:
    Platform.select({
      ios: {
        shadowColor: '#00000040',
        shadowOffset: { width: 0, height: 0.15 },
        shadowRadius: 2,
        shadowOpacity: 0.35,
        elevation: 2,
      },
      android: {
        elevation: 4,
      },
    }) || {},
});
