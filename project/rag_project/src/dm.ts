import { assign, createActor, fromPromise, setup } from "xstate";
import { Settings, speechstate } from "speechstate";
import { KEY } from "./credentials";
import { DMContext, DMEvents, Message } from "./types";
import OpenAI from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";

const REGION = "switzerlandnorth";

const openai = new OpenAI({
  baseURL: "http://localhost:11434/v1/",
  apiKey: "ollama",
  dangerouslyAllowBrowser: true,
});

const qdrant = new QdrantClient({
  host: "localhost",
  port: 6333,
});

const embed = async (input: string) =>
  openai.embeddings
    .create({
      model: "qwen3-embedding",
      input: input,
      dimensions: 384,
    })
    .then((result) => result.data[0].embedding);

const azureCredentials = {
  endpoint: `https://${REGION}.api.cognitive.microsoft.com/sts/v1.0/issuetoken`,
  key: KEY,
};

const settings: Settings = {
  azureCredentials: azureCredentials,
  azureRegion: REGION,
  asrDefaultCompleteTimeout: 0,
  asrDefaultNoInputTimeout: 5000,
  locale: "en-US",
  ttsDefaultVoice: "en-US-DavisNeural",
  bargeIn: false,
};

const dmMachine = setup({
  types: {
    context: {} as DMContext,
    events: {} as DMEvents,
  },

  actions: {
    "spst.speak": ({ context }, params: { utterance: string }) =>
      context.spstRef.send({
        type: "SPEAK",
        value: {
          utterance: params.utterance,
        },
      }),

    "spst.listen": ({ context }) =>
      context.spstRef.send({
        type: "LISTEN",
      }),
  },

  actors: {
    getCompletion: fromPromise(
      async ({ input }: { input: Message[] }) => {
        const completion = await openai.chat.completions.create({
          model: "llama3.2:latest",
          messages: input,
          temperature: 0,
        });

        return completion.choices[0].message.content;
      },
    ),

    getDocuments: fromPromise(
      async ({ input }: { input: string }) => {
        const embedding = await embed(input);

        const results = await qdrant.query("catan", {
          with_payload: true,
          query: embedding,
          limit: 5,
        });

        console.log("\nRETRIEVED DOCUMENTS:");

        results.points.forEach((point, index) => {
          const score =
            typeof point.score === "number"
              ? point.score.toFixed(3)
              : point.score;

          console.log(
            `${index + 1}. score=${score} source=${point.payload?.source ?? "unknown"}`,
          );
          console.log(point.payload?.text ?? "");
        });

        return results.points;
      },
    ),

    rewriteQuery: fromPromise(
      async ({
        input,
      }: {
        input: {
          messages: Message[];
          currentQuestion: string;
        };
      }) => {
        const previousMessages = input.messages
          .slice(0, -1)
          .slice(-2);

        const history =
          previousMessages.length > 0
            ? previousMessages
                .map(
                  (message) =>
                    `${message.role}: ${message.content}`,
                )
                .join("\n")
            : "No previous dialogue.";

        const completion =
          await openai.chat.completions.create({
            model: "llama3.2:latest",

            temperature: 0,

            messages: [
              {
                role: "system",
                content: `You rewrite user questions for retrieval in a Catan rules assistant.

    Your task is to rewrite the latest user question into a standalone Catan rules question using the previous dialogue when necessary.

    Rules:
    - Do NOT answer the question.
    - Return ONLY the rewritten question.
    - Preserve the user's intended meaning.
    - Resolve pronouns such as "it", "that", "they", or omitted information using the dialogue history.
    - If the question is already understandable on its own, keep it unchanged or make only minimal changes.
    - Do not add information that cannot be inferred from the dialogue.
    - Keep the rewritten question concise.`,
              },

              {
                role: "user",
                content: `Previous dialogue:
    ${history}

    Latest user question:
    ${input.currentQuestion}

    Standalone retrieval question:`,
              },
            ],
          });

        const rewritten =
          completion.choices[0].message.content?.trim();

        return rewritten || input.currentQuestion;
      },
    ),
  },

}).createMachine({
  context: ({ spawn }) => ({
    spstRef: spawn(speechstate, { input: settings }),
    lastResult: null,
    messages: [],
    documents: [],
    mode: "baseline",
    retrievalQuery: "",
  }),

  id: "DM",
  initial: "Prepare",

  on: {
    SET_MODE: {
      actions: assign({
        mode: ({ event }) => event.mode,
      }),
    },

    RESET: {
      target: "#DM.Greeting.Idle",

      actions: assign({
        lastResult: null,
        messages: [],
        documents: [],
        retrievalQuery: "",
      }),
    },
  },

  states: {
    Prepare: {
      entry: ({ context }) =>
        context.spstRef.send({ type: "PREPARE" }),

      on: {
        ASRTTS_READY: "WaitToStart",
      },
    },

    WaitToStart: {
      on: {
        CLICK: "Greeting",
      },
    },

    Greeting: {
      initial: "Prompt",

      on: {
        LISTEN_COMPLETE: [
          {
            target: "#DM.RewriteQuery",

            guard: ({ context }) =>
              !!context.lastResult &&
              context.mode === "context-aware",
          },

          {
            target: "#DM.RetrieveDocuments",

            guard: ({ context }) =>
              !!context.lastResult,

            actions: assign(({ context }) => {
              const originalQuery =
                context.lastResult?.[0].utterance ?? "";

              console.log("\n==============================");
              console.log("MODE: baseline");
              console.log("USER QUERY:", originalQuery);

              return {
                retrievalQuery: originalQuery,
              };
            }),
          },

          {
            target: ".Idle",
          },
        ],
      },

      states: {
        Prompt: {
          entry: {
            type: "spst.speak",
            params: {
              utterance:
                "Hello! Ask me a question about the rules of Catan.",
            },
          },

          on: {
            SPEAK_COMPLETE: "Idle",
          },
        },

        Idle: {
          on: {
            CLICK: "Ask",
          },
        },

        Ask: {
          entry: {
            type: "spst.listen",
          },

          on: {
            RECOGNISED: {
              actions: assign(({ context, event }) => ({
                lastResult: event.value,

                messages: [
                  ...context.messages,
                  {
                    role: "user",
                    content: event.value[0].utterance,
                  },
                ],
              })),
            },

            ASR_NOINPUT: {
              actions: assign({
                lastResult: null,
              }),
            },
          },
        },
      },
    },

    GetResponse: {
      invoke: {
        src: "getCompletion",

        input: ({ context }) => [
          {
            role: "system",
            content: `You are a Catan rules assistant.

    Answer the user's question using ONLY the provided Catan rule excerpts.

    Important rules:
    - Read all excerpts before answering.
    - Answer the exact question being asked.
    - Identify what property the user is asking about, such as quantity, cost, timing, location, effect, requirement, or restriction.
    - Prefer excerpts that directly state the property being asked about.
    - Look specifically for an excerpt that directly answers the user's question.
    - Explicit rules, restrictions, exceptions, prohibitions, maximum values, and fixed numbers are especially important.
    - If the question asks "how many", answer with the explicit number or maximum stated in the excerpts.
    - If the question asks about cost, answer with the required resources.
    - If the question asks when something can be done, answer with the relevant timing restriction.
    - If the question asks where something can be placed or moved, answer with the relevant location rule.
    - Do not answer a related property when the excerpts contain a direct answer to the actual question.
    - Do not infer permission from a general statement if another excerpt gives a specific restriction.
    - If one excerpt directly answers the question, follow that rule even if other excerpts contain related information.
    - Do not use your own knowledge of Catan.
    - Do not invent or modify rules.
    - Give a short and direct answer.
    - If there is an exception that is relevant to the question, mention it.
    - Only say that you do not know if the answer truly cannot be determined from the excerpts.
    - Do not refer to excerpts, section labels, or document numbers in your answer.

    Catan rule excerpts:
    ${context.documents.join("\n\n---\n\n")}`,
          },
          {
            role: "user",
            content: context.retrievalQuery,
          },
        ],

        onDone: {
          target: "SpeakResponse",

          actions: assign(({ context, event }) => {
            const answer = event.output ?? "";

            console.log("\nFINAL ANSWER:");
            console.log(answer);
            console.log("==============================\n");

            return {
              messages: [
                ...context.messages,
                {
                  role: "assistant",
                  content: answer,
                },
              ],
            };
          }),
        },

        onError: {
          target: "Done",

          actions: ({ event }) => {
            console.error("LLM error:", event.error);
          },
        },
      },
    },

    RewriteQuery: {
      invoke: {
        src: "rewriteQuery",

        input: ({ context }) => ({
          messages: context.messages,

          currentQuestion:
            context.lastResult?.[0].utterance ?? "",
        }),

        onDone: {
          target: "RetrieveDocuments",

          actions: assign(({ context, event }) => {
            const originalQuery =
              context.lastResult?.[0].utterance ?? "";

            const rewrittenQuery = event.output;

            console.log("\n==============================");
            console.log("MODE: context-aware");
            console.log("USER QUERY:", originalQuery);
            console.log("REWRITTEN QUERY:", rewrittenQuery);

            return {
              retrievalQuery: rewrittenQuery,
            };
          }),
        },

        onError: {
          target: "RetrieveDocuments",

          actions: assign(({ context, event }) => {
            console.error(
              "Query rewriting failed:",
              event.error,
            );

            return {
              retrievalQuery:
                context.lastResult?.[0].utterance ?? "",
            };
          }),
        },
      },
    },

    RetrieveDocuments: {
      invoke: {
        src: "getDocuments",

        input: ({ context }) =>
          context.retrievalQuery,

        onDone: {
          target: "GetResponse",

          actions: assign(({ event }) => ({
            documents: event.output
              .map((point) => point.payload?.text)
              .filter(
                (text): text is string =>
                  typeof text === "string",
              ),
          })),
        },

        onError: {
          target: "GetResponse",

          actions: ({ event }) => {
            console.error("Qdrant error:", event.error);
          },
        },
      },
    },

    SpeakResponse: {
      entry: {
        type: "spst.speak",

        params: ({ context }) => ({
          utterance:
            context.messages[context.messages.length - 1].content.replace(/&/g, "and"),
        }),
      },

      on: {
        SPEAK_COMPLETE: "#DM.Greeting.Idle",
      },
    },

    Done: {
      on: {
        CLICK: "Greeting",
      },
    },
  },
});

const dmActor = createActor(dmMachine, {}).start();

export function setupButton(element: HTMLButtonElement) {
  const statusElement =
    document.querySelector<HTMLDivElement>("#status");

  const questionElement =
    document.querySelector<HTMLParagraphElement>(
      "#latest-question",
    );

  const answerElement =
    document.querySelector<HTMLParagraphElement>(
      "#latest-answer",
    );

  const baselineButton =
    document.querySelector<HTMLButtonElement>(
      "#baseline-mode",
    );

  const contextButton =
    document.querySelector<HTMLButtonElement>(
      "#context-mode",
    );

  const resetButton =
    document.querySelector<HTMLButtonElement>(
      "#reset-button",
    );

  const modeDescription =
    document.querySelector<HTMLParagraphElement>(
      "#mode-description",
    );


  // Ask button

  element.addEventListener("click", () => {
    dmActor.send({ type: "CLICK" });
  });


  // Mode button

  baselineButton?.addEventListener("click", () => {
    dmActor.send({
      type: "SET_MODE",
      mode: "baseline",
    });
  });

  contextButton?.addEventListener("click", () => {
    dmActor.send({
      type: "SET_MODE",
      mode: "context-aware",
    });
  });


  // Reset button

  resetButton?.addEventListener("click", () => {
    dmActor.send({
      type: "RESET",
    });
  });



  // UI Updates

  dmActor.subscribe((snapshot) => {
    const state = snapshot.value;
    const messages = snapshot.context.messages;
    const mode = snapshot.context.mode;


    // Mode display

    if (mode === "baseline") {
      baselineButton?.classList.add("active");
      contextButton?.classList.remove("active");

      if (modeDescription) {
        modeDescription.textContent =
          "Retrieval uses only the current question.";
      }
    }

    if (mode === "context-aware") {
      contextButton?.classList.add("active");
      baselineButton?.classList.remove("active");

      if (modeDescription) {
        modeDescription.textContent =
          "Dialogue context will be used to improve retrieval.";
      }
    }


    // Status + ask button

    if (
      typeof state === "object" &&
      state !== null &&
      "Greeting" in state
    ) {
      if (state.Greeting === "Idle") {
        element.textContent = "Ask a question";

        if (statusElement) {
          statusElement.textContent = "Ready";
          statusElement.className = "status ready";
        }
      }

      if (state.Greeting === "Ask") {
        element.textContent = "Listening...";

        if (statusElement) {
          statusElement.textContent = "Listening";
          statusElement.className =
            "status listening";
        }
      }
    }


    if (state === "RetrieveDocuments") {
      element.textContent = "Searching rules...";

      if (statusElement) {
        statusElement.textContent = "Searching";
        statusElement.className =
          "status thinking";
      }
    }


    if (state === "GetResponse") {
      element.textContent = "Thinking...";

      if (statusElement) {
        statusElement.textContent = "Thinking";
        statusElement.className =
          "status thinking";
      }
    }


    if (state === "SpeakResponse") {
      element.textContent = "Speaking...";

      if (statusElement) {
        statusElement.textContent = "Speaking";
        statusElement.className =
          "status speaking";
      }
    }

    // Latest question

    const userMessages = messages.filter(
      (message) => message.role === "user",
    );

    const latestUserMessage =
      userMessages[userMessages.length - 1];

    if (latestUserMessage && questionElement) {
      questionElement.textContent =
        latestUserMessage.content;

      questionElement.classList.remove("empty");
    }


    // Latest answer

    const assistantMessages = messages.filter(
      (message) => message.role === "assistant",
    );

    const latestAssistantMessage =
      assistantMessages[
        assistantMessages.length - 1
      ];

    if (
      latestAssistantMessage &&
      answerElement
    ) {
      answerElement.textContent =
        latestAssistantMessage.content;

      answerElement.classList.remove("empty");
    }


    // Reset UI

    if (messages.length === 0) {
      if (questionElement) {
        questionElement.textContent =
          "No question yet";

        questionElement.classList.add("empty");
      }

      if (answerElement) {
        answerElement.textContent =
          "No answer yet";

        answerElement.classList.add("empty");
      }
    }
  });
}