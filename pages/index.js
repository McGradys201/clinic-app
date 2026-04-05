import { useState, useEffect, useRef } from "react";

const DOCTORS = [
  { id: 1, name: "Олена Іваненко", specialty: "Терапевт", emoji: "🩺", slots: ["09:00","09:30","10:00","10:30","11:00","14:00","14:30","15:00"] },
  { id: 2, name: "Микола Петренко", specialty: "Кардіолог", emoji: "❤️", slots: ["08:30","09:00","10:30","11:30","13:00","15:30","16:00"] },
  { id: 3, name: "Юлія Коваль", specialty: "Невролог", emoji: "🧠", slots: ["09:00","10:00","11:00","13:30","14:00","15:00","16:30"] },
  { id: 4, name: "Андрій Мельник", specialty: "Хірург", emoji: "🔬", slots: ["08:00","09:30","11:00","12:00","14:30","15:00","16:00"] },
  { id: 5, name: "Тетяна Бондар", specialty: "Педіатр", emoji: "👶", slots: ["09:00","09:30","10:00","10:30","11:30","13:00","14:00","15:30"] },
];

function getNext7Days() {
  const days = [];
  const today = new Date();
  for (let i = 1; i <= 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    if (d.getDay() !== 0 && d.getDay() !== 6) days.push(d);
    if (days.length === 5) break;
  }
  return days;
}

function formatDate(d) {
  return d.toLocaleDateString("uk-UA", { weekday: "short", day: "numeric", month: "short" });
}
function formatDateFull(d) {
  return d.toLocaleDateString("uk-UA", { weekday: "long", day: "numeric", month: "long" });
}

export default function ClinicApp() {
  const [tab, setTab] = useState("book");
  const [step, setStep] = useState(0);
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [reason, setReason] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [cancelId, setCancelId] = useState(null);
  const [booked, setBooked] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Вітаю! Я AI-помічник клініки МедіКер. Можу відповісти на ваші запитання про лікарів, послуги або допомогти з записом. Чим можу допомогти?" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);
  const days = getNext7Days();

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const bookedSlots = appointments.map(a => `${a.doctorId}-${a.dateStr}-${a.time}`);
  const availableSlots = selectedDoctor && selectedDate
    ? selectedDoctor.slots.filter(s => !bookedSlots.includes(`${selectedDoctor.id}-${selectedDate.toDateString()}-${s}`))
    : [];

  function handleBook() {
    const appt = {
      id: Date.now(),
      doctorId: selectedDoctor.id,
      doctorName: selectedDoctor.name,
      specialty: selectedDoctor.specialty,
      emoji: selectedDoctor.emoji,
      dateStr: selectedDate.toDateString(),
      dateFull: formatDateFull(selectedDate),
      time: selectedTime,
      patientName,
      patientPhone,
      reason,
    };
    setAppointments(prev => [appt, ...prev]);
    setBooked(true);
  }

  function handleReset() {
    setStep(0); setSelectedDoctor(null); setSelectedDate(null); setSelectedTime(null);
    setPatientName(""); setPatientPhone(""); setReason(""); setBooked(false);
  }

  async function sendChat() {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setChatLoading(true);
    try {
      const doctorList = DOCTORS.map(d => `${d.emoji} ${d.name} — ${d.specialty}`).join(", ");
      const apptList = appointments.length > 0
        ? appointments.map(a => `${a.doctorName} (${a.specialty}) ${a.dateFull} о ${a.time}, пацієнт: ${a.patientName}`).join("; ")
        : "немає записів";

      const systemPrompt = `Ти AI-помічник приватної клініки "МедіКер" у Києві. Відповідай виключно українською мовою. Будь ввічливим, корисним та лаконічним.

Лікарі клініки: ${doctorList}.
Поточні записи: ${apptList}.

Можеш розповідати про лікарів, пояснювати як записатися, відповідати на загальні медичні запитання. НЕ ставь діагнози та НЕ призначай лікування. При серйозних симптомах — рекомендуй звернутися до лікаря або викликати швидку (103).`;

      // Виклик нашого серверного API — ключ захищений!
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemPrompt,
          messages: messages.slice(1).concat({ role: "user", content: userMsg }).map(m => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.text || m.content
          }))
        })
      });
      const data = await response.json();
      setMessages(prev => [...prev, { role: "assistant", text: data.text || "Вибачте, не вдалося отримати відповідь." }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", text: "Вибачте, виникла помилка. Спробуйте ще раз." }]);
    }
    setChatLoading(false);
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #f0f7ff 0%, #e8f4f8 50%, #f5f0ff 100%)", fontFamily: "'Segoe UI', system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #1a5276 0%, #2471a3 100%)", color: "white", padding: "20px 24px 0", boxShadow: "0 4px 20px rgba(26,82,118,0.3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <div style={{ fontSize: 32 }}>🏥</div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>МедіКер</div>
            <div style={{ fontSize: 12, opacity: 0.8 }}>Приватна клініка • Київ</div>
          </div>
          {appointments.length > 0 && (
            <div style={{ marginLeft: "auto", background: "#e74c3c", borderRadius: 12, padding: "2px 8px", fontSize: 12, fontWeight: 700 }}>
              {appointments.length}
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 0 }}>
          {[
            { key: "book", label: "📋 Запис" },
            { key: "appointments", label: "📅 Мої записи" },
            { key: "chat", label: "💬 AI-помічник" }
          ].map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              background: tab === t.key ? "white" : "transparent",
              color: tab === t.key ? "#1a5276" : "rgba(255,255,255,0.8)",
              border: "none", borderRadius: "10px 10px 0 0",
              padding: "10px 16px", fontSize: 13,
              fontWeight: tab === t.key ? 700 : 400, cursor: "pointer",
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      <div style={{ padding: "20px 16px", maxWidth: 600, margin: "0 auto" }}>

        {/* BOOKING */}
        {tab === "book" && (
          <div>
            {booked ? (
              <div style={{ background: "white", borderRadius: 20, padding: 32, textAlign: "center", boxShadow: "0 8px 32px rgba(0,0,0,0.08)" }}>
                <div style={{ fontSize: 64, marginBottom: 16 }}>✅</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#1a5276", marginBottom: 8 }}>Запис підтверджено!</div>
                <div style={{ color: "#555", marginBottom: 24, lineHeight: 1.6 }}>
                  {selectedDoctor.emoji} <strong>{selectedDoctor.name}</strong><br/>
                  📅 {formatDateFull(selectedDate)}<br/>
                  ⏰ {selectedTime}
                </div>
                <div style={{ background: "#f0f7ff", borderRadius: 12, padding: "12px 16px", fontSize: 13, color: "#1a5276", marginBottom: 24 }}>
                  Очікуйте підтвердження на номер <strong>{patientPhone}</strong>
                </div>
                <button onClick={handleReset} style={btnStyle("#1a5276")}>Записатись ще раз</button>
              </div>
            ) : (
              <div>
                {/* Progress bar */}
                <div style={{ display: "flex", alignItems: "center", marginBottom: 24, gap: 4 }}>
                  {["Лікар", "Дата", "Дані", "Підтвердження"].map((label, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", flex: i < 3 ? 1 : 0 }}>
                      <div style={{
                        width: 28, height: 28, borderRadius: "50%",
                        background: i <= step ? "#1a5276" : "#dde",
                        color: i <= step ? "white" : "#999",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 12, fontWeight: 700, flexShrink: 0, transition: "all 0.3s"
                      }}>{i < step ? "✓" : i + 1}</div>
                      {i < 3 && <div style={{ flex: 1, height: 2, background: i < step ? "#1a5276" : "#dde", margin: "0 4px" }} />}
                    </div>
                  ))}
                </div>

                {step === 0 && (
                  <div>
                    <h2 style={stepTitle}>Оберіть лікаря</h2>
                    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                      {DOCTORS.map(doc => (
                        <button key={doc.id} onClick={() => { setSelectedDoctor(doc); setStep(1); }} style={{
                          background: "white", color: "#222", border: "2px solid #e8edf0",
                          borderRadius: 16, padding: "16px 20px", textAlign: "left",
                          cursor: "pointer", display: "flex", alignItems: "center", gap: 16,
                          boxShadow: "0 2px 12px rgba(0,0,0,0.06)", fontSize: 15,
                        }}>
                          <span style={{ fontSize: 28 }}>{doc.emoji}</span>
                          <div>
                            <div style={{ fontWeight: 700 }}>{doc.name}</div>
                            <div style={{ fontSize: 13, opacity: 0.7, marginTop: 2 }}>{doc.specialty}</div>
                          </div>
                          <span style={{ marginLeft: "auto", opacity: 0.5 }}>›</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div>
                    <h2 style={stepTitle}>Оберіть дату та час</h2>
                    <div style={{ marginBottom: 20 }}>
                      <div style={{ fontSize: 13, color: "#666", marginBottom: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Дата</div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {days.map((d, i) => (
                          <button key={i} onClick={() => { setSelectedDate(d); setSelectedTime(null); }} style={{
                            background: selectedDate?.toDateString() === d.toDateString() ? "#1a5276" : "white",
                            color: selectedDate?.toDateString() === d.toDateString() ? "white" : "#333",
                            border: `2px solid ${selectedDate?.toDateString() === d.toDateString() ? "#1a5276" : "#e8edf0"}`,
                            borderRadius: 12, padding: "10px 14px", cursor: "pointer", fontSize: 13, fontWeight: 600,
                          }}>{formatDate(d)}</button>
                        ))}
                      </div>
                    </div>
                    {selectedDate && (
                      <div>
                        <div style={{ fontSize: 13, color: "#666", marginBottom: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>Час</div>
                        {availableSlots.length === 0 ? (
                          <div style={{ color: "#e74c3c", fontSize: 14, padding: 16, background: "#fff5f5", borderRadius: 12 }}>
                            На цей день немає вільних слотів. Оберіть іншу дату.
                          </div>
                        ) : (
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {availableSlots.map(t => (
                              <button key={t} onClick={() => setSelectedTime(t)} style={{
                                background: selectedTime === t ? "#1a5276" : "white",
                                color: selectedTime === t ? "white" : "#333",
                                border: `2px solid ${selectedTime === t ? "#1a5276" : "#e8edf0"}`,
                                borderRadius: 10, padding: "8px 16px", cursor: "pointer", fontSize: 14, fontWeight: 600,
                              }}>{t}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
                      <button onClick={() => setStep(0)} style={btnStyle("#888")}>← Назад</button>
                      <button onClick={() => setStep(2)} disabled={!selectedDate || !selectedTime} style={btnStyle("#1a5276", !selectedDate || !selectedTime)}>Далі →</button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div>
                    <h2 style={stepTitle}>Ваші дані</h2>
                    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                      <div>
                        <label style={labelStyle}>Ім'я та прізвище *</label>
                        <input value={patientName} onChange={e => setPatientName(e.target.value)} placeholder="Іванченко Марія Олексіївна" style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>Номер телефону *</label>
                        <input value={patientPhone} onChange={e => setPatientPhone(e.target.value)} placeholder="+380 XX XXX XX XX" style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>Причина звернення (необов'язково)</label>
                        <textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Опишіть скарги або мету візиту..." rows={3} style={{ ...inputStyle, resize: "vertical" }} />
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
                      <button onClick={() => setStep(1)} style={btnStyle("#888")}>← Назад</button>
                      <button onClick={() => setStep(3)} disabled={!patientName.trim() || !patientPhone.trim()} style={btnStyle("#1a5276", !patientName.trim() || !patientPhone.trim())}>Далі →</button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <h2 style={stepTitle}>Підтвердження запису</h2>
                    <div style={{ background: "white", borderRadius: 20, overflow: "hidden", boxShadow: "0 4px 20px rgba(0,0,0,0.08)", marginBottom: 24 }}>
                      <div style={{ background: "#1a5276", color: "white", padding: "16px 20px" }}>
                        <div style={{ fontSize: 13, opacity: 0.8 }}>Деталі запису</div>
                      </div>
                      <div style={{ padding: 20 }}>
                        {[
                          ["👨‍⚕️ Лікар", `${selectedDoctor?.emoji} ${selectedDoctor?.name}`],
                          ["🩺 Спеціальність", selectedDoctor?.specialty],
                          ["📅 Дата", selectedDate && formatDateFull(selectedDate)],
                          ["⏰ Час", selectedTime],
                          ["👤 Пацієнт", patientName],
                          ["📞 Телефон", patientPhone],
                          ...(reason ? [["📝 Причина", reason]] : [])
                        ].map(([label, val], i, arr) => (
                          <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: i < arr.length - 1 ? "1px solid #f0f0f0" : "none", gap: 16 }}>
                            <span style={{ color: "#888", fontSize: 14 }}>{label}</span>
                            <span style={{ fontWeight: 600, fontSize: 14, textAlign: "right" }}>{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 12 }}>
                      <button onClick={() => setStep(2)} style={btnStyle("#888")}>← Назад</button>
                      <button onClick={handleBook} style={btnStyle("#27ae60")}>✅ Підтвердити запис</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* APPOINTMENTS */}
        {tab === "appointments" && (
          <div>
            <h2 style={stepTitle}>Мої записи</h2>
            {appointments.length === 0 ? (
              <div style={{ background: "white", borderRadius: 20, padding: 40, textAlign: "center", boxShadow: "0 4px 20px rgba(0,0,0,0.06)" }}>
                <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
                <div style={{ color: "#888", fontSize: 15 }}>У вас немає активних записів</div>
                <button onClick={() => setTab("book")} style={{ ...btnStyle("#1a5276"), marginTop: 20, display: "inline-block" }}>Записатися на прийом</button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {appointments.map(a => (
                  <div key={a.id} style={{ background: "white", borderRadius: 18, overflow: "hidden", boxShadow: "0 4px 16px rgba(0,0,0,0.07)" }}>
                    <div style={{ background: "linear-gradient(135deg, #1a5276, #2471a3)", color: "white", padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ fontWeight: 700 }}>{a.emoji} {a.doctorName}</div>
                      <div style={{ fontSize: 12, opacity: 0.85 }}>{a.specialty}</div>
                    </div>
                    <div style={{ padding: "16px 18px" }}>
                      <div style={{ display: "flex", gap: 20, marginBottom: 12 }}>
                        <div>
                          <div style={{ fontSize: 11, color: "#888", marginBottom: 2 }}>ДАТА</div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{a.dateFull}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 11, color: "#888", marginBottom: 2 }}>ЧАС</div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{a.time}</div>
                        </div>
                      </div>
                      <div style={{ fontSize: 13, color: "#555", marginBottom: 14 }}>👤 {a.patientName} · 📞 {a.patientPhone}</div>
                      {cancelId === a.id ? (
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <span style={{ fontSize: 13, color: "#e74c3c" }}>Скасувати запис?</span>
                          <button onClick={() => { setAppointments(prev => prev.filter(x => x.id !== a.id)); setCancelId(null); }} style={{ background: "#e74c3c", color: "white", border: "none", borderRadius: 8, padding: "6px 14px", fontSize: 13, cursor: "pointer", fontWeight: 600 }}>Так</button>
                          <button onClick={() => setCancelId(null)} style={{ background: "#eee", color: "#555", border: "none", borderRadius: 8, padding: "6px 14px", fontSize: 13, cursor: "pointer" }}>Ні</button>
                        </div>
                      ) : (
                        <button onClick={() => setCancelId(a.id)} style={{ background: "#fff0f0", color: "#e74c3c", border: "1.5px solid #fcc", borderRadius: 10, padding: "8px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>🗑 Скасувати запис</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CHAT */}
        {tab === "chat" && (
          <div style={{ background: "white", borderRadius: 20, boxShadow: "0 4px 20px rgba(0,0,0,0.08)", overflow: "hidden", display: "flex", flexDirection: "column", height: "65vh" }}>
            <div style={{ background: "linear-gradient(135deg, #1a5276, #2471a3)", color: "white", padding: "16px 20px", display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 24 }}>🤖</div>
              <div>
                <div style={{ fontWeight: 700 }}>AI-помічник клініки</div>
                <div style={{ fontSize: 12, opacity: 0.8 }}>Завжди онлайн • МедіКер</div>
              </div>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
              {messages.map((m, i) => (
                <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                  <div style={{
                    maxWidth: "82%",
                    background: m.role === "user" ? "linear-gradient(135deg, #1a5276, #2471a3)" : "#f0f4f8",
                    color: m.role === "user" ? "white" : "#222",
                    borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                    padding: "12px 16px", fontSize: 14, lineHeight: 1.55,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.06)", whiteSpace: "pre-wrap"
                  }}>{m.text}</div>
                </div>
              ))}
              {chatLoading && (
                <div style={{ display: "flex" }}>
                  <div style={{ background: "#f0f4f8", borderRadius: "18px 18px 18px 4px", padding: "12px 18px", fontSize: 18, letterSpacing: 4 }}>•••</div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            <div style={{ padding: "12px 16px", borderTop: "1px solid #eee", display: "flex", gap: 10, background: "white" }}>
              <input
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendChat()}
                placeholder="Напишіть запитання..."
                disabled={chatLoading}
                style={{ flex: 1, border: "1.5px solid #e0e7ef", borderRadius: 14, padding: "10px 16px", fontSize: 14, outline: "none", background: "#f8fafc" }}
              />
              <button onClick={sendChat} disabled={chatLoading || !chatInput.trim()} style={{
                background: chatInput.trim() && !chatLoading ? "#1a5276" : "#ccc",
                color: "white", border: "none", borderRadius: 14, padding: "10px 18px",
                cursor: chatInput.trim() && !chatLoading ? "pointer" : "default", fontSize: 18,
              }}>➤</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const stepTitle = { fontSize: 20, fontWeight: 700, color: "#1a5276", marginBottom: 20, marginTop: 4 };
const labelStyle = { display: "block", fontSize: 13, fontWeight: 600, color: "#555", marginBottom: 6 };
const inputStyle = { width: "100%", border: "1.5px solid #e0e7ef", borderRadius: 12, padding: "12px 14px", fontSize: 15, outline: "none", boxSizing: "border-box", background: "#f8fafc", fontFamily: "inherit" };
function btnStyle(bg, disabled = false) {
  return { background: disabled ? "#c8d6e0" : bg, color: "white", border: "none", borderRadius: 12, padding: "12px 24px", fontSize: 15, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer", flex: 1 };
}
