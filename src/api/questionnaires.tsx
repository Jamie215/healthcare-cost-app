import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import type { NewQuestionnaire, Questionnaire, QuestionnaireKind } from '@/domain/questionnaire';

import { useEmpower } from './empower';
import { useRecordList } from './record-list';

/** Answers to the steps already passed, by step name, kept until the questionnaire is sent. */
type Draft = Record<string, unknown>;

type QuestionnairesState = {
  saved: Questionnaire[];
  loading: boolean;
  error: string | null;
  /** Answers so far, so leaving and coming back continues where the participant left off. */
  draft: (kind: QuestionnaireKind) => Draft;
  saveStep: (kind: QuestionnaireKind, step: string, answers: unknown) => void;
  /** The step to continue from, or undefined when the questionnaire hasn't been started. */
  progress: (kind: QuestionnaireKind) => string | undefined;
  setProgress: (kind: QuestionnaireKind, step: string) => void;
  submit: (questionnaire: NewQuestionnaire) => Promise<Questionnaire>;
  /** Downloads the saved questionnaires again. */
  reload: () => void;
};

const QuestionnairesContext = createContext<QuestionnairesState | null>(null);

/**
 * Finished questionnaires come from EmPOWER. Unfinished answers stay in the app's memory only,
 * as in the prototype: they are lost if the app is closed. Saving them on the phone or in
 * EmPOWER is a decision for later (see the README).
 */
export function QuestionnairesProvider({ children }: { children: ReactNode }) {
  const client = useEmpower();
  const load = useCallback(async () => {
    const records = await client.listQuestionnaires();
    return { records, unreadable: 0 };
  }, [client]);
  const { records, loading, error, add, reload } = useRecordList(
    load,
    'Could not load your questionnaires',
  );
  const [drafts, setDrafts] = useState<Record<QuestionnaireKind, Draft>>({
    intake: {},
    checkin: {},
  });
  const [steps, setSteps] = useState<Partial<Record<QuestionnaireKind, string>>>({});

  const saveStep = useCallback((kind: QuestionnaireKind, step: string, answers: unknown) => {
    setDrafts((d) => ({ ...d, [kind]: { ...d[kind], [step]: answers } }));
  }, []);
  const setProgress = useCallback((kind: QuestionnaireKind, step: string) => {
    setSteps((s) => (s[kind] === step ? s : { ...s, [kind]: step }));
  }, []);

  const submit = useCallback(
    async (questionnaire: NewQuestionnaire) => {
      const saved = await client.submitQuestionnaire(questionnaire);
      setDrafts((d) => ({ ...d, [questionnaire.kind]: {} }));
      setSteps((s) => ({ ...s, [questionnaire.kind]: undefined }));
      add(saved);
      return saved;
    },
    [client, add],
  );

  return (
    <QuestionnairesContext.Provider
      value={{
        saved: records,
        loading,
        error,
        draft: (kind) => drafts[kind],
        saveStep,
        progress: (kind) => steps[kind],
        setProgress,
        submit,
        reload,
      }}
    >
      {children}
    </QuestionnairesContext.Provider>
  );
}

export function useQuestionnaires(): QuestionnairesState {
  const state = useContext(QuestionnairesContext);
  if (!state) throw new Error('useQuestionnaires must be used inside <QuestionnairesProvider>');
  return state;
}
