import { createContext, useContext } from 'react';

export type ComposerVariant = 'sheet' | 'pane';

export const ComposerVariantContext = createContext<ComposerVariant>('sheet');

export const useComposerVariant = () => useContext(ComposerVariantContext);
