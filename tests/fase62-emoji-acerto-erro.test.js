// Cobertura da Fase 62 (pedido dele 2026-12-16) — "quando eu acerta uma
// questão um emoji na tela por 3 segundo mandando um beijo. Feliz e
// tristes quando errar". Acerto mostra 😘 grande por 3s, erro mostra 😢,
// overlay sem bloquear toques, some sozinho, respeita
// prefers-reduced-motion, sem substituir gabarito/feedback/sons e sem
// fogos por acerto. Vale para questão normal, revisão e desafio, pois
// todos passam por submitStudyAnswer().
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const styles = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../service-worker.js", import.meta.url), "utf8");

const block = app.match(/const ANSWER_EMOJI_DURATION_MS[\s\S]*?\nfunction submitStudyAnswer/)?.[0];
if (!block) throw new Error("Bloco do emoji de resposta não encontrado em app.js");
const emoji = new Function(
  `${block.replace(/\nfunction submitStudyAnswer$/, "")}; return { ANSWER_EMOJI_DURATION_MS, answerEmojiFor };`
)();

describe("Fase 62 — emoji de acerto/erro por 3 segundos", () => {
  it("dura exatamente 3 segundos", () => {
    expect(emoji.ANSWER_EMOJI_DURATION_MS).toBe(3000);
  });

  it("acerto é beijo feliz e erro é triste", () => {
    expect(emoji.answerEmojiFor(true).emoji).toBe("😘");
    expect(emoji.answerEmojiFor(true).label).toContain("Acertou");
    expect(emoji.answerEmojiFor(false).emoji).toBe("😢");
    expect(emoji.answerEmojiFor(false).className).toContain("is-wrong");
  });

  it("submitStudyAnswer mostra o emoji nos dois casos, mantendo som e feedback", () => {
    const submit = app.match(/function submitStudyAnswer\(\) \{[\s\S]*?\n\}/)?.[0] || "";
    expect(submit).toContain('playFeedback("correct", [20]);');
    expect(submit).toContain("showAnswerEmoji(true);");
    expect(submit).toContain('playFeedback("wrong", [30, 50, 30]);');
    expect(submit).toContain("showAnswerEmoji(false);");
    // Gabarito/feedback existentes continuam.
    expect(submit).toContain("Correto! +");
    expect(submit).toContain("Essa alternativa não está correta");
    // Nunca fogos por acerto (regra dele).
    expect(submit).not.toContain("celebrationFireworks()");
  });

  it("overlay some sozinho e troca sem empilhar", () => {
    expect(block).toContain("hideAnswerEmoji();");
    expect(block).toContain("window.setTimeout(hideAnswerEmoji, ANSWER_EMOJI_DURATION_MS)");
    expect(block).toContain('document.querySelector(".answer-emoji-overlay")?.remove()');
  });

  it("CSS: tela cheia, emoji grande, sem bloquear toques, reduced-motion parado", () => {
    expect(styles).toContain(".answer-emoji-overlay{position:fixed;inset:0;");
    expect(styles).toContain("pointer-events:none;z-index:1000");
    expect(styles).toContain("font-size:clamp(110px,34vw,190px)");
    expect(styles).toContain("@keyframes answer-emoji-pop");
    expect(styles).toContain("@media (prefers-reduced-motion: reduce){.answer-emoji-face,.answer-emoji-caption{animation:none}}");
  });

  it("service worker atualizado para o iPhone pegar a versão nova", () => {
    expect(sw).toContain("meus-estudos-v48");
  });
});
