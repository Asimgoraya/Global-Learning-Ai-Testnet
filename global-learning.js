/* Global Learning AI — shared lesson assistant
 * Add this one shared file to each lesson page with:
 * <script src="global-learning.js" defer></script>
 */
(function () {
  "use strict";

  if (window.__GLAI_LESSON_ASSISTANT_LOADED__) return;
  window.__GLAI_LESSON_ASSISTANT_LOADED__ = true;

  const ENDPOINT = "/.netlify/functions/chat";
  const MAX_QUESTION = 3000;
  const MAX_CONTEXT = 6500;

  const css = `
    #glai-assistant-launcher{position:fixed;right:18px;bottom:18px;z-index:99998;border:0;border-radius:999px;padding:13px 18px;background:#174b91;color:#fff;font:600 15px Arial,sans-serif;box-shadow:0 5px 20px #0003;cursor:pointer}
    #glai-assistant-panel{position:fixed;right:18px;bottom:78px;z-index:99999;width:min(390px,calc(100vw - 24px));max-height:min(72vh,620px);display:none;flex-direction:column;background:#fff;color:#24324a;border:1px solid #dbe3ef;border-radius:16px;box-shadow:0 12px 36px #0003;overflow:hidden;font:14px/1.5 Arial,sans-serif}
    #glai-assistant-panel.glai-open{display:flex}
    #glai-assistant-panel *{box-sizing:border-box}
    .glai-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 15px;background:#102a56;color:#fff}
    .glai-head strong{font-size:15px}.glai-close{border:0;background:transparent;color:#fff;font-size:24px;cursor:pointer;line-height:1}
    .glai-body{padding:14px;overflow:auto}
    .glai-body label{display:block;font-weight:600;margin:0 0 5px}
    .glai-body select,.glai-body textarea{width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:14px Arial,sans-serif;margin:0 0 10px;background:#fff;color:#24324a}
    .glai-body textarea{min-height:92px;resize:vertical}
    .glai-actions{display:flex;gap:8px;align-items:center}
    .glai-send{border:0;border-radius:8px;background:#174b91;color:#fff;padding:10px 16px;font-weight:600;cursor:pointer}
    .glai-send:disabled{opacity:.6;cursor:wait}
    .glai-answer{margin-top:12px;padding:11px;background:#f4f7fc;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:230px;overflow:auto}
    .glai-answer:empty{display:none}.glai-error{color:#a11b1b}
    @media(max-width:480px){#glai-assistant-launcher{right:12px;bottom:12px}#glai-assistant-panel{right:12px;bottom:68px}}
  `;

  function getLessonContext() {
    const clone = document.body.cloneNode(true);
    ["#glai-assistant-panel", "#glai-assistant-launcher", "script", "style", "nav", "header", "footer", ".back"].forEach((selector) => {
      clone.querySelectorAll(selector).forEach((node) => node.remove());
    });
    return (clone.innerText || clone.textContent || "")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, MAX_CONTEXT);
  }

  function addAssistant() {
    if (document.getElementById("glai-assistant-panel")) return;

    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);

    const launcher = document.createElement("button");
    launcher.id = "glai-assistant-launcher";
    launcher.type = "button";
    launcher.textContent = "🤖 Ask Lesson AI";
    launcher.setAttribute("aria-expanded", "false");
    launcher.setAttribute("aria-controls", "glai-assistant-panel");

    const panel = document.createElement("section");
    panel.id = "glai-assistant-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Global Learning AI lesson assistant");
    panel.innerHTML = `
      <div class="glai-head"><strong>🤖 Global Learning AI Tutor</strong><button class="glai-close" type="button" aria-label="Close">×</button></div>
      <div class="glai-body">
        <label for="glai-language">جواب کی زبان / Answer language</label>
        <select id="glai-language"><option value="Simple Urdu">آسان اردو</option><option value="English">English</option><option value="Urdu and English">اردو + English</option></select>
        <label for="glai-question">اپنا سوال لکھیں / Your question</label>
        <textarea id="glai-question" maxlength="3000" placeholder="اس سبق کے بارے میں سوال پوچھیں..."></textarea>
        <div class="glai-actions"><button class="glai-send" type="button">سوال بھیجیں / Ask AI</button><span class="glai-count">0/3000</span></div>
        <div class="glai-answer" id="glai-answer" aria-live="polite"></div>
      </div>`;

    document.body.appendChild(launcher);
    document.body.appendChild(panel);

    const close = panel.querySelector(".glai-close");
    const send = panel.querySelector(".glai-send");
    const question = panel.querySelector("#glai-question");
    const answer = panel.querySelector("#glai-answer");
    const language = panel.querySelector("#glai-language");
    const count = panel.querySelector(".glai-count");

    function setOpen(open) {
      panel.classList.toggle("glai-open", open);
      launcher.setAttribute("aria-expanded", String(open));
      if (open) question.focus();
    }

    launcher.addEventListener("click", () => setOpen(!panel.classList.contains("glai-open")));
    close.addEventListener("click", () => setOpen(false));
    question.addEventListener("input", () => { count.textContent = question.value.length + "/" + MAX_QUESTION; });

    async function ask() {
      const userQuestion = question.value.trim();
      answer.classList.remove("glai-error");
      if (!userQuestion) {
        answer.classList.add("glai-error");
        answer.textContent = "براہِ کرم پہلے اپنا سوال لکھیں۔ / Please enter a question.";
        return;
      }

      send.disabled = true;
      answer.textContent = "AI آپ کے سبق کو دیکھ کر جواب تیار کر رہا ہے...";
      const lessonContext = getLessonContext();
      const prompt = [
        "You are the learning assistant for Global Learning AI.",
        "Answer using the lesson context below. Explain clearly for a beginner. If the context does not contain the answer, say so and then clearly label any general explanation as extra information.",
        "Use this response language: " + language.value + ".",
        "LESSON CONTEXT:\n" + (lessonContext || "No lesson text could be extracted."),
        "STUDENT QUESTION:\n" + userQuestion
      ].join("\n\n");

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 35000);
      try {
        const response = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: prompt }),
          signal: controller.signal
        });
        let data;
        try { data = await response.json(); }
        catch (_) { throw new Error("Server کا جواب پڑھا نہیں جا سکا۔"); }
        if (!response.ok) throw new Error(data && data.error ? data.error : "AI request failed (" + response.status + ").");
        if (!data || typeof data.reply !== "string" || !data.reply.trim()) throw new Error("AI نے خالی جواب دیا۔ دوبارہ کوشش کریں۔");
        // Render plain text only: model output is never inserted as HTML.
        answer.textContent = data.reply.trim();
      } catch (error) {
        answer.classList.add("glai-error");
        answer.textContent = error && error.name === "AbortError"
          ? "جواب آنے میں زیادہ وقت لگ گیا۔ دوبارہ کوشش کریں۔"
          : (error.message || "AI جواب نہیں دے سکا۔ دوبارہ کوشش کریں۔");
      } finally {
        clearTimeout(timeout);
        send.disabled = false;
      }
    }

    send.addEventListener("click", ask);
    question.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") ask();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addAssistant, { once: true });
  else addAssistant();
})();
