import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Edit3, ImagePlus, Mic, RotateCcw, Send, Square, X } from "lucide-react";
import { buildOfflineCivicReply } from "../utils/chatFallback.js";
import { storage } from "../utils/storage.js";
import { resizeImageFile } from "../utils/visionAnalyzer.js";

const QUICK_CHIPS = [
  { label: "Draft my complaint", query: "Draft my complaint for my active ward and category." },
  { label: "Which SMKC ward am I in?", query: "Which SMKC ward am I in?" },
  { label: "Check escalation rules", query: "Check escalation rules for SMKC." },
  { label: "Check my photo", query: "__photo" },
  { label: "My pending reports", query: "Summarise my pending reports." },
  { label: "मराठीत तक्रार लिहा", query: "माझ्या प्रभागासाठी मराठीत तक्रार लिहून द्या." },
];

function renderSafeMarkdown(text, onCopyCode, copiedKey) {
  const blocks = (text || "").split(/```[a-zA-Z]*\n?/);
  return blocks.map((part, idx) => {
    if (idx % 2 === 1) {
      const code = part.replace(/\n$/, "");
      const key = `code-${idx}`;
      return (
        <div
          key={key}
          className="relative my-2 rounded-xl bg-[#fff4eb]/80 border border-[#ff671f]/25 p-3 pt-8 text-xs text-[#051336]"
        >
          <button
            type="button"
            onClick={() => onCopyCode(code, key)}
            className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-[#0a2463] text-[#ffb066] text-[10px] font-bold flex items-center gap-1"
          >
            {copiedKey === key ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copiedKey === key ? "Copied" : "Copy"}
          </button>
          <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed m-0">{code}</pre>
        </div>
      );
    }

    const lines = part.split("\n");
    return (
      <div key={`txt-${idx}`} className="space-y-1">
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();
          if (!trimmed) return null;
          if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
            return (
              <h4 key={lIdx} className="font-extrabold text-[#0a2463] text-xs pt-1">
                {trimmed.replace(/^#{2,4}\s+/, "")}
              </h4>
            );
          }
          const isBullet = /^[-*•]\s+/.test(trimmed);
          const content = isBullet ? trimmed.replace(/^[-*•]\s+/, "") : trimmed;
          return (
            <p key={lIdx} className={`text-xs leading-relaxed ${isBullet ? "pl-3 relative" : ""}`}>
              {isBullet && <span className="absolute left-0 text-[#ff671f] font-bold">•</span>}
              {renderInlineTokens(content)}
            </p>
          );
        })}
      </div>
    );
  });
}

function renderInlineTokens(text) {
  const tokenRegex = /(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = text.split(tokenRegex);
  return parts.map((chunk, i) => {
    if (chunk.startsWith("**") && chunk.endsWith("**")) {
      return <strong key={i}>{chunk.slice(2, -2)}</strong>;
    }
    const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(chunk);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#143d99] font-bold underline"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return chunk;
  });
}

export function AwareBharatSahayak({ profile, reports }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(() => storage.getChatHistory());
  const [draftCtx, setDraftCtx] = useState(() => storage.getDraftContext());
  const [input, setInput] = useState("");
  const [pendingImage, setPendingImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);
  const [editText, setEditText] = useState("");
  const [copiedKey, setCopiedKey] = useState(null);

  const controllerRef = useRef(null);
  const recognitionRef = useRef(null);
  const fileInputRef = useRef(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    const syncCtx = () => setDraftCtx(storage.getDraftContext());
    window.addEventListener("awarebharat:context-change", syncCtx);
    return () => window.removeEventListener("awarebharat:context-change", syncCtx);
  }, []);

  useEffect(() => {
    storage.saveChatHistory(history);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [history, open]);

  const firstName = (profile?.name || "").trim().split(/\s+/)[0] || "";
  const speechSupported =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const handleAttachPhoto = async (file) => {
    if (!file) return;
    try {
      const resized = await resizeImageFile(file, { maxSide: 1280, quality: 0.82, thumbSide: 160 });
      setPendingImage({
        mediaType: resized.mediaType,
        data: resized.base64Data,
        preview: resized.dataUrl,
        thumb: resized.thumbDataUrl,
      });
      setOpen(true);
    } catch {
      // Ignore non-image files
    }
  };

  const handleCopyCode = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const toggleVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const rec = new SR();
    const hasDevanagari = /[\u0900-\u097F]/.test(input);
    rec.lang = hasDevanagari
      ? "mr-IN"
      : /^(mr|hi)/.test(navigator.language || "")
        ? navigator.language
        : "en-IN";
    rec.interimResults = true;
    const base = input ? `${input} ` : "";
    rec.onresult = (ev) => {
      let transcript = "";
      for (let i = 0; i < ev.results.length; i++) {
        transcript += ev.results[i][0].transcript;
      }
      setInput(base + transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const sendMessage = async (rawText) => {
    if (busy) {
      controllerRef.current?.abort();
      return;
    }
    const text = (rawText ?? input).trim();
    if (!text && !pendingImage) return;

    const promptText =
      text ||
      "Check my attached civic issue photo, identify the SMKC department, and draft a complaint.";

    const attached = pendingImage;
    setPendingImage(null);
    setInput("");

    const userMsg = {
      role: "user",
      content: promptText,
      hadImage: Boolean(attached),
      thumb: attached?.thumb || null,
    };

    const nextHistory = [...history, userMsg];
    const assistantIndex = nextHistory.length;
    setHistory([...nextHistory, { role: "assistant", content: "" }]);
    setBusy(true);

    const payload = nextHistory.slice(-12).map((m, idx) => {
      const item = { role: m.role, content: m.content };
      if (idx === nextHistory.length - 1 && attached) {
        item.image = { mediaType: attached.mediaType, data: attached.data };
      }
      return item;
    });

    const controller = new AbortController();
    controllerRef.current = controller;
    let streamedText = "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: payload,
          context: {
            profileName: profile?.name || "",
            ward: draftCtx?.prabhagWard || profile?.prabhagWard,
            locality: draftCtx?.locality || profile?.locality,
            category: draftCtx?.category || "garbage",
          },
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok || !res.body || !contentType.startsWith("text/plain")) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        streamedText += decoder.decode(value, { stream: true });
        setHistory((prev) =>
          prev.map((m, i) => (i === assistantIndex ? { ...m, content: streamedText } : m)),
        );
      }

      if (!streamedText.trim()) {
        throw new Error("Empty chat stream");
      }
    } catch (err) {
      if (err?.name === "AbortError") {
        const stopped = streamedText ? `${streamedText}\n\n_(stopped)_` : "_(stopped)_";
        setHistory((prev) =>
          prev.map((m, i) => (i === assistantIndex ? { ...m, content: stopped } : m)),
        );
      } else {
        const fallback = buildOfflineCivicReply(promptText, {
          profile,
          draft: draftCtx,
          reports,
          hadImage: Boolean(attached),
        });
        setHistory((prev) =>
          prev.map((m, i) => (i === assistantIndex ? { ...m, content: fallback } : m)),
        );
      }
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  return (
    <div id="cmc" className="no-print">
      {!open && (
        <button
          type="button"
          className="cmc-fab"
          aria-label="Open AI assistant"
          aria-expanded="false"
          onClick={() => setOpen(true)}
        >
          <span className="cmc-fab-ic">
            <img src="/images/logo.svg" alt="" />
          </span>
          <span>Ask Sahayak</span>
        </button>
      )}

      {open && (
        <section
          className="cmc-panel"
          role="dialog"
          aria-modal="false"
          aria-label="AwareBharat Sahayak AI assistant"
        >
          <header className="cmc-head">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-[#ff9933]/55 grid place-items-center shrink-0">
              <img src="/images/logo.svg" alt="" className="w-7 h-7" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-extrabold text-sm">AwareBharat Sahayak</div>
              <div className="text-[11px] text-[#ffb066] truncate">
                {draftCtx?.locality || "Vishrambagh, Sangli"} &bull; English &middot; मराठी
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                controllerRef.current?.abort();
                setHistory([]);
              }}
              aria-label="Start new chat"
              title="New chat"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 grid place-items-center"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              title="Close"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 grid place-items-center"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          <div ref={bodyRef} className="cmc-body" aria-live="polite">
            <div className="bg-white rounded-2xl p-3.5 border border-[#0a2463]/15 shadow-xs space-y-2.5">
              <div>
                <div className="font-extrabold text-sm text-[#051336]">
                  Namaskar{firstName ? `, ${firstName}` : ""}!
                </div>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Active context: <strong>{draftCtx?.prabhagWard || profile?.prabhagWard}</strong>.
                  Ask about ward jurisdictions, SMKC escalation rules, or draft a complaint.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() =>
                      chip.query === "__photo"
                        ? fileInputRef.current?.click()
                        : sendMessage(chip.query)
                    }
                    className="px-2.5 py-1.5 rounded-full bg-[#fff4eb] hover:bg-[#ffe8d4] border border-[#ff671f]/30 text-[#051336] text-[11px] font-bold transition"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {history.map((msg, idx) => (
              <div
                key={idx}
                className={`max-w-[90%] flex flex-col gap-1 ${
                  msg.role === "user" ? "self-end items-end" : "self-start items-start"
                }`}
              >
                {msg.thumb && (
                  <img
                    src={msg.thumb}
                    alt="Attached issue"
                    className="w-32 max-h-32 object-cover rounded-xl border border-white shadow"
                  />
                )}
                {!msg.thumb && msg.hadImage && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#046A38] font-bold">
                    Photo attached
                  </span>
                )}

                <div
                  className={`rounded-2xl px-3.5 py-2.5 shadow-xs ${
                    msg.role === "user"
                      ? "bg-[#0a2463] text-white rounded-br-sm text-xs whitespace-pre-wrap"
                      : "bg-white text-[#051336] border border-slate-200 rounded-bl-sm w-full"
                  }`}
                >
                  {msg.role === "user" ? (
                    msg.content
                  ) : editingIdx === idx ? (
                    <div className="space-y-2">
                      <textarea
                        rows={5}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full text-xs p-2 rounded-xl border border-slate-300 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setHistory((prev) =>
                            prev.map((m, i) => (i === idx ? { ...m, content: editText } : m)),
                          );
                          setEditingIdx(null);
                        }}
                        className="px-3 py-1 rounded-lg bg-[#0a2463] text-[#ffb066] text-[11px] font-bold"
                      >
                        Save edit
                      </button>
                    </div>
                  ) : msg.content ? (
                    renderSafeMarkdown(msg.content, handleCopyCode, copiedKey)
                  ) : (
                    <span className="text-xs text-slate-400">Drafting response...</span>
                  )}
                </div>

                {msg.role === "assistant" && msg.content && editingIdx !== idx && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingIdx(idx);
                      setEditText(msg.content);
                    }}
                    className="text-[10px] font-bold text-[#143d99] hover:underline flex items-center gap-1 px-1"
                  >
                    <Edit3 className="w-3 h-3" /> Edit reply
                  </button>
                )}
              </div>
            ))}
          </div>

          {pendingImage && (
            <div className="flex items-center gap-2.5 px-3.5 py-2 bg-[#fff4eb] border-t border-[#ff671f]/25 text-xs font-bold text-[#051336]">
              <img
                src={pendingImage.preview}
                alt="Attachment preview"
                className="w-9 h-9 rounded-lg object-cover"
              />
              <span className="flex-1">Photo ready (1280px max JPEG)</span>
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => setPendingImage(null)}
                className="p-1 rounded-lg bg-white text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-end gap-1.5 p-2.5 bg-white border-t border-slate-200"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleAttachPhoto(e.target.files[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach photo"
              title="Attach photo"
              className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-[#fff4eb] text-[#0a2463] grid place-items-center shrink-0"
            >
              <ImagePlus className="w-4 h-4" />
            </button>

            <textarea
              rows={1}
              maxLength={6000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Ask about SMKC wards or draft..."
              aria-label="Message"
              className="flex-1 resize-none border border-slate-300 rounded-xl px-3 py-2 text-xs bg-[#faf8f5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ff671f] max-h-24"
            />

            {speechSupported && (
              <button
                type="button"
                onClick={toggleVoice}
                aria-label="Voice input"
                title="Speak in English or Marathi"
                className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${
                  listening
                    ? "bg-rose-100 text-rose-700 animate-pulse"
                    : "bg-slate-100 hover:bg-[#e8f5ee] text-[#046A38]"
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>
            )}

            <button
              type="submit"
              aria-label={busy ? "Stop" : "Send"}
              className="w-9 h-9 rounded-full bg-[#0a2463] hover:bg-[#143d99] text-[#ffb066] grid place-items-center shrink-0 shadow"
            >
              {busy ? <Square className="w-3.5 h-3.5" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
