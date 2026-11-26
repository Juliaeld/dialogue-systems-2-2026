import "./style.css";
import { setupButton } from "./dm.ts";

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
  <main class="app-shell">

    <section class="assistant-card">

      <div class="header">

        <h1>Catan Rules Assistant</h1>

        <p class="subtitle">
          Your rule companion during the game.
          Press the button whenever you need help.
        </p>
      </div>


      <div class="mode-section">

        <span class="mode-title">System mode</span>

        <div class="mode-selector">

          <button
            id="baseline-mode"
            class="mode-button active"
            type="button"
          >
            Baseline
          </button>

          <button
            id="context-mode"
            class="mode-button"
            type="button"
          >
            Context-aware
          </button>

        </div>

        <p id="mode-description" class="mode-description">
          Retrieval uses only the current question.
        </p>

      </div>


      <div class="status-section">
        <span class="status-label">Status</span>

        <div id="status" class="status ready">
          Ready
        </div>
      </div>


      <button id="counter" class="ask-button" type="button">
        Start
      </button>


      <div class="conversation">

        <div class="conversation-block">
          <span class="conversation-label">You asked</span>

          <p
            id="latest-question"
            class="conversation-text empty"
          >
            No question yet
          </p>
        </div>

        <div class="divider"></div>

        <div class="conversation-block">
          <span class="conversation-label">Assistant</span>

          <p
            id="latest-answer"
            class="conversation-text empty"
          >
            No answer yet
          </p>
        </div>

      </div>


      <button
        id="reset-button"
        class="reset-button"
        type="button"
      >
        Reset conversation
      </button>

    </section>

  </main>
`;

setupButton(
  document.querySelector<HTMLButtonElement>("#counter")!,
);