export function speakJapanese(text: string, rate = 0.9): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/-/g, '').replace(/[（(][^）)]*[）)]/g, '').trim();
    if (!cleaned) return;
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'ja-JP';
    utter.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const jpVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ja') && v.name.toLowerCase().includes('kyoko')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jpVoice) {
      utter.voice = jpVoice;
    }
    window.speechSynthesis.speak(utter);
  } catch {
    // Graceful no-op on restricted audio contexts
  }
}
