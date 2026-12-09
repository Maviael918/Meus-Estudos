// Runtime validation coverage for Phase 16: humanized voice guide —
// Web Speech API (pt-BR, no files, no external service), greeting by time
// of day, one short spoken tip per section, voice toggle persisted in
// localStorage, and silence (never an error) when speechSynthesis is absent.
// Privacy: spoken lines use only counts and generic guidance — never
// Bem-estar values, alcohol/intimacy logs, triggers, or case details.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function extractConst(source, name) {
  // Scalar first (string/number): the object pattern would otherwise span
  // forward to the next "};" in the file and swallow other declarations.
  const found = source.match(new RegExp(`const ${name} = "[^"]*";`))?.[0]
    || source.match(new RegExp(`const ${name} = \\d+;`))?.[0]
    || source.match(new RegExp(`const ${name} = [\\s\\S]*?\\n\\};`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

function loadVoice() {
  const greetingWord = extractFunction(app, "voiceGreetingWord");
  const todayLine = extractFunction(app, "voiceTodayLine");
  const greeting = extractFunction(app, "voiceGreeting");
  const tip = extractFunction(app, "voiceTip");
  const countWords = extractFunction(app, "voiceCountWords");
  const tips = extractConst(app, "VOICE_TIPS");
  const greetingLimit = extractConst(app, "VOICE_GREETING_WORD_LIMIT");
  const tipLimit = extractConst(app, "VOICE_TIP_WORD_LIMIT");
  const userName = extractConst(app, "VOICE_USER_NAME");
  return new Function(
    `${greetingLimit}; ${tipLimit}; ${userName}; ${tips}; ${countWords}; ${greetingWord}; ${todayLine}; ${greeting}; ${tip}; return { VOICE_GREETING_WORD_LIMIT, VOICE_TIP_WORD_LIMIT, VOICE_TIPS, voiceCountWords, voiceGreetingWord, voiceTodayLine, voiceGreeting, voiceTip };`
  )();
}

describe("greeting by time of day", () => {
  it("says Bom dia in the morning (5h–11h)", () => {
    const { voiceGreetingWord } = loadVoice();
    expect(voiceGreetingWord(5)).toBe("Bom dia");
    expect(voiceGreetingWord(8)).toBe("Bom dia");
    expect(voiceGreetingWord(11)).toBe("Bom dia");
  });

  it("says Boa tarde in the afternoon (12h–17h)", () => {
    const { voiceGreetingWord } = loadVoice();
    expect(voiceGreetingWord(12)).toBe("Boa tarde");
    expect(voiceGreetingWord(13)).toBe("Boa tarde");
    expect(voiceGreetingWord(17)).toBe("Boa tarde");
  });

  it("says Boa noite at night (18h–4h)", () => {
    const { voiceGreetingWord } = loadVoice();
    expect(voiceGreetingWord(18)).toBe("Boa noite");
    expect(voiceGreetingWord(20)).toBe("Boa noite");
    expect(voiceGreetingWord(0)).toBe("Boa noite");
    expect(voiceGreetingWord(4)).toBe("Boa noite");
  });

  it("greets by name and stays under the word limit", () => {
    const { voiceGreeting, voiceCountWords, VOICE_GREETING_WORD_LIMIT } = loadVoice();
    const morning = voiceGreeting(8, "Maviael", "Você já fez 1 de 3 tarefas de hoje.");
    expect(morning.startsWith("Bom dia, Maviael!")).toBe(true);
    expect(voiceCountWords(morning)).toBeLessThanOrEqual(VOICE_GREETING_WORD_LIMIT);
    expect(voiceCountWords(voiceGreeting(20, "Maviael", "Hoje tem audiência no Tribunal."))).toBeLessThanOrEqual(VOICE_GREETING_WORD_LIMIT);
    expect(voiceCountWords(voiceGreeting(13, "", ""))).toBeLessThanOrEqual(VOICE_GREETING_WORD_LIMIT);
  });
});

describe("today line: counts only, never private data", () => {
  it("mentions a hearing today without any case detail", () => {
    const { voiceTodayLine } = loadVoice();
    const line = voiceTodayLine({ tasksDone: 0, tasksTotal: 3, hearingToday: true });
    expect(line).toContain("audiência");
    expect(line).not.toMatch(/comprar|pneu|vinho|cerveja/i);
  });

  it("counts today's tasks when there is no hearing", () => {
    const { voiceTodayLine } = loadVoice();
    expect(voiceTodayLine({ tasksDone: 1, tasksTotal: 3, hearingToday: false })).toBe("Você já fez 1 de 3 tarefas de hoje.");
    expect(voiceTodayLine({ tasksDone: 0, tasksTotal: 0, hearingToday: false })).toBe("Vamos por partes, sem pressa.");
    expect(voiceTodayLine({})).toBe("Vamos por partes, sem pressa.");
  });
});

describe("one short spoken tip per section", () => {
  it("has a tip for every section, each under the word limit", () => {
    const { VOICE_TIPS, voiceTip, voiceCountWords, VOICE_TIP_WORD_LIMIT } = loadVoice();
    expect(Object.keys(VOICE_TIPS).sort()).toEqual(["bemestar", "carro", "central", "estudos", "financas", "tribunal"]);
    for (const section of Object.keys(VOICE_TIPS)) {
      const tip = voiceTip(section);
      expect(tip.length).toBeGreaterThan(0);
      expect(voiceCountWords(tip)).toBeLessThanOrEqual(VOICE_TIP_WORD_LIMIT);
    }
    expect(voiceTip("tribunal")).toContain("diabo");
    expect(voiceTip("tribunal")).toContain("anjo");
    expect(voiceTip("inexistente")).toBe("");
  });

  it("never speaks health, alcohol or trigger details in a tip", () => {
    const { VOICE_TIPS } = loadVoice();
    const forbidden = /álcool|alcool|bebeu|íntimo|intimo|gatilho|humor|estresse|dose/i;
    for (const tip of Object.values(VOICE_TIPS)) {
      expect(tip).not.toMatch(forbidden);
    }
  });
});

describe("voice controls and iOS gesture rule", () => {
  it("has a voice toggle in the header, persisted in localStorage", () => {
    expect(page).toContain('id="voice-toggle"');
    expect(page).toContain("Desativar voz do guia");
    expect(app).toContain('meus-estudos-voz-v1');
    expect(app).toContain("function applyVoicePreference");
    expect(app).toContain("function setVoiceEnabled");
  });

  it("has a replay button for every section", () => {
    for (const section of ["central", "estudos", "financas", "carro", "bemestar", "tribunal"]) {
      expect(page).toContain(`data-voice-section="${section}"`);
    }
    expect(app).toContain("function speakVoiceTipAgain");
  });

  it("guards the Web Speech API and only speaks after a user gesture", () => {
    expect(app).toContain('"speechSynthesis" in window');
    expect(app).toContain('lang = "pt-BR"');
    expect(app).toContain("voiceUnlocked");
    // The greeting is wired to the first pointer/key interaction, never on load.
    expect(app).toContain("speakVoiceGreeting");
    expect(app).toContain('if (!speakVoiceGreeting()) speakVoiceTip(currentSection)');
    // The note tells the user about the iPhone rule.
    expect(page).toContain("primeiro toque");
  });

  it("stops the tip when navigating away and speaks each tip once per visit", () => {
    expect(app).toContain("voiceSpokenSections");
    expect(app).toContain("if (voiceCurrentKind === \"tip\" || voiceCurrentKind === \"replay\") stopVoice();");
    expect(app).toContain("speakVoiceTip(normalized)");
    expect(app).toContain("function stopVoice");
  });

  it("styles the voice toggle and replay buttons", () => {
    expect(css).toContain(".voice-toggle-button.is-muted");
    expect(css).toContain(".voice-replay-button");
  });
});
