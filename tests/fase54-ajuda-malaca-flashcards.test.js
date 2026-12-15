// Cobertura da Fase 54 (manutenção diária 2026-12-15) — botão
// "🆘 Pedir ajuda à Malaca" também nos flashcards, reaproveitando o
// caminho da Fase 44: copia a carta sem gabarito/explicação para colar
// no chat, marca "com ajuda" no progresso e não muda pontos nem regras.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

function extractFunction(source, name) {
  const found = source.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`))?.[0];
  expect(found).toBeTruthy();
  return found;
}

describe("Fase 54 — ajuda à Malaca nos flashcards", () => {
  it("modal do flashcard tem botão grande, aviso e texto manual", () => {
    const modal = page.match(/id="study-flashcard-modal"[\s\S]*?id="study-lesson-modal"/)?.[0] || "";
    expect(modal).toContain('class="study-help-malaca-button" id="study-flashcard-help-malaca"');
    expect(modal).toContain("🆘 Pedir ajuda à Malaca");
    expect(modal).toContain('id="study-flashcard-help-malaca-note"');
    expect(modal).toContain('id="study-flashcard-help-malaca-text"');
    // Botão depois de virar a carta e antes da próxima carta.
    expect(modal.indexOf("study-flashcard-flip")).toBeLessThan(modal.indexOf("study-flashcard-help-malaca"));
    expect(modal.indexOf("study-flashcard-help-malaca")).toBeLessThan(modal.indexOf("study-flashcard-next"));
  });

  it("usa o mesmo texto da Fase 44, sem gabarito nem explicação", () => {
    const fn = extractFunction(app, "askMalacaHelpFlashcard");
    expect(fn).toContain("studyHelpMalacaText(activeStudyFlashcard)");
    expect(fn).not.toContain("correctIndex");
    expect(fn).not.toContain("explanation");
    expect(fn).toContain("copyTextToClipboard(text)");
    expect(fn).toContain("STUDY_HELP_MALACA_MANUAL_MESSAGE");
  });

  it("marca com ajuda no progresso, sem tocar em pontos", () => {
    const fn = extractFunction(app, "askMalacaHelpFlashcard");
    expect(fn).toContain("studyHelpRequestAdd(studyProgress.helpRequests, activeStudyFlashcard");
    expect(fn).toContain("saveStudyProgress()");
    expect(fn).not.toMatch(/points|score/i);
  });

  it("cada carta nova limpa o aviso e reativa o botão", () => {
    expect(extractFunction(app, "loadNextStudyFlashcard")).toContain("resetStudyFlashcardHelpMalaca()");
    const reset = extractFunction(app, "resetStudyFlashcardHelpMalaca");
    expect(reset).toContain("STUDY_HELP_MALACA_BUTTON_LABEL");
    expect(reset).toContain('classList.add("hidden")');
  });

  it("botão ligado ao clique", () => {
    expect(app).toContain('byId("study-flashcard-help-malaca").addEventListener("click"');
    expect(app).toContain("askMalacaHelpFlashcard()");
  });

  it("service worker atualizado para v37", () => {
    expect(sw).toContain("meus-estudos-v37");
  });
});
