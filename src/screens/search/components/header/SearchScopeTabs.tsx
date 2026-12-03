import React, { useEffect, useRef } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';

import type { TabItem } from '@/components-next/common/tabs';
import { useTailwind } from '@/theme/useTailwind';

type SearchScopeTabsProps = {
  items: TabItem[];
  activeTabId: string;
  onTabPress: (tabId: string) => void;
  compact?: boolean;
};

export const SearchScopeTabs = ({
  items,
  activeTabId,
  onTabPress,
  compact = false,
}: SearchScopeTabsProps) => {
  const tailwind = useTailwind();
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});

  useEffect(() => {
    const x = offsets.current[activeTabId];
    const inset = compact ? 8 : 16;
    if (x !== undefined) scrollRef.current?.scrollTo({ x: Math.max(0, x - inset), animated: true });
  }, [activeTabId, compact]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={tailwind.style('grow-0')}
      contentContainerStyle={tailwind.style(
        compact ? 'px-2 pb-1 gap-1.5' : 'px-4 pt-1 pb-3 gap-2',
      )}>
      {items.map(item => {
        const isActive = item.id === activeTabId;
        return (
          <Pressable
            key={item.id}
            onLayout={e => (offsets.current[item.id] = e.nativeEvent.layout.x)}
            onPress={() => onTabPress(item.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            style={({ pressed }) =>
              tailwind.style(
                'rounded-full flex-row items-center justify-center',
                compact ? 'h-7 px-2.5' : 'h-8 px-3.5',
                isActive ? 'bg-gray-950' : 'bg-gray-100',
                pressed && 'opacity-70',
              )
            }>
            <Text
              style={tailwind.style(
                'font-inter-medium-24',
                compact ? 'text-[13px] leading-[18px]' : 'text-[15px] leading-[20px]',
                isActive ? (tailwind.isDark ? 'text-gray-50' : 'text-white') : 'text-gray-950',
              )}>
              {item.label}
              {item.count ? (
                <Text
                  style={tailwind.style(
                    'font-inter-normal-20',
                    isActive ? 'text-gray-500' : 'text-gray-700',
                  )}>
                  {` ${item.count}`}
                </Text>
              ) : null}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};
