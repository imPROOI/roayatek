"use client";

import { useState, useEffect, useRef } from "react";
import { TopBar } from "../components/TopBar";
import { Sidebar } from "../components/Sidebar";
import { Send, Bot, User, Loader2, History, AlertTriangle, X } from "lucide-react";

interface Message {
  role: "user" | "model";
  content: string;
}

interface ChatSession {
  id: number;
  title: string;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [aiProvider, setAiProvider] = useState("gemini");
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [fileId, setFileId] = useState<number | null>(null);
  const [showSessionsMobile, setShowSessionsMobile] = useState(false);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load state from local storage
    const storedKey = localStorage.getItem("userApiKey");
    const storedProvider = localStorage.getItem("aiProvider") || "gemini";
    const storedSummary = localStorage.getItem("dataSummary");
    const storedInsights = localStorage.getItem("aiInsights");
    
    if (storedKey) setApiKey(storedKey);
    setAiProvider(storedProvider);
    if (storedSummary) {
      try {
        setSummary(JSON.parse(storedSummary));
      } catch (e) {
        console.warn("Could not parse dataSummary from localStorage:", e);
      }
    }
    if (storedInsights) {
      try {
        const parsedInsights = JSON.parse(storedInsights);
        if (parsedInsights.suggested_questions) {
          setSuggestedQuestions(parsedInsights.suggested_questions);
        }
      } catch (e) {
        console.warn("Could not parse aiInsights from localStorage:", e);
      }
    }

    const storedFileId = localStorage.getItem("fileId");
    if (storedFileId) {
      const fId = Number(storedFileId);
      setFileId(fId);
      loadSessions(fId);
    }
    
    // Initial welcome message
    setMessages([
      {
        role: "model",
        content: "مرحباً! أنا المساعد الذكي الخاص ببياناتك. لقد اطلعت على ملخص بياناتك، كيف يمكنني مساعدتك في تحليلها اليوم؟"
      }
    ]);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadSessions = async (fId: number) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const token = localStorage.getItem("token");
      const fileToken = localStorage.getItem("fileToken");
      const res = await fetch(`${apiUrl}/projects/${fId}/sessions`, {
        headers: {
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
          ...(fileToken ? { "X-File-Token": fileToken } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(data);
      }
    } catch (e) {
      console.error("Failed to load chat sessions:", e);
    }
  };

  const loadSessionMessages = async (sId: number) => {
    try {
      setSessionId(sId);
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const token = localStorage.getItem("token");
      const fileToken = localStorage.getItem("fileToken");
      const res = await fetch(`${apiUrl}/sessions/${sId}/messages`, {
        headers: {
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
          ...(fileToken ? { "X-File-Token": fileToken } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.map((m: { role: "user" | "model"; content: string }) => ({ role: m.role, content: m.content })));
      }
    } catch (e) {
      console.error("Failed to load session messages:", e);
    }
  };

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || input;
    if (!text.trim()) return;

    if (!apiKey || !summary) {
      setAlertMessage("يرجى إدخال مفتاح API ورفع ملف أولاً للبدء بالمحادثة");
      return;
    }
    setAlertMessage(null);

    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    if (!textToSend) setInput("");
    setLoading(true);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const token = localStorage.getItem("token");
      const fileToken = localStorage.getItem("fileToken");

      const response = await fetch(`${apiUrl}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
          "X-AI-Provider": aiProvider,
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
          ...(fileToken ? { "X-File-Token": fileToken } : {}),
        },
        body: JSON.stringify({
          messages: newMessages,
          summary: summary,
          session_id: sessionId,
          file_id: fileId
        }),
      });

      if (!response.ok) throw new Error("Network response was not ok");
      
      const data = await response.json();
      setMessages([...newMessages, { role: "model", content: data.response }]);
      
      if (data.session_id && !sessionId) {
        setSessionId(data.session_id);
        if (fileId) loadSessions(fileId);
      }
    } catch (error) {
      console.error("Chat error:", error);
      setMessages([...newMessages, { role: "model", content: "عذراً، حدث خطأ أثناء الاتصال بالخادم. تأكد من صحة مفتاح API الخاص بك وأن الخادم يعمل." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", height: "100vh", background: "var(--color-bg)", overflow: "hidden" }}>
      <Sidebar />
      <main style={{ flex: 1, display: "flex", flexDirection: "column", height: "100vh", overflow: "hidden" }}>
        <TopBar />
        
        <div style={{ display: "flex", flex: 1, overflow: "hidden", position: "relative" }}>
          {/* Mobile Overlay for Sessions */}
          {showSessionsMobile && (
            <div
              className="md:hidden"
              onClick={() => setShowSessionsMobile(false)}
              style={{
                position: "fixed",
                inset: 0,
                top: "52px",
                background: "rgba(0,0,0,0.4)",
                zIndex: 35,
              }}
            />
          )}

          {/* Sessions Panel */}
          <div
            className={`chat-sessions-sidebar ${showSessionsMobile ? "mobile-open" : "mobile-closed"}`}
            style={{
              width: "250px",
              minWidth: "250px",
              borderLeft: "1px solid var(--color-border)",
              background: "var(--color-surface)",
              padding: "var(--space-4)",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-2)",
              overflowY: "auto",
              zIndex: 36,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <button 
                onClick={() => {
                  setSessionId(null);
                  setMessages([{ role: "model", content: "مرحباً! أنا المساعد الذكي الخاص ببياناتك. لقد اطلعت على ملخص بياناتك، كيف يمكنني مساعدتك في تحليلها اليوم؟" }]);
                  setShowSessionsMobile(false);
                }}
                style={{
                  flex: 1, padding: "8px", background: "var(--color-fg)", color: "var(--color-bg)", borderRadius: "4px", fontSize: "var(--text-sm)", cursor: "pointer", border: "none", fontWeight: 600,
                }}>
                + محادثة جديدة
              </button>
              {showSessionsMobile && (
                <button
                  className="md:hidden"
                  onClick={() => setShowSessionsMobile(false)}
                  style={{ background: "transparent", border: "none", padding: "6px", cursor: "pointer", color: "var(--color-fg-muted)" }}
                >
                  <X size={18} />
                </button>
              )}
            </div>
            <div style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)", marginTop: "12px", marginBottom: "8px", fontWeight: 600 }}>المحادثات السابقة</div>
            {sessions.length === 0 ? (
              <span style={{ fontSize: "var(--text-xs)", color: "var(--color-fg-muted)", textAlign: "center", padding: "16px 0" }}>
                لا توجد محادثات سابقة
              </span>
            ) : (
              sessions.map(s => (
                <button 
                  key={s.id}
                  onClick={() => {
                    loadSessionMessages(s.id);
                    setShowSessionsMobile(false);
                  }}
                  style={{
                    width: "100%", textAlign: "right", padding: "8px 12px", background: sessionId === s.id ? "var(--color-border)" : "transparent", color: "var(--color-fg)", borderRadius: "4px", fontSize: "var(--text-sm)", border: "none", cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", transition: "background 0.15s ease"
                  }}>
                  {s.title}
                </button>
              ))
            )}
          </div>

          {/* Chat Panel */}
          <div style={{ 
            flex: 1, 
            display: "flex", 
            flexDirection: "column", 
            maxWidth: "800px", 
            margin: "0 auto", 
            width: "100%", 
            padding: "var(--space-8)", 
            height: "calc(100vh - 56px)" 
          }}>
          
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "var(--space-6)",
            borderBottom: "1px solid var(--color-border)",
            paddingBottom: "var(--space-4)"
          }}>
            <div>
              <h1 style={{ fontFamily: "var(--font-serif)", fontSize: "var(--text-2xl)", fontWeight: 700, marginBottom: "4px" }}>
                المحادثة الذكية
              </h1>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-fg-muted)" }}>
                تحدث مع بياناتك مباشرة واسأل عن أي تفاصيل أو اتجاهات.
              </p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              {/* Mobile history toggle */}
              <button
                className="md:hidden btn-press"
                onClick={() => setShowSessionsMobile(prev => !prev)}
                aria-label="سجل المحادثات"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "6px 12px",
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "4px",
                  fontSize: "var(--text-xs)",
                  color: "var(--color-fg)",
                  cursor: "pointer",
                }}
              >
                <History size={14} />
                <span>السجل</span>
              </button>
              {!apiKey && (
                <span style={{ fontSize: "var(--text-xs)", color: "#ef4444", background: "#fef2f2", padding: "4px 8px", borderRadius: "4px" }}>
                  مفتاح API مفقود
                </span>
              )}
            </div>
          </div>

          {/* Friendly alert toast/banner */}
          {alertMessage && (
            <div
              style={{
                padding: "var(--space-3) var(--space-4)",
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid #ef4444",
                borderRadius: "4px",
                color: "#ef4444",
                fontSize: "var(--text-sm)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "var(--space-4)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <AlertTriangle size={16} />
                <span>{alertMessage}</span>
              </div>
              <button
                onClick={() => setAlertMessage(null)}
                style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", padding: "2px" }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div style={{ 
            flex: 1, 
            overflowY: "auto", 
            display: "flex", 
            flexDirection: "column", 
            gap: "var(--space-6)",
            paddingRight: "var(--space-2)",
            marginBottom: "var(--space-6)"
          }}>
            {messages.map((msg, idx) => (
              <div key={idx} style={{ 
                display: "flex", 
                gap: "var(--space-4)",
                alignItems: "flex-start",
                flexDirection: msg.role === "user" ? "row-reverse" : "row"
              }}>
                <div style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  background: msg.role === "user" ? "var(--color-fg)" : "var(--color-surface)",
                  border: msg.role === "model" ? "1px solid var(--color-border)" : "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: msg.role === "user" ? "var(--color-bg)" : "var(--color-fg)",
                  flexShrink: 0
                }}>
                  {msg.role === "user" ? <User size={18} /> : <Bot size={18} />}
                </div>
                
                <div style={{
                  background: msg.role === "user" ? "var(--color-surface)" : "transparent",
                  border: msg.role === "user" ? "1px solid var(--color-border)" : "none",
                  padding: msg.role === "user" ? "12px 16px" : "8px 0",
                  borderRadius: "12px",
                  borderTopRightRadius: msg.role === "user" ? 0 : "12px",
                  borderTopLeftRadius: msg.role === "model" ? 0 : "12px",
                  maxWidth: "85%",
                  fontSize: "var(--text-sm)",
                  lineHeight: 1.6,
                  color: "var(--color-fg)",
                  whiteSpace: "pre-wrap",
                }}>
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", gap: "var(--space-4)", alignItems: "flex-start" }}>
                <div style={{
                  width: "36px", height: "36px", borderRadius: "50%",
                  background: "var(--color-surface)", border: "1px solid var(--color-border)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "var(--color-fg)", flexShrink: 0
                }}>
                  <Bot size={18} />
                </div>
                <div style={{ padding: "8px 0", color: "var(--color-fg-muted)", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Loader2 size={16} className="animate-spin" /> يفكر...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Questions */}
          {messages.length === 1 && suggestedQuestions.length > 0 && (
            <div style={{ 
              display: "flex", 
              gap: "8px", 
              marginBottom: "16px",
              flexWrap: "wrap"
            }}>
              {suggestedQuestions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(q)}
                  disabled={loading}
                  style={{
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    color: "var(--color-fg-muted)",
                    padding: "6px 12px",
                    borderRadius: "16px",
                    fontSize: "var(--text-xs)",
                    cursor: loading ? "not-allowed" : "pointer",
                    transition: "all 0.2s ease",
                    fontFamily: "var(--font-sans)",
                  }}
                  onMouseEnter={(e) => {
                    if (!loading) {
                      e.currentTarget.style.borderColor = "var(--color-fg)";
                      e.currentTarget.style.color = "var(--color-fg)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!loading) {
                      e.currentTarget.style.borderColor = "var(--color-border)";
                      e.currentTarget.style.color = "var(--color-fg-muted)";
                    }
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <div style={{ 
            position: "relative",
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: "12px",
            padding: "8px 12px",
            display: "flex",
            alignItems: "flex-end",
            gap: "12px"
          }}>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={summary ? "اسأل سؤالاً عن بياناتك..." : "يرجى رفع بيانات أولاً للبدء في المحادثة."}
              disabled={!summary || loading}
              style={{
                flex: 1,
                background: "transparent",
                border: "none",
                outline: "none",
                fontSize: "var(--text-sm)",
                color: "var(--color-fg)",
                resize: "none",
                fontFamily: "inherit",
                minHeight: "24px",
                maxHeight: "120px",
                padding: "4px 0"
              }}
              rows={1}
            />
            <button
              onClick={() => handleSend()}
              disabled={!input.trim() || loading || !summary}
              style={{
                background: input.trim() ? "var(--color-fg)" : "var(--color-border)",
                color: "var(--color-bg)",
                border: "none",
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: input.trim() ? "pointer" : "not-allowed",
                transition: "all 0.2s ease"
              }}
            >
              <Send size={16} style={{ marginLeft: "-2px" }} />
            </button>
          </div>

        </div>
        </div>
      </main>
    </div>
  );
}
