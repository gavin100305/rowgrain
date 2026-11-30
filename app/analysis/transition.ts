const ANALYSIS_READY = "rowgrain:analysis-ready";

export function signalAnalysisReady() {
  window.dispatchEvent(new Event(ANALYSIS_READY));
}

export function transitionToAnalysis(navigate: () => void) {
  const root = document.documentElement;
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    navigate();
    return;
  }

  root.dataset.analysisTransition = "";
  const transition = document.startViewTransition(() => new Promise<void>((resolve) => {
    const timer = window.setTimeout(finish, 1200);
    function finish() {
      clearTimeout(timer);
      window.removeEventListener(ANALYSIS_READY, finish);
      resolve();
    }
    window.addEventListener(ANALYSIS_READY, finish, { once: true });
    navigate();
  }));

  function clearTransition() {
    delete root.dataset.analysisTransition;
  }

  void transition.ready.catch(() => {});
  void transition.finished.then(clearTransition, clearTransition);
}
