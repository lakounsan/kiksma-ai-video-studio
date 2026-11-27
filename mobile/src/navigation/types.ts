/** Route params for the root stack. */
export type RootStackParamList = {
  Tabs: undefined;
  Splash: undefined;
  Onboarding: undefined;
  Login: undefined;
  UploadVideo: undefined;
  VideoEditor: { projectId: number; jobId?: number | null } | undefined;
  TranslationEditor: undefined;
  VoiceSelection: undefined;
  Rendering: undefined;
  ExportResult: undefined;
  Settings: undefined;
};
