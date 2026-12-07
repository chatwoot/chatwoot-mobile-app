import { NativeModule, requireOptionalNativeModule } from 'expo';

import {
  AudioRoute,
  ChatwootCallsModuleEvents,
  NativeCallState,
  OngoingCallState,
  SystemCall,
  SystemCallReport,
} from './ChatwootCalls.types';

declare class ChatwootCallsModule extends NativeModule<ChatwootCallsModuleEvents> {
  twilioConnect(token: string, params: Record<string, string>): Promise<void>;
  twilioDisconnect(): void;
  twilioSetMuted(muted: boolean): void;
  twilioSetHold?(hold: boolean): void;
  setSpeakerOn(enabled: boolean): void;
  startRingback?(): void;
  stopRingback?(): void;
  takePendingCallAction?(callSid: string | null): string | null;
  cancelCallNotification?(keepRinging?: string[]): void;
  reportCallState?(state: NativeCallState, callSid: string | null): void;
  startOngoingCall?(
    callSid: string,
    name: string,
    handle: string,
    inboxName: string,
    avatar: string,
    state: OngoingCallState,
  ): void;
  stopOngoingCall?(callSid: string, reason: string): void;
  rememberCall?(callSid: string, details: Record<string, string>): void;
  setSignedIn?(signedIn: boolean): void;
  setConversationCardSession?(origin: string, recipient: string): boolean;
  clearConversationCardSession?(): void;
  snapshotConversationCard?(
    origin: string,
    recipient: string,
    account: string,
    conversation: string,
  ): string[];
  pruneConversationCard?(
    origin: string,
    recipient: string,
    account: string,
    conversation: string,
    ids: string[],
    seenBefore: number,
  ): void;
  queueEnd?(callSid: string): void;
  endRingingCall?(callSid: string): void;
  markCallAnswering?(callSid: string): void;
  abandonAnswer?(callSid: string): void;
  holdCall?(callSid: string): boolean;
  resumeCall?(callSid: string): boolean;
  setLockScreenCallSurfaceVisible?(visible: boolean): void;
  openAppFromLockScreen?(): Promise<boolean>;
  moveAppToBackground?(): void;
  startAppRinger?(): void;
  stopAppRinger?(): void;
  setRecentsScreenshotEnabled?(enabled: boolean): void;
  isDeviceLocked?(): boolean;
  isAppInForeground?(): boolean;
  isTelecomAvailable?(): boolean;
  hasNativeAudioRouting?(): boolean;
  startAppCallAudio?(): string | null;
  stopAppCallAudio?(token: string): void;
  setAudioRoute?(route: AudioRoute): void;
  currentAudioRoute?(): { current: AudioRoute; available: AudioRoute[]; names?: string[] };
  activateWebrtcAudio(): void;
  deactivateWebrtcAudio(): void;
  twilioSetAudioEnabled?(enabled: boolean): void;
  callKitReady(): void;
  getPendingCalls(): SystemCall[];
  getVoipToken(): string | null;
  callKitReportIncoming(report: SystemCallReport): Promise<string>;
  callKitStartOutgoing(report: SystemCallReport): Promise<string>;
  callKitReportConnected(uuid: string): void;
  callKitEndCall(uuid: string, reason: string): void;
  callKitRequestAnswer(uuid: string): Promise<void>;
  callKitRequestEnd(uuid: string): Promise<void>;
  callKitRequestMute(uuid: string, muted: boolean): Promise<void>;
}

export default requireOptionalNativeModule<ChatwootCallsModule>('ChatwootCalls');
