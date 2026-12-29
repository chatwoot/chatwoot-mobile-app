import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';

import i18n from '@/i18n';
import { useTailwind } from '@/theme/useTailwind';

type Props = {
  name: string;
  onSave?: (name: string) => Promise<void>;
};

export const ContactName = ({ name, onSave }: Props) => {
  const tailwind = useTailwind();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const trimmed = draft?.trim();
  const canSave = !!trimmed && trimmed !== name.trim() && !saving;

  const cancel = () => {
    if (!pending.current) setDraft(null);
  };
  const save = async () => {
    if (!onSave || !canSave || pending.current) return;
    pending.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(trimmed);
      setDraft(null);
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  const action = 'text-base font-inter-medium-24 text-blue-800';
  return (
    <>
      <Text
        numberOfLines={2}
        style={tailwind.style('text-center text-[21px] font-inter-580-24 text-gray-950')}>
        {name}
      </Text>
      {onSave && (
        <Pressable
          accessibilityRole="button"
          style={tailwind.style('min-h-11 px-3 justify-center')}
          onPress={() => {
            setDraft(name);
            setFailed(false);
          }}>
          <Text style={tailwind.style(action)}>{i18n.t('CONTACT_DETAILS.EDIT_NAME')}</Text>
        </Pressable>
      )}
      {draft !== null && (
        <Modal transparent animationType="fade" onRequestClose={cancel}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={tailwind.style('flex-1 bg-black/50 justify-center items-center px-6')}>
            <View style={tailwind.style('w-full max-w-sm rounded-2xl p-5 bg-white')}>
              <Text style={tailwind.style('text-lg font-inter-semibold-20 text-gray-950 mb-3')}>
                {i18n.t('CONTACT_DETAILS.EDIT_NAME')}
              </Text>
              <TextInput
                autoFocus
                selectTextOnFocus
                autoCapitalize="words"
                autoCorrect={false}
                editable={!saving}
                accessibilityLabel={i18n.t('CONTACT_DETAILS.NAME')}
                placeholder={i18n.t('CONTACT_DETAILS.NAME')}
                value={draft}
                onChangeText={value => {
                  setDraft(value);
                  setFailed(false);
                }}
                returnKeyType="done"
                onSubmitEditing={save}
                style={tailwind.style('rounded-xl px-3 h-12 text-base text-gray-950 bg-gray-100')}
              />
              {failed && (
                <Text accessibilityRole="alert" style={tailwind.style('pt-2 text-red-800')}>
                  {i18n.t('CONTACT_DETAILS.SAVE_ERROR')}
                </Text>
              )}
              <View style={tailwind.style('flex-row items-center justify-between mt-3')}>
                <Pressable
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={cancel}
                  style={tailwind.style('min-h-11 justify-center')}>
                  <Text style={tailwind.style(action)}>{i18n.t('CONTACT_DETAILS.CANCEL')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={i18n.t('CONTACT_DETAILS.SAVE')}
                  disabled={!canSave}
                  accessibilityState={{ busy: saving, disabled: !canSave }}
                  onPress={save}
                  style={tailwind.style('min-h-11 min-w-12 items-end justify-center')}>
                  {saving ? (
                    <ActivityIndicator />
                  ) : (
                    <Text style={tailwind.style(action, !canSave && 'opacity-50')}>
                      {i18n.t('CONTACT_DETAILS.SAVE')}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </>
  );
};
