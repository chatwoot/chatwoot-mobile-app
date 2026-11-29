import { useTailwind } from '@/theme/useTailwind';
import React, { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Clipboard from '@react-native-clipboard/clipboard';
import * as Sentry from '@sentry/react-native';
import * as DropdownMenu from 'zeego/dropdown-menu';

import { CaretRight, ChevronUpDownIcon, SearchIcon } from '@/svg-icons';
import { AttributeListType } from '@/types';
import { Icon } from '@/components-next/common/icon';
import { Sheet, SheetRef } from '@/components-next/common/sheet/Sheet';
import { showToast } from '@/utils/toastUtils';
import { formatAttributeValue } from '@/utils/attributeUtils';
import { expandTabs } from '@/utils/expandTabs';
import { IOS_DESIGN } from '@/utils';
import { useIsInDetailPane } from '@/navigation/split/SplitViewContext';
import i18n from '@/i18n';

type AttributeItemProps = {
  listItem: AttributeListType;
  index: number;
  isLastItem: boolean;
};

const AttributeItem = (props: AttributeItemProps) => {
  const tailwind = useTailwind();
  const { listItem, index, isLastItem } = props;

  const handlePress = () => {
    copyAttributeValue(listItem.title, formattedValue);
  };

  const formattedDate = useMemo(() => {
    return listItem.subtitle ? new Date(listItem.subtitle).toLocaleDateString() : '';
  }, [listItem.subtitle]);

  const formattedValue = useMemo(() => {
    if (listItem.type === 'date') {
      return formattedDate;
    }
    if (listItem.type === 'checkbox') {
      return listItem.subtitle ? 'Yes' : 'No';
    }
    return formatAttributeValue(listItem.subtitle);
  }, [listItem.type, listItem.subtitle, formattedDate]);

  return (
    <Pressable
      onPress={handlePress}
      key={index}
      style={({ pressed }) => [
        tailwind.style(
          pressed ? 'bg-gray-100' : '',
          index === 0 ? 'rounded-t-[13px]' : '',
          isLastItem ? 'rounded-b-[13px]' : '',
        ),
      ]}>
      <Animated.View style={tailwind.style('flex flex-row items-center px-3')}>
        {listItem.icon ? (
          <Animated.View>
            <Icon icon={listItem.icon} size={24} />
          </Animated.View>
        ) : null}
        <Animated.View
          style={tailwind.style(
            'flex-1 flex-row items-center justify-between py-[11px]',
            listItem.icon ? 'ml-3' : '',
            !isLastItem ? 'border-b-[1px] border-b-blackA-A3' : '',
          )}>
          <Animated.View>
            <Animated.Text
              style={tailwind.style(
                'text-base font-inter-420-20 leading-[22px] tracking-[0.16px] text-gray-950',
              )}>
              {listItem.title}
            </Animated.Text>
          </Animated.View>
          <Animated.View style={tailwind.style('flex flex-row items-center max-w-[200px]')}>
            <Animated.Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={tailwind.style(
                'text-base font-inter-normal-20 leading-[22px] tracking-[0.16px] overflow-hidden',
                listItem.subtitleType === 'light' ? 'text-gray-900' : 'text-gray-950',
                listItem.type === 'link' ? 'text-blue-800 underline' : '',
              )}>
              {expandTabs(formattedValue)}
            </Animated.Text>
            {listItem.hasChevron ? <Icon icon={<CaretRight />} size={20} /> : null}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
};

// zeego MenuItemTitle types include web props.
const MenuItemTitle = DropdownMenu.ItemTitle as unknown as React.FC<{ children: string }>;
const SEARCHABLE_OPTION_COUNT = 8;

const copyAttributeValue = (title: string | undefined, value: string) => {
  if (!value) return;
  try {
    Clipboard.setString(value);
    showToast({ message: `${title} copied to clipboard` });
  } catch (error) {
    Sentry.captureException(error);
  }
};

const ListAttributeItem = (props: AttributeItemProps) => {
  const tailwind = useTailwind();
  const { listItem, index, isLastItem } = props;
  const sheetRef = useRef<SheetRef>(null);
  const [query, setQuery] = useState('');
  const options = useMemo(() => listItem.options || [], [listItem.options]);
  const currentValue = formatAttributeValue(listItem.subtitle);
  const hasValue = currentValue.length > 0;
  const valueColor = tailwind.color(hasValue ? 'text-gray-950' : 'text-gray-600');

  const visibleOptions = useMemo(
    () => options.filter(option => option.toLowerCase().includes(query.trim().toLowerCase())),
    [options, query],
  );

  const rowContent = (
    <Animated.View style={tailwind.style('flex flex-row items-center px-3')}>
      {listItem.icon ? (
        <Animated.View>
          <Icon icon={listItem.icon} size={24} />
        </Animated.View>
      ) : null}
      <Animated.View
        style={tailwind.style(
          'flex-1 flex-row items-center justify-between py-[11px]',
          listItem.icon ? 'ml-3' : '',
          !isLastItem ? 'border-b-[1px] border-b-blackA-A3' : '',
        )}>
        <Animated.View>
          <Animated.Text
            style={tailwind.style(
              'text-base font-inter-420-20 leading-[22px] tracking-[0.16px] text-gray-950',
            )}>
            {listItem.title}
          </Animated.Text>
        </Animated.View>
        <Animated.View style={tailwind.style('flex flex-row items-center max-w-[200px] gap-1')}>
          <Animated.Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[
              tailwind.style(
                'text-base font-inter-normal-20 leading-[22px] tracking-[0.16px] overflow-hidden shrink',
              ),
              { color: valueColor },
            ]}>
            {hasValue ? expandTabs(currentValue) : i18n.t('CONTACT_DETAILS.SELECT_OPTION')}
          </Animated.Text>
          <Icon icon={<ChevronUpDownIcon stroke={valueColor} />} size={14} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );

  if (Platform.OS === 'ios') {
    return (
      <View
        style={tailwind.style(
          index === 0 ? 'rounded-t-[13px]' : '',
          isLastItem ? 'rounded-b-[13px]' : '',
          listItem.isUpdating ? 'opacity-60' : '',
        )}>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild disabled={listItem.isUpdating}>
            <View accessibilityRole="button" accessibilityLabel={listItem.title}>
              {rowContent}
            </View>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content>
            {options.map(option => (
              <DropdownMenu.CheckboxItem
                key={option}
                value={currentValue === option ? 'on' : 'off'}
                onValueChange={() => listItem.onSelect?.(option)}>
                <DropdownMenu.ItemIndicator />
                <MenuItemTitle>{option}</MenuItemTitle>
              </DropdownMenu.CheckboxItem>
            ))}
            {hasValue ? (
              <DropdownMenu.Group>
                <DropdownMenu.Item
                  key="copy"
                  onSelect={() => copyAttributeValue(listItem.title, currentValue)}>
                  <MenuItemTitle>{i18n.t('CONTACT_DETAILS.COPY_VALUE')}</MenuItemTitle>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  key="clear"
                  destructive
                  onSelect={() => listItem.onSelect?.(null)}>
                  <MenuItemTitle>{i18n.t('CONTACT_DETAILS.CLEAR_OPTION')}</MenuItemTitle>
                </DropdownMenu.Item>
              </DropdownMenu.Group>
            ) : null}
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </View>
    );
  }

  return (
    <>
      <Pressable
        onPress={() => sheetRef.current?.present()}
        disabled={listItem.isUpdating}
        accessibilityRole="button"
        accessibilityLabel={listItem.title}
        style={({ pressed }) => [
          tailwind.style(
            pressed ? 'bg-gray-100' : '',
            index === 0 ? 'rounded-t-[13px]' : '',
            isLastItem ? 'rounded-b-[13px]' : '',
            listItem.isUpdating ? 'opacity-60' : '',
          ),
        ]}>
        {rowContent}
      </Pressable>
      <Sheet ref={sheetRef} detents={[0.7]} scrollable onDismiss={() => setQuery('')}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={tailwind.style('pb-6')}>
          <View style={tailwind.style('px-6 pt-1 pb-2.5 flex-row items-center justify-between')}>
            <Text style={tailwind.style('text-[17px] font-inter-semibold-20 text-gray-950 flex-1')}>
              {listItem.title}
            </Text>
            {hasValue ? (
              <View style={tailwind.style('flex-row items-center gap-4')}>
                <Pressable
                  onPress={() => {
                    copyAttributeValue(listItem.title, currentValue);
                    sheetRef.current?.dismiss();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={i18n.t('CONTACT_DETAILS.COPY_VALUE')}>
                  <Text style={tailwind.style('text-sm font-inter-medium-24 text-blue-800')}>
                    {i18n.t('CONTACT_DETAILS.COPY_VALUE')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    listItem.onSelect?.(null);
                    sheetRef.current?.dismiss();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={i18n.t('CONTACT_DETAILS.CLEAR_OPTION')}>
                  <Text style={tailwind.style('text-sm font-inter-medium-24 text-ruby-800')}>
                    {i18n.t('CONTACT_DETAILS.CLEAR_OPTION')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
          {options.length > SEARCHABLE_OPTION_COUNT ? (
            <View
              style={tailwind.style(
                'mx-4 mb-2 h-11 px-4 rounded-full bg-gray-100 flex-row items-center gap-2.5',
              )}>
              <Icon icon={<SearchIcon stroke={tailwind.color('text-gray-700')} />} size={16} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={i18n.t('CONTACT_DETAILS.SEARCH_OPTIONS', {
                  count: options.length,
                })}
                placeholderTextColor={tailwind.color('text-gray-700')}
                style={tailwind.style('flex-1 p-0 text-[15px] font-inter-420-20 text-gray-950')}
              />
            </View>
          ) : null}
          {visibleOptions.map(option => {
            const isSelected = currentValue === option;
            return (
              <Pressable
                key={option}
                onPress={() => {
                  listItem.onSelect?.(option);
                  sheetRef.current?.dismiss();
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                style={({ pressed }) =>
                  tailwind.style(
                    'h-[52px] px-6 flex-row items-center gap-4',
                    pressed && 'bg-gray-100',
                  )
                }>
                <View
                  style={tailwind.style(
                    'h-5 w-5 rounded-full border-2 items-center justify-center',
                    isSelected ? 'border-blue-800' : 'border-gray-700',
                  )}>
                  {isSelected ? (
                    <View style={tailwind.style('h-2.5 w-2.5 rounded-full bg-blue-800')} />
                  ) : null}
                </View>
                <Text style={tailwind.style('flex-1 text-base font-inter-420-20 text-gray-950')}>
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
    </>
  );
};

type AttributeListProps = {
  sectionTitle?: string;
  list: AttributeListType[];
};
export const AttributeList = (props: AttributeListProps) => {
  const tailwind = useTailwind();
  const isInPane = useIsInDetailPane() || IOS_DESIGN;
  const { list, sectionTitle } = props;
  const visibleList = list.filter(
    listItem =>
      !listItem.disabled &&
      ((listItem.type === 'list' &&
        Boolean(listItem.onSelect) &&
        (listItem.options?.length ?? 0) > 0) ||
        (listItem.subtitle !== undefined && listItem.subtitle !== null)),
  );

  return (
    <Animated.View>
      {sectionTitle ? (
        <Animated.View style={tailwind.style('pl-4 pb-3')}>
          <Animated.Text
            style={tailwind.style(
              'text-sm font-inter-medium-24 leading-[16px] tracking-[0.32px] text-gray-700',
            )}>
            {sectionTitle}
          </Animated.Text>
        </Animated.View>
      ) : null}
      <Animated.View
        style={[
          tailwind.style('rounded-[13px] mx-4 bg-white'),
          isInPane ? null : styles.listShadow,
        ]}>
        {visibleList.map((listItem, index) => {
          const isEditableList =
            listItem.type === 'list' &&
            Boolean(listItem.onSelect) &&
            (listItem.options?.length ?? 0) > 0;
          const isLastItem = index === visibleList.length - 1;
          return isEditableList ? (
            <ListAttributeItem key={listItem.key ?? index} {...{ listItem, index, isLastItem }} />
          ) : (
            <AttributeItem key={listItem.key ?? index} {...{ listItem, index, isLastItem }} />
          );
        })}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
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
    }) || {}, // Add fallback empty object
});
