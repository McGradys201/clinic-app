import { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт"];
const DAY_SHORT = ["", "Пн", "Вт", "Ср", "Чт", "Пт", "", ""];

const DOCTORS = [
  { id: 1, name: "Олена Іваненко", spec: "Терапевт", initials: "ОІ", pass: "doc1" },
  { id: 2, name: "Микола Петренко", spec: "Кардіолог", initials: "МП", pass: "doc2" },
  { id: 3, name: "Юлія Коваль", spec: "Невролог", initials: "ЮК", pass: "doc3" },
  { id: 4, name: "Андрій Мельник", spec: "Хірург", initials: "АМ", pass: "doc4" },
  { id: 5, name: "Тетяна Бондар", spec: "Педіатр", initials: "ТБ", pass: "doc5" },
];

const DEFAULT_SCHEDULE = {
  1: { Пн:["09:00","09:30","10:00","11:00","14:00","15:00"], Вт:["09:00","10:00","11:00","14:00"], Ср:["09:00","09:30","10:30","14:00","15:30"], Чт:["09:00","10:00","11:30","14:00"], Пт:["09:00","10:00","11:00"] },
  2: { Пн:["08:30","09:00","10:30","15:00"], Вт:["09:00","10:00","11:00","15:30"], Ср:["08:30","10:00","14:00"], Чт:["09:00","11:00","14:30"], Пт:["09:00","10:00"] },
  3: { Пн:["09:00","10:00","11:00","14:00"], Вт:["09:00","10:30","14:00","15:00"], Ср:["09:00","11:00","14:30"], Чт:["09:00","10:00","15:00"], Пт:["09:00","10:00","11:00"] },
  4: { Пн:["08:00","09:30","11:00","14:00"], Вт:["09:00","10:00","14:30"], Ср:["08:00","09:00","11:00"], Чт:["09:30","11:00","15:00"], Пт:["09:00","10:00"] },
  5: { Пн:["09:00","09:30","10:00","11:00","13:00"], Вт:["09:00","10:00","11:30","14:00"], Ср:["09:00","09:30","10:00","14:00"], Чт:["09:00","10:30","11:00"], Пт:["09:00","09:30","10:00"] },
};

function getNext5Days() {
  const res = []; const today = new Date();
  for (let i = 1; i <= 14 && res.length < 5; i++) {
    const d = new Date(today); d.setDate(today.getDate() + i);
    if (d.getDay() >= 1 && d.getDay() <= 5) res.push(d);
  }
  return res;
}

function dayLabel(d) { return d.toLocaleDateString("uk-UA", { weekday: "short", day: "numeric", month: "short" }); }
function dayShort(d) { return DAY_SHORT[d.getDay()]; }
function dateFull(d) { return d.toLocaleDateString("uk-UA", { weekday: "long", day: "numeric", month: "long" }); }

export default function App() {
  const [tab, setTab] = useState("patient");
  const [doctorTab, setDoctorTab] = useState("appointments");
  const [loggedInDoctor, setLoggedInDoctor] = useState(null);
  const [loginForm, setLoginForm] = useState({ login: "", pass: "", error: "" });
  const [booking, setBooking] = useState({ step: 0, doctorId: null, day: null, time: null, name: "", phone: "", reason: "" });
  const [booked, setBooked] = useState(false);
  const [appointments, setAppointments] = useState([]);
  const [schedule, setSchedule] = useState({});
  const [loading, setLoading] = useState(false);
  const [newSlotInputs, setNewSlotInputs] = useState({});
  const dates = getNext5Days();

  useEffect(() => { loadSchedule(); }, []);
  useEffect(() => { if (loggedInDoctor) loadAppointments(loggedInDoctor); }, [loggedInDoctor]);

  async function loadSchedule() {
    const { data } = await supabase.from("doctor_schedule").select("*");
    if (data && data.length > 0) {
      const s = {};
      data.forEach(row => {
        if (!s[row.doctor_id]) s[row.doctor_id] = {};
        s[row.doctor_id][row.day_name] = row.slots;
      });
      setSchedule(s);
    } else {
      setSchedule(DEFAULT_SCHEDULE);
      for (const [docId, days] of Object.entries(DEFAULT_SCHEDULE)) {
        for (const [day, slots] of Object.entries(days)) {
          await supabase.from("doctor_schedule").upsert(
            { doctor_id: parseInt(docId), day_name: day, slots },
            { onConflict: "doctor_id,day_name" }
          );
        }
      }
    }
  }

  async function loadAppointments(doctorId) {
    const { data } = await supabase.from("appointments").select("*").eq("doctor_id", doctorId).order("day").order("time");
    setAppointments(data || []);
  }

  async function confirmBooking() {
    setLoading(true);
    const b = booking;
    const { error } = await supabase.from("appointments").insert({
      doctor_id: b.doctorId, day: b.day, time: b.time,
      patient_name: b.name, patient_phone: b.phone, reason: b.reason, status: "pending"
    });
    if (!error) setBooked(true);
    setLoading(false);
  }

  async function updateAppt(id, status) {
    await supabase.from("appointments").update({ status }).eq("id", id);
    loadAppointments(loggedInDoctor);
  }

  async function addSlot(docId, day) {
    const val = newSlotInputs[day]; if (!val) return;
    const current = schedule[docId]?.[day] || [];
    if (current.includes(val)) return;
    const updated = [...current, val].sort();
    await supabase.from("doctor_schedule").upsert({ doctor_id: docId, day_name: day, slots: updated }, { onConflict: "doctor_id,day_name" });
    setSchedule(prev => ({ ...prev, [docId]: { ...prev[docId], [day]: updated } }));
    setNewSlotInputs(prev => ({ ...prev, [day]: "" }));
  }

  async function removeSlot(docId, day, slot) {
    const updated = (schedule[docId]?.[day] || []).filter(s => s !== slot);
    await supabase.from("doctor_schedule").upsert({ doctor_id: docId, day_name: day, slots: updated }, { onConflict: "doctor_id,day_name" });
    setSchedule(prev => ({ ...prev, [docId]: { ...prev[docId], [day]: updated } }));
  }

  function getTakenSlots(doctorId, day) {
    return appointments.filter(a => a.doctor_id === doctorId && a.day === day && a.status !== "cancelled").map(a => a.time);
  }

  function doLogin() {
    const doc = DOCTORS.find(d => "doc" + d.id === loginForm.login && d.pass === loginForm.pass);
    if (doc) { setLoggedInDoctor(doc.id); setLoginForm({ login: "", pass: "", error: "" }); }
    else setLoginForm(f => ({ ...f, error: "Невірний логін або пароль" }));
  }

  const doc = loggedInDoctor ? DOCTORS.find(d => d.id === loggedInDoctor) : null;
  const bookingDoc = booking.doctorId ? DOCTORS.find(d => d.id === booking.doctorId) : null;

  return (
    <div style={S.app}>
      <div style={S.header}>
        <div>
          <div style={S.logoName}>Медичний центр Erisma</div>
          <div style={S.logoSub}>м. Хмельницький</div>
        </div>
        <div style={S.headerTabs}>
          <button style={tab === "patient" ? S.tabActive : S.tab} onClick={() => setTab("patient")}>Пацієнт</button>
          <button style={tab === "doctor" ? S.tabActive : S.tab} onClick={() => setTab("doctor")}>Лікар</button>
        </div>
      </div>

      <div style={S.main}>
        {tab === "patient" ? (
          booked ? (
            <div style={{ ...S.card, textAlign: "center", padding: 40 }}>
              <div style={{ fontSize: 48, color: "#27ae60", marginBottom: 12 }}>✓</div>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Запис підтверджено!</div>
              <div style={{ color: "#666", lineHeight: 1.8, marginBottom: 24 }}>
                {bookingDoc?.name} ({bookingDoc?.spec})<br />
                {dateFull(new Date(booking.day))} о {booking.time}<br />
                Очікуйте дзвінка на <strong>{booking.phone}</strong>
              </div>
              <div style={{ fontSize: 12, color: "#bbb", marginBottom: 20 }}>Медичний центр Erisma · м. Хмельницький</div>
              <button style={S.btnPrimary} onClick={() => { setBooked(false); setBooking({ step: 0, doctorId: null, day: null, time: null, name: "", phone: "", reason: "" }); }}>
                Записатися ще раз
              </button>
            </div>
          ) : (
            <>
              <div style={S.progress}>
                {["Лікар","Дата","Дані","Підтвердження"].map((s, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", flex: i < 3 ? 1 : 0 }}>
                    <div style={{ ...S.stepDot, ...(i < booking.step ? S.stepDone : i === booking.step ? S.stepActive : {}) }}>
                      {i < booking.step ? "✓" : i + 1}
                    </div>
                    {i < 3 && <div style={{ flex: 1, height: 1, background: i < booking.step ? "#27ae60" : "#e0e0e0", margin: "0 4px" }} />}
                  </div>
                ))}
              </div>

              <div style={S.card}>
                {booking.step === 0 && (
                  <>
                    <div style={S.cardTitle}>Оберіть лікаря</div>
                    {DOCTORS.map(d => (
                      <button key={d.id} onClick={() => setBooking(b => ({ ...b, doctorId: d.id, day: null, time: null, step: 1 }))}
                        style={{ ...S.doctorBtn, ...(booking.doctorId === d.id ? S.doctorBtnSel : {}) }}>
                        <div style={S.avatar}>{d.initials}</div>
                        <div style={{ textAlign: "left" }}>
                          <div style={{ fontWeight: 600, fontSize: 15 }}>{d.name}</div>
                          <div style={{ fontSize: 13, color: "#888", marginTop: 2 }}>{d.spec}</div>
                        </div>
                        <span style={{ marginLeft: "auto", color: "#ccc", fontSize: 18 }}>›</span>
                      </button>
                    ))}
                  </>
                )}

                {booking.step === 1 && bookingDoc && (
                  <>
                    <div style={S.cardTitle}>Дата та час — {bookingDoc.name}</div>
                    <div style={S.sectLabel}>Оберіть день</div>
                    <div style={S.chips}>
                      {dates.map((d, i) => {
                        const ds = dayShort(d);
                        const has = (schedule[bookingDoc.id]?.[ds] || []).length > 0;
                        return (
                          <button key={i} onClick={() => has && setBooking(b => ({ ...b, day: d.toDateString(), time: null }))}
                            style={{ ...S.chip, ...(booking.day === d.toDateString() ? S.chipSel : {}), ...(!has ? { opacity: .4, cursor: "not-allowed" } : {}) }}>
                            {dayLabel(d)}
                          </button>
                        );
                      })}
                    </div>
                    {booking.day && (() => {
                      const ds = dayShort(new Date(booking.day));
                      const slots = schedule[bookingDoc.id]?.[ds] || [];
                      const taken = getTakenSlots(bookingDoc.id, booking.day);
                      return (
                        <>
                          <div style={S.sectLabel}>Вільний час</div>
                          {slots.length === 0
                            ? <div style={S.empty}>Немає слотів на цей день</div>
                            : <div style={S.slotGrid}>
                                {slots.map(t => {
                                  const isTaken = taken.includes(t);
                                  return (
                                    <button key={t} disabled={isTaken} onClick={() => setBooking(b => ({ ...b, time: t }))}
                                      style={{ ...S.slot, ...(isTaken ? S.slotTaken : booking.time === t ? S.slotSel : {}) }}>
                                      {t}{isTaken ? " ×" : ""}
                                    </button>
                                  );
                                })}
                              </div>
                          }
                        </>
                      );
                    })()}
                    <div style={S.btns}>
                      <button style={S.btn} onClick={() => setBooking(b => ({ ...b, step: 0 }))}>← Назад</button>
                      <button style={S.btnPrimary} disabled={!booking.day || !booking.time} onClick={() => setBooking(b => ({ ...b, step: 2 }))}>Далі →</button>
                    </div>
                  </>
                )}

                {booking.step === 2 && (
                  <>
                    <div style={S.cardTitle}>Ваші дані</div>
                    {[["Ім'я та прізвище *","name","Іваненко Марія Петрівна",false],["Номер телефону *","phone","+380 XX XXX XX XX",false],["Причина звернення","reason","Опишіть скарги...",true]].map(([label,field,ph,multi]) => (
                      <div key={field} style={{ marginBottom: 14 }}>
                        <label style={S.label}>{label}</label>
                        {multi
                          ? <textarea value={booking[field]} onChange={e => setBooking(b => ({ ...b, [field]: e.target.value }))} placeholder={ph} rows={3} style={{ ...S.input, resize: "vertical" }} />
                          : <input value={booking[field]} onChange={e => setBooking(b => ({ ...b, [field]: e.target.value }))} placeholder={ph} style={S.input} />
                        }
                      </div>
                    ))}
                    <div style={S.btns}>
                      <button style={S.btn} onClick={() => setBooking(b => ({ ...b, step: 1 }))}>← Назад</button>
                      <button style={S.btnPrimary} disabled={!booking.name.trim() || !booking.phone.trim()} onClick={() => setBooking(b => ({ ...b, step: 3 }))}>Далі →</button>
                    </div>
                  </>
                )}

                {booking.step === 3 && bookingDoc && (
                  <>
                    <div style={S.cardTitle}>Підтвердження запису</div>
                    <table style={{ width: "100%", fontSize: 14, borderCollapse: "collapse", marginBottom: 4 }}>
                      <tbody>
                        {[["Лікар",bookingDoc.name],["Спеціальність",bookingDoc.spec],["Дата",dateFull(new Date(booking.day))],["Час",booking.time],["Пацієнт",booking.name],["Телефон",booking.phone],...(booking.reason?[["Причина",booking.reason]]:[])].map(([l,v]) => (
                          <tr key={l}><td style={{ color: "#888", padding: "8px 0", borderBottom: "1px solid #f5f5f5", width: "40%" }}>{l}</td><td style={{ fontWeight: 500, padding: "8px 0", borderBottom: "1px solid #f5f5f5" }}>{v}</td></tr>
                        ))}
                      </tbody>
                    </table>
                    <div style={S.btns}>
                      <button style={S.btn} onClick={() => setBooking(b => ({ ...b, step: 2 }))}>← Назад</button>
                      <button style={{ ...S.btnPrimary, background: "#27ae60", borderColor: "#27ae60" }} disabled={loading} onClick={confirmBooking}>
                        {loading ? "Зберігаємо..." : "✓ Підтвердити запис"}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )
        ) : (
          !loggedInDoctor ? (
            <div style={{ display: "flex", justifyContent: "center", minHeight: "60vh", alignItems: "center" }}>
              <div style={{ ...S.card, maxWidth: 360, width: "100%" }}>
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Кабінет лікаря</div>
                <div style={{ fontSize: 13, color: "#888", marginBottom: 24 }}>Медичний центр Erisma · м. Хмельницький</div>
                {[["Логін","login","text","наприклад: doc1"],["Пароль","pass","password","••••••"]].map(([l,k,t,ph]) => (
                  <div key={k} style={{ marginBottom: 14 }}>
                    <label style={S.label}>{l}</label>
                    <input type={t} value={loginForm[k]} placeholder={ph} onChange={e => setLoginForm(f => ({ ...f, [k]: e.target.value }))} onKeyDown={e => e.key === "Enter" && doLogin()} style={S.input} />
                  </div>
                ))}
                {loginForm.error && <div style={{ color: "#e74c3c", fontSize: 13, marginBottom: 10 }}>{loginForm.error}</div>}
                <button style={{ ...S.btnPrimary, width: "100%", flex: "none" }} onClick={doLogin}>Увійти</button>
                <div style={{ fontSize: 12, color: "#ccc", marginTop: 16, lineHeight: 1.7 }}>Тестові дані:<br />doc1/doc1 · doc2/doc2 · doc3/doc3</div>
              </div>
            </div>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={S.avatar}>{doc.initials}</div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{doc.name}</div>
                    <div style={{ fontSize: 12, color: "#888" }}>{doc.spec} · Erisma</div>
                  </div>
                </div>
                <button style={{ ...S.btn, flex: "none", padding: "6px 14px", fontSize: 13 }} onClick={() => { setLoggedInDoctor(null); setAppointments([]); }}>Вийти</button>
              </div>
              <div style={S.doctorTabs}>
                {[["appointments","Записи"],["schedule","Розклад"]].map(([key,label]) => (
                  <button key={key} style={doctorTab === key ? S.dpTabActive : S.dpTab} onClick={() => setDoctorTab(key)}>{label}</button>
                ))}
              </div>
              {doctorTab === "appointments" ? (
                appointments.length === 0
                  ? <div style={S.empty}>Немає записів</div>
                  : appointments.map(a => (
                    <div key={a.id} style={S.apptRow}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>{a.patient_name}</div>
                          <div style={{ fontSize: 13, color: "#888" }}>{a.patient_phone}</div>
                        </div>
                        <span style={{ ...S.badge, ...(a.status === "pending" ? S.badgePending : a.status === "confirmed" ? S.badgeConfirmed : S.badgeCancelled) }}>
                          {a.status === "pending" ? "Очікує" : a.status === "confirmed" ? "Підтверджено" : "Скасовано"}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: "#666", display: "flex", gap: 16, flexWrap: "wrap" }}>
                        <span>{dateFull(new Date(a.day))}</span><span>{a.time}</span>{a.reason && <span>{a.reason}</span>}
                      </div>
                      {a.status !== "cancelled" && (
                        <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                          {a.status === "pending" && (
                            <button style={{ ...S.btn, flex:1, background:"#eafaf1", borderColor:"#a9dfbf", color:"#27ae60", fontSize:13, padding:7 }} onClick={() => updateAppt(a.id, "confirmed")}>✓ Підтвердити</button>
                          )}
                          <button style={{ ...S.btn, flex:1, background:"#fdf2f2", borderColor:"#f5b7b1", color:"#e74c3c", fontSize:13, padding:7 }} onClick={() => updateAppt(a.id, "cancelled")}>✕ Скасувати</button>
                        </div>
                      )}
                    </div>
                  ))
              ) : (
                <div style={S.card}>
                  <div style={{ ...S.cardTitle, marginBottom: 4 }}>Управління розкладом</div>
                  <div style={{ fontSize: 12, color: "#aaa", marginBottom: 16 }}>Зміни зберігаються автоматично для всіх пристроїв</div>
                  {DAYS.map(day => {
                    const slots = schedule[doc.id]?.[day] || [];
                    return (
                      <div key={day} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "1px solid #f5f5f5" }}>
                        <div style={{ fontSize: 13, fontWeight: 700, width: 32, flexShrink: 0 }}>{day}</div>
                        <div style={{ flex: 1, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
                          {slots.map(s => (
                            <span key={s} style={S.slotTag}>{s}
                              <button onClick={() => removeSlot(doc.id, day, s)} style={{ border:"none", background:"none", cursor:"pointer", fontSize:14, color:"#ccc", padding:0, lineHeight:1 }}>×</button>
                            </span>
                          ))}
                          {slots.length === 0 && <span style={{ fontSize: 12, color: "#ccc" }}>немає слотів</span>}
                          <div style={{ display: "flex", gap: 6, alignItems: "center", marginLeft: 4 }}>
                            <input type="time" value={newSlotInputs[day] || ""} onChange={e => setNewSlotInputs(p => ({ ...p, [day]: e.target.value }))}
                              style={{ ...S.input, width: 100, padding: "5px 8px", fontSize: 12 }} />
                            <button style={{ ...S.btnPrimary, flex:"none", padding:"5px 12px", fontSize:12 }} onClick={() => addSlot(doc.id, day)}>+ Додати</button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )
        )}
      </div>
    </div>
  );
}

const S = {
  app: { minHeight:"100vh", background:"#f8fafc", fontFamily:"'Segoe UI',system-ui,sans-serif" },
  header: { background:"white", borderBottom:"1px solid #eee", padding:"12px 20px", display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:10 },
  logoName: { fontSize:16, fontWeight:700, color:"#1a3a5c" },
  logoSub: { fontSize:11, color:"#aaa", marginTop:1 },
  headerTabs: { display:"flex", gap:4 },
  tab: { padding:"6px 14px", borderRadius:8, border:"1px solid #eee", fontSize:13, cursor:"pointer", color:"#888", background:"transparent" },
  tabActive: { padding:"6px 14px", borderRadius:8, border:"1px solid #d0e4f7", fontSize:13, cursor:"pointer", color:"#1a5276", background:"#eaf3fb", fontWeight:600 },
  main: { padding:"20px 16px", maxWidth:600, margin:"0 auto" },
  card: { background:"white", borderRadius:16, padding:20, marginBottom:16, boxShadow:"0 2px 12px rgba(0,0,0,0.06)" },
  cardTitle: { fontSize:15, fontWeight:700, color:"#1a3a5c", marginBottom:16 },
  sectLabel: { fontSize:11, fontWeight:600, color:"#bbb", textTransform:"uppercase", letterSpacing:".5px", marginBottom:8 },
  progress: { display:"flex", alignItems:"center", gap:4, marginBottom:20 },
  stepDot: { width:26, height:26, borderRadius:"50%", border:"1px solid #ddd", display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:600, color:"#bbb", background:"#f8f8f8", flexShrink:0 },
  stepDone: { background:"#eafaf1", borderColor:"#a9dfbf", color:"#27ae60" },
  stepActive: { background:"#eaf3fb", borderColor:"#85c1e9", color:"#1a5276" },
  doctorBtn: { width:"100%", display:"flex", alignItems:"center", gap:12, padding:"12px 14px", border:"1px solid #eee", borderRadius:12, background:"white", cursor:"pointer", marginBottom:8 },
  doctorBtnSel: { borderColor:"#85c1e9", background:"#eaf3fb" },
  avatar: { width:36, height:36, borderRadius:"50%", background:"#eaf3fb", display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:700, color:"#1a5276", flexShrink:0 },
  chips: { display:"flex", flexWrap:"wrap", gap:8, marginBottom:16 },
  chip: { padding:"7px 13px", border:"1px solid #eee", borderRadius:10, fontSize:13, cursor:"pointer", color:"#666", background:"white" },
  chipSel: { background:"#eaf3fb", borderColor:"#85c1e9", color:"#1a5276", fontWeight:600 },
  slotGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(78px,1fr))", gap:8, marginBottom:16 },
  slot: { padding:8, border:"1px solid #eee", borderRadius:8, fontSize:13, textAlign:"center", cursor:"pointer", color:"#666", background:"white" },
  slotSel: { background:"#eaf3fb", borderColor:"#85c1e9", color:"#1a5276", fontWeight:600 },
  slotTaken: { opacity:.35, cursor:"not-allowed", textDecoration:"line-through" },
  input: { width:"100%", padding:"9px 12px", border:"1px solid #e0e7ef", borderRadius:10, fontSize:14, background:"white", fontFamily:"inherit", boxSizing:"border-box" },
  label: { display:"block", fontSize:12, color:"#888", marginBottom:5 },
  btns: { display:"flex", gap:10, marginTop:16 },
  btn: { flex:1, padding:"9px 16px", borderRadius:10, fontSize:14, fontWeight:500, cursor:"pointer", border:"1px solid #eee", background:"white", color:"#555" },
  btnPrimary: { flex:1, padding:"9px 16px", borderRadius:10, fontSize:14, fontWeight:700, cursor:"pointer", border:"1px solid #1a5276", background:"#1a5276", color:"white" },
  apptRow: { background:"white", borderRadius:14, padding:16, marginBottom:10, boxShadow:"0 2px 10px rgba(0,0,0,0.06)" },
  badge: { display:"inline-block", padding:"3px 10px", borderRadius:8, fontSize:11, fontWeight:700 },
  badgePending: { background:"#fef9e7", color:"#d4ac0d" },
  badgeConfirmed: { background:"#eafaf1", color:"#27ae60" },
  badgeCancelled: { background:"#fdf2f2", color:"#e74c3c" },
  doctorTabs: { display:"flex", gap:4, marginBottom:16 },
  dpTab: { padding:"7px 16px", borderRadius:8, border:"1px solid transparent", fontSize:13, cursor:"pointer", color:"#888", background:"transparent" },
  dpTabActive: { padding:"7px 16px", borderRadius:8, border:"1px solid #eee", fontSize:13, cursor:"pointer", color:"#1a3a5c", background:"white", fontWeight:600 },
  slotTag: { display:"inline-flex", alignItems:"center", gap:5, padding:"4px 9px", background:"#f5f5f5", border:"1px solid #eee", borderRadius:8, fontSize:12, color:"#555", margin:2 },
  empty: { textAlign:"center", padding:"32px 16px", color:"#bbb", fontSize:14 },
};
