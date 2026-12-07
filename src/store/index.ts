import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore, ThunkAction, Action, Middleware, AnyAction } from '@reduxjs/toolkit';
import {
  persistStore,
  persistReducer,
  FLUSH,
  REHYDRATE,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
} from 'redux-persist';
import { appReducer } from '@/store/reducers';
import { setStore } from './storeAccessor';
import { contactListenerMiddleware } from './contact/contactListener';
import { callListenerMiddleware } from './call/callListener';
import { repairPersistedConversations } from './conversation/conversationPersistUtils';
import { repairPersistedNotifications } from './notification/notificationPersistUtils';
import { setSentryUser } from '@/utils/sentryUtils';
import {
  getRootStoredState,
  ROOT_PERSIST_KEY,
  ROOT_PERSIST_VERSION,
  SESSION_SLICES,
  withoutSessionSlices,
} from './persistConfig';

// Disable this in testing environment
const shouldLoadDebugger = __DEV__ && !process.env.JEST_WORKER_ID;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const reactotronInstance = shouldLoadDebugger ? require('../../ReactotronConfig').default : null;

const persistConfig = {
  key: ROOT_PERSIST_KEY,
  version: ROOT_PERSIST_VERSION,
  storage: AsyncStorage,
  blacklist: ['calls', ...SESSION_SLICES],
  getStoredState: getRootStoredState,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  migrate: async (state: any) => {
    // If the stored version is older or doesn't exist, return initial state
    if (!state?._persist?.version || state._persist.version < ROOT_PERSIST_VERSION) {
      return withoutSessionSlices(appReducer(undefined, { type: 'INIT' }));
    }
    return withoutSessionSlices(repairPersistedNotifications(repairPersistedConversations(state)));
  },
};

const middlewares: Middleware[] = [
  contactListenerMiddleware.middleware,
  callListenerMiddleware.middleware,
];

const rootReducer = (state: ReturnType<typeof appReducer>, action: AnyAction) => {
  if (action.type === 'auth/logout') {
    const initialState = appReducer(undefined, { type: 'INIT' });
    return appReducer({ ...initialState, auth: state.auth, settings: state.settings }, action);
  }
  return appReducer(state, action);
};

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  enhancers: getDefaultEnhancers =>
    shouldLoadDebugger
      ? getDefaultEnhancers().concat(reactotronInstance.createEnhancer!())
      : getDefaultEnhancers(),
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          FLUSH,
          REHYDRATE,
          PAUSE,
          PERSIST,
          PURGE,
          REGISTER,
          'auth/setCurrentUserAvailability',
          'auth/setCurrentUserWorkPreferences',
          'contact/updateContactsPresence',
        ],
      },
      immutableCheck: { warnAfter: 256 },
    }).concat(middlewares) as typeof getDefaultMiddleware extends (...args: unknown[]) => infer R
      ? R
      : never,
});

// TODO: Please get rid of this
setStore(store);

export const persistor = persistStore(store, null, () => {
  const { auth, settings } = store.getState();
  setSentryUser(auth.user, settings.installationUrl);
});

export type AppDispatch = typeof store.dispatch;
export type RootState = ReturnType<typeof store.getState>;
export type AppThunk<ReturnType = void> = ThunkAction<
  ReturnType,
  RootState,
  unknown,
  Action<string>
>;
