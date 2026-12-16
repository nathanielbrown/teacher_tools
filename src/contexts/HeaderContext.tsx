import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  ReactNode,
  Dispatch,
  SetStateAction,
} from 'react';

interface HeaderContextType {
  headerActions: ReactNode;
  setHeaderActions: Dispatch<SetStateAction<ReactNode>>;
  headerInfo: ReactNode;
  setHeaderInfo: Dispatch<SetStateAction<ReactNode>>;
  helpContent: ReactNode;
  setHelpContent: Dispatch<SetStateAction<ReactNode>>;
  isFullscreen: boolean;
  setIsFullscreen: Dispatch<SetStateAction<boolean>>;
  hasConfig: boolean;
  setHasConfig: Dispatch<SetStateAction<boolean>>;
  isConfigOpen: boolean;
  setIsConfigOpen: Dispatch<SetStateAction<boolean>>;
  onConfigToggle: (() => void) | null;
  setOnConfigToggle: Dispatch<SetStateAction<(() => void) | null>>;
  onReset: (() => void) | null;
  setOnReset: Dispatch<SetStateAction<(() => void) | null>>;
  activeOverlay: 'info' | 'help' | 'settings' | 'about' | null;
  setActiveOverlay: Dispatch<SetStateAction<'info' | 'help' | 'settings' | 'about' | null>>;
  clearHeader: () => void;
}

const HeaderContext = createContext<HeaderContextType | undefined>(undefined);

export const HeaderProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [headerActions, setHeaderActions] = useState<ReactNode>(null);
  const [headerInfo, setHeaderInfo] = useState<ReactNode>(null);
  const [helpContent, setHelpContent] = useState<ReactNode>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasConfig, setHasConfig] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [onConfigToggle, setOnConfigToggle] = useState<(() => void) | null>(null);
  const [onReset, setOnReset] = useState<(() => void) | null>(null);
  const [activeOverlay, setActiveOverlay] = useState<'info' | 'help' | 'settings' | 'about' | null>(null);

  const clearHeader = useCallback(() => {
    setHeaderActions(null);
    setHeaderInfo(null);
    setHelpContent(null);
    setIsFullscreen(false);
    setHasConfig(false);
    setIsConfigOpen(false);
    setOnConfigToggle(null);
    setOnReset(null);
    setActiveOverlay(null);
  }, []);

  return (
    <HeaderContext.Provider
      value={{
        headerActions,
        setHeaderActions,
        headerInfo,
        setHeaderInfo,
        helpContent,
        setHelpContent,
        isFullscreen,
        setIsFullscreen,
        hasConfig,
        setHasConfig,
        isConfigOpen,
        setIsConfigOpen,
        onConfigToggle,
        setOnConfigToggle,
        onReset,
        setOnReset,
        activeOverlay,
        setActiveOverlay,
        clearHeader,
      }}
    >
      {children}
    </HeaderContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useHeader = () => {
  const context = useContext(HeaderContext);
  if (!context) {
    throw new Error('useHeader must be used within a HeaderProvider');
  }
  return context;
};

export interface UseToolHeaderOptions {
  help?: ReactNode;
  info?: ReactNode;
  onReset?: (() => void) | null;
  hasConfig?: boolean;
  onConfigToggle?: (() => void) | null;
  actions?: ReactNode;
}

/**
 * Declaratively registers a tool's header help, reset handler, config toggle, and actions,
 * and cleans up HeaderContext automatically on unmount.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const useToolHeader = ({
  help,
  info,
  onReset,
  hasConfig = false,
  onConfigToggle,
  actions,
}: UseToolHeaderOptions) => {
  const header = useHeader();
  const {
    setHelpContent,
    setHeaderInfo,
    setOnReset,
    setHasConfig,
    setIsConfigOpen,
    setOnConfigToggle,
    setHeaderActions,
    clearHeader,
  } = header;

  const onResetRef = useRef(onReset);
  const onConfigToggleRef = useRef(onConfigToggle);

  useEffect(() => {
    onResetRef.current = onReset;
  }, [onReset]);

  useEffect(() => {
    onConfigToggleRef.current = onConfigToggle;
  }, [onConfigToggle]);

  useEffect(() => {
    if (help !== undefined) {
      setHelpContent(help);
    }
  }, [help, setHelpContent]);

  useEffect(() => {
    if (info !== undefined) {
      setHeaderInfo(info);
    }
  }, [info, setHeaderInfo]);

  const hasReset = Boolean(onReset);

  useEffect(() => {
    if (hasReset) {
      setOnReset(() => () => onResetRef.current?.());
    } else {
      setOnReset(null);
    }
  }, [hasReset, setOnReset]);

  useEffect(() => {
    setHasConfig(hasConfig);
    if (hasConfig) {
      setOnConfigToggle(() => () => {
        if (onConfigToggleRef.current) {
          onConfigToggleRef.current();
        } else {
          setIsConfigOpen((prev) => !prev);
        }
      });
    } else {
      setOnConfigToggle(null);
    }
  }, [hasConfig, setHasConfig, setOnConfigToggle, setIsConfigOpen]);

  useEffect(() => {
    if (actions !== undefined) {
      setHeaderActions(actions);
    }
  }, [actions, setHeaderActions]);

  useEffect(() => {
    return () => clearHeader();
  }, [clearHeader]);

  return header;
};
