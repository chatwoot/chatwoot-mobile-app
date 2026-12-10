import { useTailwind } from '@/theme/useTailwind';
import { useMemo } from 'react';
import { Pressable, Text, ViewStyle } from 'react-native';
import Animated, {
  AnimatedStyle,
  useAnimatedStyle,
  useDerivedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Icon } from '@/components-next/common';
import {
  GlassCircleButton,
  GlassPillButton,
  LargeHeaderTitle,
  SideToolbarButton,
} from '@/components-next/side-toolbar';
import { useSideToolbar } from '@/context';
import {
  CheckedIcon,
  CloseIcon,
  ComposeIcon,
  FilterIcon,
  UncheckedIcon,
  SearchIcon,
} from '@/svg-icons';
import i18n from '@/i18n';
import { IOS_DESIGN, useIsSplitLayout, useScaleAnimation } from '@/utils';
import { useHeaderAnimation } from '@/hooks/useHeaderAnimation';
import { ConversationFilterMenu } from '../conversation-filters/ConversationFilterMenu';
import { SideLayoutListAction } from './SideLayoutListAction';

type HeaderState = 'Search' | 'Filter' | 'Select' | 'none';

export type ConversationHeaderPresenterProps = {
  currentState: HeaderState;
  isSelectedAll: boolean;
  filtersAppliedCount: number;
  onLeftIconPress: () => void;
  onRightIconPress: () => void;
  onClearFilter: () => void;
  onComposePress: () => void;
  selectedCount?: number;
};

type RightSectionProps = {
  currentState: HeaderState;
  filtersAppliedCount: number;
  onRightIconPress: () => void;
  onComposePress: () => void;
};

type LeftSlotProps = {
  currentState: HeaderState;
  isSelectedAll: boolean;
  filtersAppliedCount: number;
  onLeftIconPress: () => void;
  onClearFilter: () => void;
  handlers: Record<string, unknown>;
  animatedStyle: ViewStyle | AnimatedStyle<ViewStyle>;
};

const HeaderTitle = () => {
  const tailwind = useTailwind();
  return (
    <Animated.View style={tailwind.style('flex-2')}>
      <Text
        numberOfLines={1}
        style={tailwind.style(
          'text-[17px] font-inter-medium-24 tracking-[0.32px] leading-[17px] text-center text-gray-950',
        )}>
        {i18n.t('CONVERSATION.HEADER.TITLE')}
      </Text>
    </Animated.View>
  );
};

const CROSSFADE_MS = 180;

const LeftSlot = ({
  currentState,
  isSelectedAll,
  filtersAppliedCount,
  onLeftIconPress,
  onClearFilter,
  handlers,
  animatedStyle,
}: LeftSlotProps) => {
  const tailwind = useTailwind();
  const searchActive = currentState === 'none';
  const clearActive = currentState === 'Filter';
  const selectActive = currentState === 'Select';

  const searchOpacity = useDerivedValue(
    () =>
      withDelay(
        searchActive ? CROSSFADE_MS : 0,
        withTiming(searchActive ? 1 : 0, { duration: CROSSFADE_MS }),
      ),
    [searchActive],
  );
  const clearOpacity = useDerivedValue(
    () =>
      withDelay(
        clearActive ? CROSSFADE_MS : 0,
        withTiming(clearActive ? 1 : 0, { duration: CROSSFADE_MS }),
      ),
    [clearActive],
  );
  const selectOpacity = useDerivedValue(
    () =>
      withDelay(
        selectActive ? CROSSFADE_MS : 0,
        withTiming(selectActive ? 1 : 0, { duration: CROSSFADE_MS }),
      ),
    [selectActive],
  );

  const searchStyle = useAnimatedStyle(() => ({ opacity: searchOpacity.value }));
  const clearStyle = useAnimatedStyle(() => ({ opacity: clearOpacity.value }));
  const selectStyle = useAnimatedStyle(() => ({ opacity: selectOpacity.value }));

  return (
    <Animated.View style={tailwind.style('flex-1 h-6')}>
      <Animated.View
        style={[tailwind.style('absolute inset-0 flex-row items-center'), searchStyle]}
        pointerEvents={searchActive ? 'auto' : 'none'}>
        <Pressable onPress={onLeftIconPress} hitSlop={16}>
          <Icon size={24} icon={<SearchIcon stroke={tailwind.color('text-gray-800')} />} />
        </Pressable>
      </Animated.View>

      <Animated.View
        style={[tailwind.style('absolute inset-0 flex-row items-center'), selectStyle]}
        pointerEvents={selectActive ? 'auto' : 'none'}>
        <Pressable onPress={onLeftIconPress} hitSlop={16}>
          <Icon
            size={24}
            icon={
              isSelectedAll ? (
                <CheckedIcon />
              ) : (
                <UncheckedIcon stroke={tailwind.color('text-gray-800')} />
              )
            }
          />
        </Pressable>
      </Animated.View>

      <Animated.View
        style={[tailwind.style('absolute inset-0 flex-row items-center'), clearStyle]}
        pointerEvents={clearActive ? 'auto' : 'none'}>
        <Pressable onPress={onClearFilter} disabled={filtersAppliedCount === 0} {...handlers}>
          <Animated.View style={animatedStyle}>
            <Text
              style={tailwind.style(
                'text-md font-inter-medium-24 leading-[17px] tracking-[0.24px]',
                filtersAppliedCount === 0 ? 'text-gray-700' : 'text-blue-800',
              )}>
              {i18n.t('CONVERSATION.HEADER.CLEAR_FILTER')}
              {filtersAppliedCount > 0 ? ` (${filtersAppliedCount})` : ''}
            </Text>
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
};

const RightSection = ({
  currentState,
  filtersAppliedCount,
  onRightIconPress,
  onComposePress,
}: RightSectionProps) => {
  const tailwind = useTailwind();
  const { entering, exiting } = useHeaderAnimation();
  const isModal = currentState === 'Filter' || currentState === 'Select';

  return (
    <Animated.View style={tailwind.style('flex-1 flex-row items-center justify-end gap-5')}>
      {isModal ? null : (
        <Animated.View exiting={exiting} entering={entering}>
          <Pressable
            onPress={onComposePress}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={i18n.t('NEW_CONVERSATION.OPEN')}>
            <Icon size={24} icon={<ComposeIcon stroke={tailwind.color('text-gray-800')} />} />
          </Pressable>
        </Animated.View>
      )}
      <Pressable onPress={onRightIconPress} hitSlop={16}>
        {currentState === 'Filter' || currentState === 'Select' ? (
          <Animated.View exiting={exiting} entering={entering}>
            <Icon size={24} icon={<CloseIcon />} />
          </Animated.View>
        ) : (
          <Animated.View exiting={exiting} entering={entering}>
            {filtersAppliedCount > 0 && (
              <Animated.View
                style={tailwind.style(
                  'absolute z-10 -right-0.5 h-2.5 w-2.5 rounded-full bg-blue-800',
                )}
              />
            )}
            <Icon size={24} icon={<FilterIcon />} />
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
};

export const ConversationHeaderPresenter = ({
  currentState,
  isSelectedAll,
  filtersAppliedCount,
  onLeftIconPress,
  onRightIconPress,
  onClearFilter,
  onComposePress,
  selectedCount = 0,
}: ConversationHeaderPresenterProps) => {
  const tailwind = useTailwind();
  const { handlers, animatedStyle } = useScaleAnimation();
  const isModal = currentState === 'Filter' || currentState === 'Select';

  const isSplit = useIsSplitLayout();
  const actionItems = useMemo(
    () =>
      isModal ? (
        <SideToolbarButton
          icon={<CloseIcon stroke={tailwind.color('text-gray-950')} />}
          onPress={onRightIconPress}
          accessibilityLabel={i18n.t('CONVERSATION.HEADER.CLOSE')}
        />
      ) : (
        <>
          <SideToolbarButton
            icon={<SearchIcon stroke={tailwind.color('text-gray-950')} />}
            onPress={onLeftIconPress}
            accessibilityLabel={i18n.t('CONVERSATION.HEADER.SEARCH')}
          />
          <ConversationFilterMenu>
            <SideToolbarButton
              icon={<FilterIcon stroke={tailwind.color('text-gray-950')} />}
              showBadge={filtersAppliedCount > 0}
              accessibilityLabel={i18n.t('CONVERSATION.HEADER.FILTER')}
            />
          </ConversationFilterMenu>
          <SideToolbarButton
            icon={<ComposeIcon stroke={tailwind.color('text-gray-950')} />}
            onPress={onComposePress}
            accessibilityLabel={i18n.t('NEW_CONVERSATION.OPEN')}
          />
        </>
      ),
    [isModal, filtersAppliedCount, onLeftIconPress, onRightIconPress, onComposePress, tailwind],
  );
  const isSideLayout = useSideToolbar(actionItems, !isSplit);

  if ((isSplit || (IOS_DESIGN && !isSideLayout)) && currentState === 'Select') {
    return (
      <Animated.View style={tailwind.style('flex flex-row items-center px-4 pt-1 pb-3')}>
        <Animated.View style={tailwind.style('w-[124px] flex-row items-center')}>
          <GlassPillButton
            label={i18n.t(
              isSelectedAll
                ? 'CONVERSATION.HEADER.DESELECT_ALL'
                : 'CONVERSATION.HEADER.SELECT_ALL_TITLE',
            )}
            onPress={onLeftIconPress}
          />
        </Animated.View>
        <Text
          numberOfLines={1}
          accessibilityRole="header"
          style={tailwind.style(
            'flex-1 text-[17px] leading-[22px] font-inter-semibold-20 text-center text-gray-950',
          )}>
          {selectedCount > 0
            ? i18n.t('CONVERSATION.HEADER.SELECTED_COUNT', { count: selectedCount })
            : i18n.t('CONVERSATION.HEADER.SELECT_ITEMS')}
        </Text>
        <Animated.View style={tailwind.style('w-[124px] flex-row items-center justify-end')}>
          <GlassPillButton label={i18n.t('CONVERSATION.HEADER.DONE')} onPress={onRightIconPress} />
        </Animated.View>
      </Animated.View>
    );
  }

  if (isSplit || (IOS_DESIGN && !isSideLayout)) {
    return (
      <Animated.View style={tailwind.style('flex flex-row items-center px-4 pt-1 pb-3')}>
        <Animated.View style={tailwind.style('w-24 flex-row items-center')}>
          {currentState === 'Filter' ? (
            <GlassPillButton
              label={i18n.t('CONVERSATION.HEADER.CLEAR_FILTER')}
              onPress={onClearFilter}
              disabled={filtersAppliedCount === 0}
              count={filtersAppliedCount}
            />
          ) : (
            <GlassCircleButton
              icon={<SearchIcon stroke={tailwind.color('text-gray-950')} />}
              onPress={onLeftIconPress}
              accessibilityLabel={i18n.t('CONVERSATION.HEADER.SEARCH')}
            />
          )}
        </Animated.View>
        <HeaderTitle />
        <Animated.View style={tailwind.style('w-24 flex-row items-center justify-end gap-2')}>
          {isModal ? (
            <GlassCircleButton
              icon={<CloseIcon stroke={tailwind.color('text-gray-950')} />}
              onPress={onRightIconPress}
              accessibilityLabel={i18n.t('CONVERSATION.HEADER.CLOSE')}
            />
          ) : (
            <>
              <ConversationFilterMenu>
                <GlassCircleButton
                  icon={<FilterIcon stroke={tailwind.color('text-gray-950')} />}
                  showBadge={filtersAppliedCount > 0}
                  accessibilityLabel={i18n.t('CONVERSATION.HEADER.FILTER')}
                />
              </ConversationFilterMenu>
              <GlassCircleButton
                icon={<ComposeIcon stroke={tailwind.color('text-gray-950')} />}
                onPress={onComposePress}
                accessibilityLabel={i18n.t('NEW_CONVERSATION.OPEN')}
              />
            </>
          )}
        </Animated.View>
      </Animated.View>
    );
  }

  if (isSideLayout) {
    return (
      <Animated.View style={tailwind.style('flex flex-row items-center gap-3 px-4 pt-2 pb-3')}>
        <LargeHeaderTitle
          title={
            currentState !== 'Select'
              ? i18n.t('CONVERSATION.HEADER.TITLE')
              : selectedCount > 0
                ? i18n.t('CONVERSATION.HEADER.SELECTED_COUNT', { count: selectedCount })
                : i18n.t('CONVERSATION.HEADER.SELECT_ITEMS')
          }
        />
        <SideLayoutListAction
          currentState={currentState}
          isSelectedAll={isSelectedAll}
          filtersAppliedCount={filtersAppliedCount}
          onLeftIconPress={onLeftIconPress}
          onClearFilter={onClearFilter}
        />
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[tailwind.style('flex flex-row justify-between items-center px-4 pt-2 pb-[12px]')]}>
      <LeftSlot
        currentState={currentState}
        isSelectedAll={isSelectedAll}
        filtersAppliedCount={filtersAppliedCount}
        onLeftIconPress={onLeftIconPress}
        onClearFilter={onClearFilter}
        handlers={handlers}
        animatedStyle={animatedStyle}
      />
      <HeaderTitle />
      <RightSection
        currentState={currentState}
        filtersAppliedCount={filtersAppliedCount}
        onRightIconPress={onRightIconPress}
        onComposePress={onComposePress}
      />
    </Animated.View>
  );
};
