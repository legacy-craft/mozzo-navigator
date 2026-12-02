export type ThemeMode = 'modernGtk' | 'retro90s';

export type BrowserRoute = 'about:mozzo' | 'ai:gemini' | 'ai:duck' | 'ai:perplexity' | 'ai:chatgpt' | 'ai:claude' | 'about:memory';

export type ToolbarKey = 'nav' | 'location' | 'personal';

export type PromptMode = 'singleCompact' | 'twoStepFree';

export type DistroKey = 'debian' | 'fedora' | 'arch' | 'alpine';

export type UserAgentProfile = 'safariLinux' | 'firefoxLinux';

export interface NavigatorConfig {
  // Craft Anything & Free Tier optimization
  promptMode: PromptMode;
  includeTabBar: boolean;

  // Low-RAM & Old PC tuning
  sharedSecondaryProcess: boolean;
  minimalDocumentCache: boolean;
  disableWebGLByDefault: boolean;
  memoryPressureCleanup: boolean;

  // Bandwidth & AI Chat compatibility
  persistentAiCookies: boolean;
  builtInAdblock: boolean;
  blockImagesToggle: boolean;
  aiQuickBar: boolean;

  // Security & HTTP Identity
  userAgentProfile: UserAgentProfile;
  strictSecurity: boolean;
}

export interface ResourceEstimate {
  minRamMb: number;
  recRamMb: number;
  idleRamRange: string;
  aiChatRamRange: string;
  diskFootprintMb: number;
  estimatedSavingsPct: number;
}
