import { useQueryClient } from "@tanstack/react-query";
import { 
  useGetOffers, 
  useRecordChoice, 
  useGetAnalysis,
  useSimulateMarket,
  getGetOffersQueryKey,
  getGetAnalysisQueryKey
} from "@workspace/api-client-react";

// Wrapper hooks to provide shared functionality like cache invalidation
// and domain-specific state management.

export function useConjointOffers() {
  return useGetOffers({
    query: {
      // Don't refetch on window focus while users are mid-choice
      refetchOnWindowFocus: false,
      staleTime: Infinity, // Keep offers fresh until explicitly invalidated/refetched
    }
  });
}

export function useSubmitChoice() {
  const queryClient = useQueryClient();
  
  return useRecordChoice({
    mutation: {
      onSuccess: () => {
        // Invalidate analysis data so it's fresh when we visit the dashboard
        queryClient.invalidateQueries({ queryKey: getGetAnalysisQueryKey() });
        // Force a refetch of offers for the next round
        queryClient.invalidateQueries({ queryKey: getGetOffersQueryKey() });
      }
    }
  });
}

export function useConjointAnalysis() {
  return useGetAnalysis({
    query: {
      retry: false, // Don't retry endlessly if there's no data yet
    }
  });
}

export { useSimulateMarket };
