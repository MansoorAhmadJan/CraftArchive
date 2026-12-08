import { useEffect, useRef, useState } from "react";
import type { Guide, Language } from "@/features/craft-guides/guide";

const preferredLocale: Record<Language, string> = { en: "en-us", ur: "ur-pk", ps: "ps-pk" };

type NarrationStatus = {
  index: number;
  kind: "playing" | "loadingVoice" | "speechUnsupported" | "voiceUnavailable" | "speechFailed";
  wholeGuide: boolean;
};

type Playback = {
  index: number;
  controller: AbortController;
  cancel: () => void;
};

export function useStepNarration(guide: Guide, language: Language, editing: boolean) {
  const [status, setStatus] = useState<NarrationStatus | null>(null);
  const active = useRef<Playback | null>(null);

  useEffect(() => {
    window.speechSynthesis?.getVoices();
    return () => {
      const playback = active.current;
      active.current = null;
      playback?.controller.abort();
      playback?.cancel();
      setStatus(null);
    };
  }, [guide, language, editing]);

  function stop() {
    const playback = active.current;
    active.current = null;
    playback?.controller.abort();
    playback?.cancel();
    setStatus(null);
  }

  function play(index: number, wholeGuide = false) {
    const stopCurrentStep = !wholeGuide && active.current?.index === index;
    stop();
    if (stopCurrentStep) return;

    const speech = window.speechSynthesis;
    const voices = speech?.getVoices().filter((voice) => normalize(voice.lang).split("-")[0] === language) ?? [];
    const voice = typeof window.SpeechSynthesisUtterance === "function"
      ? voices.find((item) => normalize(item.lang) === preferredLocale[language]) ?? voices.find((item) => item.default) ?? voices[0]
      : undefined;
    const useOnlineVoice = !voice && language !== "en" && typeof AudioContext === "function";
    const context = useOnlineVoice ? new AudioContext() : null;
    // Unlock audio from the button click, before an online synthesis request.
    const ready = context?.resume().then(() => true, () => false);
    const playback: Playback = { index, controller: new AbortController(), cancel: () => {} };
    active.current = playback;

    function finish(kind?: NarrationStatus["kind"]) {
      if (active.current !== playback) return;
      active.current = null;
      setStatus(kind ? { index: playback.index, kind, wholeGuide } : null);
      if (context) void context.close().catch(() => {});
    }

    function next() {
      const nextIndex = wholeGuide
        ? guide.steps.findIndex((step, position) => position > playback.index && step.instruction[language].trim())
        : -1;
      if (nextIndex < 0) finish();
      else speak(nextIndex);
    }

    async function speakOnline(text: string) {
      if (!context) return;
      playback.cancel = () => { void context.close().catch(() => {}); };
      try {
        const response = await fetch("/api/narration", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language, text }),
          signal: playback.controller.signal,
        });
        if (response.status === 503) return finish("voiceUnavailable");
        if (!response.ok || !await ready) return finish("speechFailed");
        const audio = await context.decodeAudioData(await response.arrayBuffer());
        if (active.current !== playback) return;
        const source = context.createBufferSource();
        source.buffer = audio;
        source.connect(context.destination);
        source.onended = () => {
          if (active.current === playback) next();
        };
        setStatus({ index: playback.index, kind: "playing", wholeGuide });
        source.start();
      } catch {
        finish("speechFailed");
      }
    }

    function speak(stepIndex: number) {
      playback.index = stepIndex;
      const text = guide.steps[stepIndex].instruction[language].trim();
      if (context) {
        setStatus({ index: stepIndex, kind: "loadingVoice", wholeGuide });
        void speakOnline(text);
        return;
      }
      if (!speech || !voice) return finish(speech ? "voiceUnavailable" : "speechUnsupported");

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onend = () => {
        if (active.current === playback && playback.index === stepIndex) next();
      };
      utterance.onerror = () => {
        if (playback.index === stepIndex) finish("speechFailed");
      };
      playback.cancel = () => speech.cancel();
      setStatus({ index: stepIndex, kind: "playing", wholeGuide });
      try {
        speech.speak(utterance);
      } catch {
        finish("speechFailed");
      }
    }

    const first = guide.steps.findIndex((step, position) => position >= index && step.instruction[language].trim());
    if (first < 0) finish();
    else speak(first);
  }

  return { status, play, stop };
}

function normalize(locale: string) {
  return locale.toLowerCase().replaceAll("_", "-");
}
