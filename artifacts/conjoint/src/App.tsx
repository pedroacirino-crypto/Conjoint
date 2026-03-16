import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import { Layout } from "@/components/Layout";
import { RespondentLayout } from "@/components/RespondentLayout";
import { Home } from "@/pages/Home";
import { Survey } from "@/pages/Survey";
import { Analysis } from "@/pages/Analysis";
import { Simulator } from "@/pages/Simulator";
import { Diagnostics } from "@/pages/Diagnostics";
import { SurveyBuilder } from "@/pages/SurveyBuilder";
import { SurveyDetail } from "@/pages/SurveyDetail";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Switch>
            {/* Respondent-facing survey — minimal layout, no admin nav */}
            <Route path="/responder">
              <RespondentLayout>
                <Survey />
              </RespondentLayout>
            </Route>

            {/* Admin panel — full layout with nav */}
            <Route>
              <Layout>
                <Switch>
                  <Route path="/" component={Home} />
                  <Route path="/surveys/new" component={SurveyBuilder} />
                  <Route path="/surveys/:id/analysis" component={Analysis} />
                  <Route path="/surveys/:id/simulator" component={Simulator} />
                  <Route path="/surveys/:id/diagnostics" component={Diagnostics} />
                  <Route path="/surveys/:id" component={SurveyDetail} />
                  <Route component={NotFound} />
                </Switch>
              </Layout>
            </Route>
          </Switch>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
