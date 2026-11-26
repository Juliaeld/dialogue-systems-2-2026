import { Hypothesis, SpeechStateExternalEvent } from "speechstate";
import { AnyActorRef } from "xstate";

export type Message = {
  role: "assistant" | "user" | "system";
  content: string;
};

export type SystemMode = "baseline" | "context-aware";

export interface DMContext {
  spstRef: AnyActorRef;
  lastResult: Hypothesis[] | null;
  messages: Message[];
  documents: string[];
  mode: SystemMode;
  retrievalQuery: string;
}

export type DMEvents =
  | SpeechStateExternalEvent
  | { type: "CLICK" }
  | { type: "DONE" }
  | { type: "SET_MODE"; mode: SystemMode }
  | { type: "RESET" };