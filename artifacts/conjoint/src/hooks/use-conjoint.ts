import { useQueryClient } from "@tanstack/react-query";
import {
  useGetOffers,
  useRecordChoice,
  useGetAnalysis,
  useSimulateMarket,
  useListSurveys,
  useGetSurvey,
  useGetSurveyOffers,
  useGetSurveyAnalysis,
  useRecordSurveyChoice,
  useSimulateSurveyMarket,
  useDeleteSurvey,
  getGetOffersQueryKey,
  getGetAnalysisQueryKey,
  getGetSurveyOffersQueryKey,
  getGetSurveyAnalysisQueryKey,
  getListSurveysQueryKey,
} from "@workspace/api-client-react";

// ─── Legacy hooks (kept for backward compatibility) ───────────────────────────

export function useConjointOffers() {
  return useGetOffers({
    query: { refetchOnWindowFocus: false, staleTime: Infinity },
  });
}

export function useSubmitChoice() {
  const queryClient = useQueryClient();
  return useRecordChoice({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAnalysisQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetOffersQueryKey() });
      },
    },
  });
}

export function useConjointAnalysis() {
  return useGetAnalysis({ query: { retry: false } });
}

export { useSimulateMarket };

// ─── New survey-based hooks ───────────────────────────────────────────────────

export { useListSurveys, useGetSurvey, useSimulateSurveyMarket };

export function useSurveyOffers(surveyId: number, seen: string) {
  return useGetSurveyOffers(
    surveyId,
    { seen: seen || undefined },
    {
      query: {
        refetchOnWindowFocus: false,
        staleTime: Infinity,
        queryKey: getGetSurveyOffersQueryKey(surveyId, { seen: seen || undefined }),
      },
    },
  );
}

export function useSubmitSurveyChoice(surveyId: number) {
  const queryClient = useQueryClient();
  return useRecordSurveyChoice({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: getGetSurveyAnalysisQueryKey(surveyId),
        });
      },
    },
  });
}

export function useSurveyAnalysis(surveyId: number) {
  return useGetSurveyAnalysis(surveyId, { query: { retry: false } });
}

export function useDeleteSurveyMutation() {
  const queryClient = useQueryClient();
  return useDeleteSurvey({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSurveysQueryKey() });
      },
    },
  });
}
