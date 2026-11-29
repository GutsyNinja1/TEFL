/** Shown for a wrong, old or missing tablet code: never a blank screen. */
export function AskMrIsaac() {
  return (
    <main class="kid kid--ask">
      <div class="kid__ask" role="alert">
        <p class="kid__ask-face" aria-hidden="true">🙋</p>
        <p class="kid__ask-tr" lang="tr">Mr. Isaac'a sor</p>
        <p class="kid__ask-en" lang="en">Ask Mr. Isaac</p>
      </div>
    </main>
  );
}
