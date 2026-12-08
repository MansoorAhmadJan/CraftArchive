import { useEffect, useRef, useState } from "react";
import type { Guide, Language } from "@/features/craft-guides/guide";

const preferredLocale: Record<Language, string> = { en: "en-US", ur: "ur-PK", ps: "ps-PK" };

type NarrationStatus = {
  index: number;
  kind: "playing" | "speechUnsupported" | "voiceUnavailable" | "speechFailed";
};

export function useStepNarration(guide: Guide, language: Language, editing: boolean) {
  const [status, setStatus] = useState<NarrationStatus | null>(null);
  const active = useRef<{ index: number; utterance: SpeechSynthesisUtterance } | null>(null);

  useEffect(() => {
    window.speechSynthesis?.getVoices();
    return () => {
      if (active.current) {
        active.current = null;
        window.speechSynthesis.cancel();
      }
      setStatus(null);
    };
  }, [guide, language, editing]);

  function toggle(index: number, instruction: string) {
    const speech = window.speechSynthesis;
    if (!speech || typeof window.SpeechSynthesisUtterance !== "function") {
      setStatus({ index, kind: "speechUnsupported" });
      return;
    }

    const previous = active.current;
    if (previous) {
      active.current = null;
      speech.cancel();
      if (previous.index === index) {
        setStatus(null);
        return;
      }
    }

    const voices = speech.getVoices().filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language);
    const voice = voices.find((item) => item.lang.toLowerCase().replace("_", "-") === preferredLocale[language].toLowerCase())
      ?? voices.find((item) => item.default)
      ?? voices[0];

    if (!voice) {
      setStatus({ index, kind: "voiceUnavailable" });
      return;
    }

    const utterance = new SpeechSynthesisUtterance(instruction);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    function finish(failed: boolean) {
      if (active.current?.utterance !== utterance) return;
      active.current = null;
      setStatus(failed ? { index, kind: "speechFailed" } : null);
    }
    utterance.onend = () => finish(false);
    utterance.onerror = () => finish(true);
    active.current = { index, utterance };
    setStatus({ index, kind: "playing" });
    try {
      speech.speak(utterance);
    } catch {
      finish(true);
    }
  }

  return { status, toggle };
}
