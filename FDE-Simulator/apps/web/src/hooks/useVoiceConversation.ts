import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { PersonaRoleType } from '../types';
import { selectPersonaVoice } from '../utils/personaVoice';

interface UseVoiceConversationOptions {
  roleType: PersonaRoleType;
  onFinalTranscript: (transcript: string) => Promise<void> | void;
}

interface SpeechRecInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (ev: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void;
  onend: () => void;
  onerror: (ev: { error: string }) => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function useVoiceConversation({
  roleType,
  onFinalTranscript,
}: UseVoiceConversationOptions) {
  const [voiceModeActive, setVoiceModeActive] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [recordingFallback, setRecordingFallback] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recRef = useRef<SpeechRecInstance | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const voiceModeRef = useRef(false);
  const latestTextRef = useRef('');
  const submittedRef = useRef(false);
  const cancelledRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);

  voiceModeRef.current = voiceModeActive;
  onFinalRef.current = onFinalTranscript;

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

  const activeVoice = selectPersonaVoice(roleType, voices);

  const cancelListening = useCallback(() => {
    cancelledRef.current = true;
    latestTextRef.current = '';
    setLiveTranscript('');
    setListening(false);
    setRecordingFallback(false);

    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      try {
        mediaRecRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;

    if (recRef.current) {
      try {
        recRef.current.abort();
      } catch {
        try {
          recRef.current.stop();
        } catch {
          // ignore
        }
      }
      recRef.current = null;
    }
  }, []);

  const stopAndSendListening = useCallback(() => {
    cancelledRef.current = false;
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      try {
        mediaRecRef.current.stop();
      } catch {
        // ignore
      }
      return;
    }
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  const startMediaRecorderFallback = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone is not accessible in this browser window.');
      setListening(false);
      setVoiceModeActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        setRecordingFallback(false);
        setListening(false);

        if (cancelledRef.current) return;

        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 500) return;

        const base64 = await blobToBase64(blob);
        try {
          setLiveTranscript('Transcribing audio...');
          const res = await api.transcribeVoice(base64, blob.type || 'audio/webm');
          setLiveTranscript('');
          if (res.text.trim()) {
            await onFinalRef.current(res.text.trim());
          } else {
            setVoiceError('No speech detected in recording.');
          }
        } catch (err) {
          setLiveTranscript('');
          setVoiceError(err instanceof Error ? err.message : 'Backend transcription failed');
          setVoiceModeActive(false);
        }
      };

      mediaRecRef.current = recorder;
      setRecordingFallback(true);
      setListening(true);
      setLiveTranscript('Recording audio (click Send Voice when finished)...');
      recorder.start();
    } catch {
      setListening(false);
      setRecordingFallback(false);
      setVoiceModeActive(false);
      setVoiceError('Microphone permission denied or no mic found.');
    }
  }, []);

  const startListening = useCallback(() => {
    setVoiceError(null);
    setLiveTranscript('');
    latestTextRef.current = '';
    submittedRef.current = false;
    cancelledRef.current = false;

    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecInstance;
          webkitSpeechRecognition?: new () => SpeechRecInstance;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecInstance })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      void startMediaRecorderFallback();
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;

      let accumulatedFinal = '';

      rec.onresult = (event) => {
        if (cancelledRef.current || submittedRef.current) return;

        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            accumulatedFinal += (accumulatedFinal ? ' ' : '') + chunk.trim();
          } else {
            interim += chunk;
          }
        }
        const combined = (accumulatedFinal + (interim ? ` ${interim}` : '')).trim();
        latestTextRef.current = combined;
        setLiveTranscript(combined);

        if (voiceModeRef.current && accumulatedFinal.trim() && !submittedRef.current) {
          submittedRef.current = true;
          const toSend = accumulatedFinal.trim();
          setLiveTranscript('');
          latestTextRef.current = '';
          try {
            rec.stop();
          } catch {
            // ignore
          }
          void onFinalRef.current(toSend);
        }
      };

      rec.onerror = (ev) => {
        setListening(false);
        if (cancelledRef.current) return;
        if (ev.error === 'network') {
          void startMediaRecorderFallback();
        } else if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setVoiceError('Microphone permission denied. Allow mic access in browser settings.');
          setVoiceModeActive(false);
        } else if (ev.error === 'audio-capture') {
          setVoiceError('No microphone detected. Check your system audio input device.');
          setVoiceModeActive(false);
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setVoiceError(`Voice input error: ${ev.error}`);
        }
      };

      rec.onend = async () => {
        setListening(false);
        if (cancelledRef.current) return;
        const remaining = latestTextRef.current.trim();
        if (remaining && !submittedRef.current) {
          submittedRef.current = true;
          setLiveTranscript('');
          latestTextRef.current = '';
          await onFinalRef.current(remaining);
        }
      };

      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      void startMediaRecorderFallback();
    }
  }, [startMediaRecorderFallback]);

  const speakText = useCallback(
    (text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      if (activeVoice.voice) utterance.voice = activeVoice.voice;
      utterance.pitch = activeVoice.pitch;
      utterance.rate = activeVoice.rate;

      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => {
        setSpeaking(false);
        if (voiceModeRef.current) {
          startListening();
        }
      };
      utterance.onerror = () => setSpeaking(false);

      window.speechSynthesis.speak(utterance);
    },
    [activeVoice, startListening]
  );

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const toggleVoiceMode = useCallback(() => {
    if (voiceModeActive) {
      setVoiceModeActive(false);
      cancelListening();
      stopSpeaking();
    } else {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setVoiceModeActive(true);
      setVoiceOutputEnabled(true);
      startListening();
    }
  }, [cancelListening, startListening, stopSpeaking, voiceModeActive]);

  const toggleVoiceOutput = useCallback(() => {
    const next = !voiceOutputEnabled;
    setVoiceOutputEnabled(next);
    if (!next) {
      stopSpeaking();
    }
  }, [stopSpeaking, voiceOutputEnabled]);

  useEffect(() => {
    return () => {
      cancelListening();
      stopSpeaking();
    };
  }, [cancelListening, stopSpeaking]);

  return {
    voiceModeActive,
    voiceOutputEnabled,
    listening,
    recordingFallback,
    speaking,
    liveTranscript,
    voiceError,
    setVoiceError,
    activeVoiceLabel: activeVoice.label,
    toggleVoiceMode,
    toggleVoiceOutput,
    startListening,
    stopAndSendListening,
    cancelListening,
    speakText,
    stopSpeaking,
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
