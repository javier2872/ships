// Voz nativa del móvil (solo en el APK): el WebView de Android no trae speechSynthesis, así que
// los personajes hablan con el motor de voz del teléfono (TextToSpeech de Android, AVSpeech de iOS)
// mediante el complemento @capacitor-community/text-to-speech. En el navegador no hace nada y
// Voice sigue usando Web Speech.
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

// devuelve { speak, stop } para Voice.native, o null fuera del APK
export function nativeSpeaker() {
  if (!Capacitor.isNativePlatform()) return null;
  return {
    speak: ({ text, pitch, rate }) => TextToSpeech.speak({ text, lang: 'es-ES', pitch, rate, category: 'ambient' }).catch(() => {}),
    stop: () => TextToSpeech.stop().catch(() => {}),
  };
}
