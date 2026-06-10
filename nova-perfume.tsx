import { useState, useRef, useEffect, useCallback } from "react";

// ─── Data ─────────────────────────────────────────────────────────────────────
const INITIAL_PRODUCTS = [
  { id:"NV-001", name:"Sauvage Inspired", inspiredBy:"Dior Sauvage", gender:"Male", price:15000, stock:24, fragrance:"Woody Aromatic", top:"Bergamot, Pepper", middle:"Lavender, Geranium", base:"Ambroxan, Cedarwood", image:"https://images.unsplash.com/photo-1541643600914-78b084683702?w=300&q=80" },
  { id:"NV-002", name:"Baccarat Rouge Inspired", inspiredBy:"Baccarat Rouge 540", gender:"Unisex", price:18000, stock:15, fragrance:"Floral Woody Musk", top:"Saffron, Jasmine", middle:"Amberwood, Ambergris", base:"Fir Resin, Cedar", image:"https://images.unsplash.com/photo-1588776814546-1ffbb4d6a699?w=300&q=80" },
  { id:"NV-003", name:"Black Opium Inspired", inspiredBy:"YSL Black Opium", gender:"Female", price:15000, stock:3, fragrance:"Oriental Vanilla", top:"Pink Pepper, Orange Blossom", middle:"Coffee, Jasmine", base:"Vanilla, Patchouli, White Musk", image:"https://images.unsplash.com/photo-1590156206657-aec522b7d1ee?w=300&q=80" },
  { id:"NV-004", name:"La Vie Est Belle Inspired", inspiredBy:"Lancôme La Vie Est Belle", gender:"Female", price:14000, stock:20, fragrance:"Oriental Gourmand", top:"Blackcurrant, Pear", middle:"Iris, Jasmine, Orange Blossom", base:"Praline, Vanilla, Sandalwood", image:"https://images.unsplash.com/photo-1563170351-be82bc888aa4?w=300&q=80" },
  { id:"NV-005", name:"Aventus Inspired", inspiredBy:"Creed Aventus", gender:"Male", price:20000, stock:8, fragrance:"Fruity Chypre", top:"Pineapple, Bergamot, Blackcurrant", middle:"Rose, Birch, Patchouli", base:"Musk, Oakmoss, Ambergris", image:"https://images.unsplash.com/photo-1595425970377-c9703cf48b6e?w=300&q=80" },
  { id:"NV-006", name:"Chance Inspired", inspiredBy:"Chanel Chance", gender:"Female", price:16000, stock:2, fragrance:"Floral Woody", top:"Citrus, Pink Pepper", middle:"Jasmine, Iris", base:"Patchouli, White Musk, Vetiver", image:"https://images.unsplash.com/photo-1576618148400-f54bed99fcfd?w=300&q=80" },
];

const DELIVERY_FEE = 3000;
const ADMIN_PIN = "1234"; // changeable
const formatMoney = n => (n||0).toLocaleString() + " Ks";
const generateOrderId = () => "ORD-" + Date.now().toString().slice(-6);

// ─── Notification Sound (Web Audio API — no external files needed) ────────────
function playOrderSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.13;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.35, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.start(t); osc.stop(t + 0.36);
    });
    // extra sparkle
    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.connect(g2); g2.connect(ctx.destination);
      osc2.type = "triangle"; osc2.frequency.value = 1318.5;
      g2.gain.setValueAtTime(0.2, ctx.currentTime);
      g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc2.start(ctx.currentTime); osc2.stop(ctx.currentTime + 0.5);
    }, 520);
  } catch(e) { console.log("Audio not available"); }
}

function playConfirmSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [392, 523.25].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.connect(g); g.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.start(t); osc.stop(t + 0.41);
    });
  } catch(e) {}
}

function playRejectSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.connect(g); g.connect(ctx.destination);
    osc.type = "sawtooth"; osc.frequency.value = 220;
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.31);
  } catch(e) {}
}

// ─── Admin PIN Modal ──────────────────────────────────────────────────────────
function PinModal({ onSuccess, onCancel }) {
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const gold = "#d4af37", purple = "#9d4fc7", border = "#2a1f3a";

  const tryPin = (p) => {
    if (p === ADMIN_PIN) { onSuccess(); }
    else if (p.length === 4) {
      setShake(true); setPin("");
      setTimeout(() => setShake(false), 500);
    }
  };

  const press = (v) => {
    const next = pin + v;
    setPin(next);
    if (next.length === 4) tryPin(next);
  };

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.92)", zIndex:200, display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"sans-serif" }}>
      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}`}</style>
      <div style={{ background:"#12101a", border:`1px solid ${border}`, borderRadius:24, padding:"32px 28px", width:300, textAlign:"center" }}>
        <div style={{ fontSize:32, marginBottom:8 }}>🔐</div>
        <div style={{ fontWeight:700, fontSize:16, color:"#fff", marginBottom:4 }}>Admin Access</div>
        <div style={{ fontSize:12, color:"#9d7ab8", marginBottom:24 }}>PIN ရိုက်ထည့်ပါ</div>

        {/* PIN dots */}
        <div style={{ display:"flex", justifyContent:"center", gap:14, marginBottom:28, animation:shake?"shake 0.4s ease":"none" }}>
          {[0,1,2,3].map(i => (
            <div key={i} style={{ width:16, height:16, borderRadius:"50%", background:i < pin.length ? gold : "transparent", border:`2px solid ${i < pin.length ? gold : border}`, transition:"all 0.15s" }} />
          ))}
        </div>

        {/* Numpad */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:10, marginBottom:14 }}>
          {[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map((v,i) => (
            <button key={i} onClick={() => { if(v==="⌫") setPin(p=>p.slice(0,-1)); else if(v!=="") press(String(v)); }}
              style={{ padding:"16px 0", background:v===""?"transparent":"#1a0a2e", border:`1px solid ${v===""?"transparent":border}`, borderRadius:12, color:v==="⌫"?"#ff6b6b":gold, fontSize:18, fontWeight:700, cursor:v===""?"default":"pointer" }}>
              {v}
            </button>
          ))}
        </div>
        <button onClick={onCancel} style={{ width:"100%", padding:"10px", background:"transparent", border:`1px solid ${border}`, borderRadius:10, color:"#9d7ab8", cursor:"pointer", fontSize:13 }}>ပယ်ဖျက်</button>
      </div>
    </div>
  );
}

// ─── Welcome Screen ───────────────────────────────────────────────────────────
function WelcomeScreen({ onEnter }) {
  const [tapCount, setTapCount] = useState(0);
  const [showPin, setShowPin] = useState(false);
  const tapTimer = useRef(null);
  const gold = "#d4af37", purple = "#9d4fc7";

  // Secret: tap the 💎 gem 5 times to open admin
  const handleGemTap = () => {
    const next = tapCount + 1;
    setTapCount(next);
    clearTimeout(tapTimer.current);
    if (next >= 5) { setTapCount(0); setShowPin(true); return; }
    tapTimer.current = setTimeout(() => setTapCount(0), 2000);
  };

  return (
    <div style={{ minHeight:"100vh", background:`linear-gradient(135deg,#0a0a0f 0%,#1a0a1f 50%,#0f0a15 100%)`, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", fontFamily:"Georgia,serif", position:"relative", overflow:"hidden" }}>
      <style>{`
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-18px)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(28px)}to{opacity:1;transform:translateY(0)}}
        @keyframes glow{0%,100%{box-shadow:0 0 30px rgba(157,79,199,0.4)}50%{box-shadow:0 0 60px rgba(157,79,199,0.8)}}
        .p1{animation:fadeUp 0.9s ease forwards}
        .p2{animation:fadeUp 0.9s 0.25s ease forwards;opacity:0}
        .p3{animation:fadeUp 0.9s 0.5s ease forwards;opacity:0}
      `}</style>
      {[...Array(18)].map((_,i) => (
        <div key={i} style={{ position:"absolute", width:2, height:2, borderRadius:"50%", background:gold, opacity:Math.random()*0.5+0.15, left:`${Math.random()*100}%`, top:`${Math.random()*100}%`, animation:`float ${3+Math.random()*4}s ease-in-out infinite`, animationDelay:`${Math.random()*3}s` }} />
      ))}

      <div className="p1" style={{ textAlign:"center" }}>
        <div style={{ fontSize:11, letterSpacing:10, color:gold, marginBottom:10, fontFamily:"sans-serif", fontWeight:300 }}>✦ NOVA ✦</div>
        <div style={{ fontSize:52, fontWeight:700, color:"#fff", letterSpacing:4, lineHeight:1.1 }}>Inspired</div>
        <div style={{ fontSize:52, fontWeight:300, color:"#e8c4e8", letterSpacing:8, lineHeight:1.1 }}>Perfume</div>
        <div style={{ width:80, height:1, background:`linear-gradient(90deg,transparent,${gold},transparent)`, margin:"20px auto" }} />
        <div style={{ color:"#9d7ab8", fontSize:13, letterSpacing:3, fontFamily:"sans-serif", fontWeight:300 }}>မင်္ဂလာပါ • WELCOME</div>
      </div>

      <div className="p2" style={{ margin:"36px 0", textAlign:"center" }}>
        <div onClick={handleGemTap} style={{ width:90, height:90, borderRadius:"50%", background:`linear-gradient(135deg,${purple},${gold})`, margin:"0 auto 14px", display:"flex", alignItems:"center", justifyContent:"center", fontSize:36, animation:"glow 2.5s ease-in-out infinite", cursor:"pointer", userSelect:"none", WebkitUserSelect:"none" }}>💎</div>
        <div style={{ color:"#e8c4e8", fontSize:14, fontFamily:"sans-serif", fontWeight:300 }}>NOVA AI Salesgirl</div>
        <div style={{ color:"#9d7ab8", fontSize:11, fontFamily:"sans-serif", marginTop:4 }}>ရေမွေးများကို ကျွမ်းကျင်စွာ ညွှန်ကြားပေးမည်</div>
        {tapCount > 0 && tapCount < 5 && <div style={{ fontSize:10, color:"#9d7ab8", marginTop:6, opacity:0.6 }}>{"●".repeat(tapCount)}{"○".repeat(5-tapCount)}</div>}
      </div>

      <div className="p3">
        <button onClick={() => onEnter("customer")} style={{ padding:"14px 48px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, color:"#fff", border:"none", borderRadius:40, fontSize:14, fontFamily:"sans-serif", letterSpacing:2, cursor:"pointer", boxShadow:`0 8px 30px rgba(157,79,199,0.4)` }}>🛍️ SHOP NOW</button>
      </div>

      {showPin && <PinModal onSuccess={() => { setShowPin(false); onEnter("admin"); }} onCancel={() => setShowPin(false)} />}
    </div>
  );
}

// ─── Customer View ────────────────────────────────────────────────────────────
function CustomerView({ products, onNewOrder, onBack }) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState(null);
  const [qty, setQty] = useState(1);
  const [info, setInfo] = useState({ name:"", phone:"", address:"" });
  const [payment, setPayment] = useState("KPay");
  const [slipPreview, setSlipPreview] = useState(null);
  const [doneOrderId] = useState(() => generateOrderId());
  const fileRef = useRef();

  const bg="#0a0a0f", card="#12101a", border="#2a1f3a", gold="#d4af37", purple="#9d4fc7";
  const inputStyle = { width:"100%", padding:"13px 16px", background:"#0c0b14", border:`1px solid ${border}`, borderRadius:12, color:"#fff", fontSize:14, outline:"none", boxSizing:"border-box" };
  const labelStyle = { fontSize:11, color:"#9d7ab8", letterSpacing:1, marginBottom:6, display:"block" };

  const subtotal = selected ? selected.price * qty : 0;
  const total = subtotal + DELIVERY_FEE;

  const handleSlip = e => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => setSlipPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const confirmOrder = () => {
    const ord = { id:doneOrderId, date:new Date().toISOString(), productId:selected.id, productName:selected.name, qty, unitPrice:selected.price, subtotal, deliveryFee:DELIVERY_FEE, total, customer:info.name, phone:info.phone, address:info.address, payment, status:"Waiting", slip:slipPreview };
    onNewOrder(ord);
    setStep(6);
  };

  const stepLabels = ["ရွေးချယ်","အသေးစိတ်","အရေအတွက်","လိပ်စာ","ငွေပေး","Slip","✓"];

  return (
    <div style={{ minHeight:"100vh", background:bg, fontFamily:"sans-serif", color:"#fff", maxWidth:480, margin:"0 auto" }}>
      <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}} .fu{animation:fadeUp 0.28s ease}`}</style>
      {/* Header */}
      <div style={{ background:"linear-gradient(135deg,#1a0a2e,#0f0a15)", padding:"14px 20px", borderBottom:`1px solid ${border}`, display:"flex", alignItems:"center", gap:12, position:"sticky", top:0, zIndex:10 }}>
        <button onClick={step===0 ? onBack : ()=>setStep(s=>Math.max(0,s-1))} style={{ background:"none", border:"none", color:"#9d7ab8", cursor:"pointer", fontSize:22, padding:"0 4px", lineHeight:1 }}>←</button>
        <div style={{ width:36, height:36, borderRadius:"50%", background:`linear-gradient(135deg,${purple},${gold})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18 }}>💎</div>
        <div style={{ flex:1 }}>
          <div style={{ fontWeight:700, fontSize:14, letterSpacing:1 }}>NOVA Inspired Perfume</div>
          <div style={{ fontSize:10, color:"#9d7ab8" }}>● Online</div>
        </div>
      </div>

      {/* Progress */}
      {step < 6 && (
        <div style={{ padding:"10px 20px 6px", background:"#0e0c18" }}>
          <div style={{ display:"flex", gap:3 }}>
            {[0,1,2,3,4,5].map(i=>(
              <div key={i} style={{ flex:1, height:3, borderRadius:2, background:i<=step?gold:"#2a1f3a", transition:"background 0.3s" }} />
            ))}
          </div>
          <div style={{ fontSize:10, color:"#9d7ab8", marginTop:4, textAlign:"center" }}>{stepLabels[step]}</div>
        </div>
      )}

      <div style={{ padding:16 }} className="fu" key={step}>

        {/* STEP 0: Product grid */}
        {step===0 && (
          <div>
            <div style={{ marginBottom:14, color:"#9d7ab8", fontSize:13 }}>ရေမွေးတစ်ခု ရွေးချယ်ပါ ✨</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
              {products.filter(p=>p.stock>0).map(p=>(
                <div key={p.id} onClick={()=>{setSelected(p);setQty(1);setStep(1);}}
                  style={{ background:card, border:`1px solid ${border}`, borderRadius:16, overflow:"hidden", cursor:"pointer", transition:"border-color 0.2s" }}
                  onMouseOver={e=>e.currentTarget.style.borderColor=purple}
                  onMouseOut={e=>e.currentTarget.style.borderColor=border}>
                  <div style={{ height:130, overflow:"hidden", position:"relative", background:"#1a0a2e" }}>
                    <img src={p.image} alt={p.name} style={{ width:"100%", height:"100%", objectFit:"cover" }} onError={e=>e.target.style.display="none"} />
                    <div style={{ position:"absolute", top:8, left:8, background:"rgba(0,0,0,0.75)", padding:"2px 8px", borderRadius:20, fontSize:10, color:gold, letterSpacing:1 }}>{p.id}</div>
                  </div>
                  <div style={{ padding:"10px 12px" }}>
                    <div style={{ fontWeight:700, fontSize:13, marginBottom:2 }}>{p.name}</div>
                    <div style={{ fontSize:10, color:"#9d7ab8", marginBottom:6 }}>✦ {p.inspiredBy}</div>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <div style={{ color:gold, fontWeight:700, fontSize:14 }}>{formatMoney(p.price)}</div>
                      <div style={{ fontSize:9, padding:"2px 7px", borderRadius:20, background:"#1a0a2e", color:p.gender==="Female"?"#e8a4d4":p.gender==="Male"?"#7ab8e8":"#b8e8d4" }}>{p.gender}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 1: Detail */}
        {step===1 && selected && (
          <div>
            <div style={{ borderRadius:20, overflow:"hidden", marginBottom:16, position:"relative", background:"#1a0a2e", minHeight:200 }}>
              <img src={selected.image} alt={selected.name} style={{ width:"100%", height:220, objectFit:"cover" }} onError={e=>e.target.style.display="none"} />
              <div style={{ position:"absolute", bottom:0, left:0, right:0, background:"linear-gradient(transparent,rgba(0,0,0,0.9))", padding:"30px 20px 16px" }}>
                <div style={{ fontSize:11, color:gold, letterSpacing:2 }}>{selected.id}</div>
                <div style={{ fontWeight:700, fontSize:22 }}>{selected.name}</div>
                <div style={{ fontSize:12, color:"#9d7ab8" }}>Inspired by {selected.inspiredBy}</div>
              </div>
            </div>
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:16, marginBottom:12 }}>
              <div style={{ fontSize:11, color:gold, letterSpacing:2, marginBottom:12 }}>FRAGRANCE NOTES</div>
              {[["🌿","Top Notes",selected.top],["🌸","Heart Notes",selected.middle],["🌑","Base Notes",selected.base]].map(([icon,label,val])=>(
                <div key={label} style={{ display:"flex", gap:12, marginBottom:10 }}>
                  <div style={{ width:32, height:32, borderRadius:"50%", background:"#1a0a2e", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>{icon}</div>
                  <div><div style={{ fontSize:10, color:"#9d7ab8", letterSpacing:1 }}>{label}</div><div style={{ fontSize:13, marginTop:2 }}>{val}</div></div>
                </div>
              ))}
            </div>
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:16, marginBottom:16 }}>
              <div style={{ display:"flex", gap:8, marginBottom:12 }}>
                <span style={{ background:"#1a0a2e", padding:"4px 12px", borderRadius:20, fontSize:11, color:"#9d7ab8" }}>{selected.gender}</span>
                <span style={{ background:"#1a0a2e", padding:"4px 12px", borderRadius:20, fontSize:11, color:"#9d7ab8" }}>{selected.fragrance}</span>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <div><div style={{ fontSize:11, color:"#9d7ab8" }}>Price per bottle</div><div style={{ fontSize:26, fontWeight:700, color:gold }}>{formatMoney(selected.price)}</div></div>
                <div style={{ fontSize:12, color:"#9d7ab8", textAlign:"right" }}><div>Delivery fee</div><div style={{ color:"#fff" }}>+ {formatMoney(DELIVERY_FEE)}</div></div>
              </div>
            </div>
            <button onClick={()=>setStep(2)} style={{ width:"100%", padding:"16px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:16, color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer", letterSpacing:1 }}>ORDER NOW ✨</button>
          </div>
        )}

        {/* STEP 2: Quantity */}
        {step===2 && selected && (
          <div>
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:16, marginBottom:16, display:"flex", gap:12, alignItems:"center" }}>
              <img src={selected.image} alt="" style={{ width:58, height:58, borderRadius:10, objectFit:"cover" }} onError={e=>e.target.style.display="none"} />
              <div><div style={{ fontSize:11, color:gold }}>{selected.id}</div><div style={{ fontWeight:700, fontSize:14 }}>{selected.name}</div><div style={{ fontSize:12, color:"#9d7ab8" }}>{formatMoney(selected.price)} / bottle</div></div>
            </div>
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:"28px 24px", marginBottom:16, textAlign:"center" }}>
              <div style={{ fontSize:11, color:"#9d7ab8", letterSpacing:2, marginBottom:20 }}>QUANTITY</div>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:28 }}>
                <button onClick={()=>setQty(q=>Math.max(1,q-1))} style={{ width:52, height:52, borderRadius:"50%", background:"#1a0a2e", border:`1px solid ${border}`, color:"#fff", fontSize:26, cursor:"pointer", lineHeight:1 }}>−</button>
                <div style={{ fontSize:52, fontWeight:700, color:gold, minWidth:60, textAlign:"center" }}>{qty}</div>
                <button onClick={()=>setQty(q=>q+1)} style={{ width:52, height:52, borderRadius:"50%", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", color:"#fff", fontSize:26, cursor:"pointer", lineHeight:1 }}>+</button>
              </div>
              <div style={{ marginTop:20, color:"#9d7ab8", fontSize:13 }}>{qty} × {formatMoney(selected.price)} + {formatMoney(DELIVERY_FEE)}</div>
              <div style={{ fontSize:24, fontWeight:700, color:gold, marginTop:8 }}>Total: {formatMoney(total)}</div>
            </div>
            <button onClick={()=>setStep(3)} style={{ width:"100%", padding:"16px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:16, color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer" }}>NEXT →</button>
          </div>
        )}

        {/* STEP 3: Info */}
        {step===3 && (
          <div>
            <div style={{ marginBottom:18, color:"#9d7ab8", fontSize:13 }}>Delivery information ဖြည့်ပါ 📦</div>
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <div><label style={labelStyle}>YOUR NAME • အမည်</label><input value={info.name} onChange={e=>setInfo(i=>({...i,name:e.target.value}))} placeholder="ဦး/ဒေါ်/မ ..." style={inputStyle} /></div>
              <div><label style={labelStyle}>PHONE NUMBER • ဖုန်းနံပါတ်</label><input value={info.phone} onChange={e=>setInfo(i=>({...i,phone:e.target.value}))} placeholder="09XXXXXXXXX" type="tel" style={inputStyle} /></div>
              <div><label style={labelStyle}>DELIVERY ADDRESS • လိပ်စာ</label><textarea value={info.address} onChange={e=>setInfo(i=>({...i,address:e.target.value}))} placeholder="အိမ်နံပါတ်, လမ်း, မြို့နယ်, မြို့" rows={3} style={{...inputStyle,resize:"none"}} /></div>
            </div>
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:12, padding:14, margin:"16px 0", fontSize:13 }}>
              <div style={{ color:gold, marginBottom:8, fontSize:11, letterSpacing:1 }}>ORDER SUMMARY</div>
              <div style={{ display:"flex", justifyContent:"space-between", color:"#9d7ab8" }}><span>{selected.name} × {qty}</span><span>{formatMoney(subtotal)}</span></div>
              <div style={{ display:"flex", justifyContent:"space-between", color:"#9d7ab8", marginTop:4 }}><span>Delivery</span><span>{formatMoney(DELIVERY_FEE)}</span></div>
              <div style={{ display:"flex", justifyContent:"space-between", fontWeight:700, color:gold, marginTop:8, borderTop:`1px solid ${border}`, paddingTop:8 }}><span>TOTAL</span><span>{formatMoney(total)}</span></div>
            </div>
            <button onClick={()=>{ if(!info.name||!info.phone||!info.address){alert("အချက်အလက်အကုန်ဖြည့်ပါ");return;} setStep(4); }} style={{ width:"100%", padding:"16px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:16, color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer" }}>NEXT →</button>
          </div>
        )}

        {/* STEP 4: Payment */}
        {step===4 && (
          <div>
            <div style={{ marginBottom:18, color:"#9d7ab8", fontSize:13 }}>ငွေပေးချေမှု နည်းလမ်းရွေးချယ်ပါ 💳</div>
            <div style={{ display:"flex", flexDirection:"column", gap:10, marginBottom:16 }}>
              {[{key:"KPay",label:"KBZ KPay",detail:"09 428 240 003",icon:"📱"},{key:"KBZ",label:"KBZ Pay",detail:"KBZ Bank Transfer",icon:"🏦"},{key:"AYA",label:"AYA Pay",detail:"AYA Bank Transfer",icon:"🏦"},{key:"Wave",label:"Wave Money",detail:"Wave Transfer",icon:"〰️"},{key:"COD",label:"Cash on Delivery",detail:"ပစ္စည်းရမှ ငွေပေး",icon:"💵"}].map(p=>(
                <div key={p.key} onClick={()=>setPayment(p.key)} style={{ background:payment===p.key?"#1a0a2e":card, border:`1px solid ${payment===p.key?gold:border}`, borderRadius:14, padding:"14px 16px", cursor:"pointer", display:"flex", alignItems:"center", gap:12, transition:"all 0.2s" }}>
                  <div style={{ fontSize:22 }}>{p.icon}</div>
                  <div style={{ flex:1 }}><div style={{ fontWeight:700, fontSize:14 }}>{p.label}</div><div style={{ fontSize:12, color:"#9d7ab8" }}>{p.detail}</div></div>
                  <div style={{ width:20, height:20, borderRadius:"50%", border:`2px solid ${payment===p.key?gold:border}`, background:payment===p.key?gold:"transparent", display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, color:"#000", fontWeight:700 }}>{payment===p.key?"✓":""}</div>
                </div>
              ))}
            </div>
            {payment!=="COD" && (
              <div style={{ background:"#1a0a2e", border:`1px solid #9d4fc744`, borderRadius:12, padding:14, marginBottom:16 }}>
                <div style={{ color:gold, marginBottom:6, fontSize:11, letterSpacing:1 }}>💳 ငွေလွှဲရမည့်နံပါတ်</div>
                <div style={{ fontWeight:700, fontSize:20, letterSpacing:2 }}>09 428 240 003</div>
                <div style={{ color:"#9d7ab8", marginTop:4, fontSize:13 }}>Amount: <strong style={{ color:gold }}>{formatMoney(total)}</strong></div>
              </div>
            )}
            <button onClick={()=>payment==="COD"?confirmOrder():setStep(5)} style={{ width:"100%", padding:"16px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:16, color:"#fff", fontSize:15, fontWeight:700, cursor:"pointer" }}>
              {payment==="COD"?"CONFIRM ORDER ✓":"UPLOAD SLIP NEXT →"}
            </button>
          </div>
        )}

        {/* STEP 5: Slip */}
        {step===5 && (
          <div>
            <div style={{ marginBottom:18, color:"#9d7ab8", fontSize:13 }}>ငွေလွှဲ slip ပုံတင်ပါ 📎</div>
            <div style={{ background:card, border:`2px dashed ${slipPreview?"#4caf50":border}`, borderRadius:20, padding:slipPreview?8:32, textAlign:"center", marginBottom:16, cursor:"pointer" }} onClick={()=>fileRef.current.click()}>
              {slipPreview ? <img src={slipPreview} alt="slip" style={{ maxWidth:"100%", maxHeight:300, borderRadius:14 }} />
                : (<><div style={{ fontSize:48, marginBottom:12 }}>📎</div><div style={{ color:gold, fontWeight:700 }}>Slip ပုံ တင်ပါ</div><div style={{ color:"#9d7ab8", fontSize:12, marginTop:4 }}>Tap to select image</div></>)}
              <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }} onChange={handleSlip} />
            </div>
            {slipPreview && <div style={{ textAlign:"center", color:"#4caf50", marginBottom:12, fontSize:13 }}>✓ Slip uploaded</div>}
            <button onClick={confirmOrder} disabled={!slipPreview} style={{ width:"100%", padding:"16px", background:slipPreview?`linear-gradient(135deg,${purple},#7b2fa8)`:"#2a1f3a", border:"none", borderRadius:16, color:slipPreview?"#fff":"#9d7ab8", fontSize:15, fontWeight:700, cursor:slipPreview?"pointer":"not-allowed" }}>
              CONFIRM ORDER ✓
            </button>
          </div>
        )}

        {/* STEP 6: Done */}
        {step===6 && (
          <div style={{ textAlign:"center", padding:"40px 20px" }}>
            <div style={{ fontSize:64, marginBottom:20 }}>🎉</div>
            <div style={{ fontSize:26, fontWeight:700, color:gold, marginBottom:8 }}>Order Placed!</div>
            <div style={{ fontSize:14, color:"#9d7ab8", marginBottom:24 }}>မှာယူမှု အောင်မြင်ပါတယ် ✨</div>
            {/* Waiting status banner */}
            <div style={{ background:"#1a1200", border:"1px solid #f0a50044", borderRadius:14, padding:16, marginBottom:20, fontSize:13 }}>
              <div style={{ fontSize:20, marginBottom:8 }}>⏳</div>
              <div style={{ color:"#f0a500", fontWeight:700, marginBottom:4 }}>Waiting for Confirmation</div>
              <div style={{ color:"#9d7ab8", fontSize:12 }}>Admin မှ မကြာမီ verify ပြီး confirm ပေးပါမည်</div>
            </div>
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:20, marginBottom:24, textAlign:"left" }}>
              <div style={{ fontSize:11, color:gold, letterSpacing:2, marginBottom:12 }}>ORDER DETAILS</div>
              {[["Order ID",doneOrderId,"gold"],["Product",`${selected?.name} × ${qty}`],["Payment",payment],["Total",formatMoney(total),"gold"]].map(([k,v,c])=>(
                <div key={k} style={{ display:"flex", justifyContent:"space-between", fontSize:13, marginBottom:6 }}>
                  <span style={{ color:"#9d7ab8" }}>{k}</span>
                  <span style={{ color:c==="gold"?gold:"#fff", fontWeight:c==="gold"?700:400 }}>{v}</span>
                </div>
              ))}
            </div>
            <button onClick={onBack} style={{ padding:"14px 40px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:40, color:"#fff", fontSize:14, cursor:"pointer", letterSpacing:1 }}>← HOME</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Admin View ───────────────────────────────────────────────────────────────
function AdminView({ products, setProducts, orders, setOrders, onBack }) {
  const [tab, setTab] = useState("waiting");
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [newProduct, setNewProduct] = useState({ id:"",name:"",inspiredBy:"",gender:"Female",price:"",stock:"",fragrance:"",top:"",middle:"",base:"",image:"" });
  const [newOrder, setNewOrder] = useState({ productId:"",qty:1,customer:"",phone:"",address:"",payment:"KPay",note:"" });
  const [stockEdit, setStockEdit] = useState({});
  const [toast, setToast] = useState(null);
  const prevOrderCount = useRef(orders.length);

  const bg="#0a0a0f", card="#12101a", border="#1e1830", gold="#d4af37", purple="#9d4fc7";
  const inputStyle = { width:"100%", padding:"10px 12px", background:"#0c0b14", border:`1px solid ${border}`, borderRadius:8, color:"#fff", fontSize:13, outline:"none", boxSizing:"border-box" };
  const labelStyle = { fontSize:11, color:"#9d7ab8", marginBottom:4, display:"block", letterSpacing:1 };

  // Play sound + toast when new order arrives
  useEffect(() => {
    if (orders.length > prevOrderCount.current) {
      const newOrds = orders.slice(0, orders.length - prevOrderCount.current);
      playOrderSound();
      setToast(`🛍️ New order from ${newOrds[0]?.customer || "Customer"}!`);
      setTimeout(() => setToast(null), 4000);
    }
    prevOrderCount.current = orders.length;
  }, [orders.length]);

  const waitingOrders = orders.filter(o => o.status === "Waiting");
  const activeOrders = orders.filter(o => !["Waiting","Delivered","Cancelled"].includes(o.status));
  const todayOrders = orders.filter(o => new Date(o.date).toDateString()===new Date().toDateString() && o.status!=="Waiting");
  const todayRevenue = todayOrders.reduce((s,o)=>s+o.total,0);
  const lowStock = products.filter(p=>p.stock<=3);

  const confirmOrder = (id) => {
    playConfirmSound();
    setOrders(prev=>prev.map(o=>o.id===id ? {...o,status:"Confirmed"} : o));
    const ord = orders.find(o=>o.id===id);
    if(ord) setProducts(prev=>prev.map(p=>p.id===ord.productId?{...p,stock:p.stock-ord.qty}:p));
    setToast(`✅ Order ${id} confirmed!`);
    setTimeout(()=>setToast(null),3000);
  };

  const rejectOrder = (id) => {
    playRejectSound();
    setOrders(prev=>prev.map(o=>o.id===id?{...o,status:"Cancelled"}:o));
    setToast(`❌ Order ${id} rejected`);
    setTimeout(()=>setToast(null),3000);
  };

  const updateStatus = (id,status) => setOrders(prev=>prev.map(o=>o.id===id?{...o,status}:o));
  const addStock = (pid,amt) => { setProducts(prev=>prev.map(p=>p.id===pid?{...p,stock:p.stock+parseInt(amt||0)}:p)); setStockEdit(e=>({...e,[pid]:""})); };

  const submitProduct = () => {
    if(!newProduct.id||!newProduct.name||!newProduct.price) return alert("ID, Name, Price လိုအပ်သည်");
    setProducts(prev=>[...prev,{...newProduct,price:+newProduct.price,stock:+newProduct.stock||0}]);
    setNewProduct({id:"",name:"",inspiredBy:"",gender:"Female",price:"",stock:"",fragrance:"",top:"",middle:"",base:"",image:""});
    setShowAddProduct(false);
  };

  const submitOrder = () => {
    const p = products.find(x=>x.id.toUpperCase()===newOrder.productId.toUpperCase());
    if(!p) return alert("Product ID မှားနေသည်");
    const qty=parseInt(newOrder.qty)||1, sub=p.price*qty, total=sub+DELIVERY_FEE;
    const ord={id:generateOrderId(),date:new Date().toISOString(),productId:p.id,productName:p.name,qty,unitPrice:p.price,subtotal:sub,deliveryFee:DELIVERY_FEE,total,customer:newOrder.customer,phone:newOrder.phone,address:newOrder.address,payment:newOrder.payment,note:newOrder.note,status:"Confirmed"};
    setOrders(prev=>[ord,...prev]);
    setProducts(prev=>prev.map(x=>x.id===p.id?{...x,stock:x.stock-qty}:x));
    setNewOrder({productId:"",qty:1,customer:"",phone:"",address:"",payment:"KPay",note:""});
    setShowAddOrder(false);
  };

  const genLabel = o => `━━━━━━━━━━━━━━━━━━━━━━━━━\n📦 NOVA PERFUME - ORDER LABEL\n━━━━━━━━━━━━━━━━━━━━━━━━━\nOrder ID : ${o.id}\nDate     : ${new Date(o.date).toLocaleDateString()}\n─────────────────────────\nCustomer : ${o.customer}\nPhone    : ${o.phone}\nAddress  : ${o.address}\n─────────────────────────\nProduct  : ${o.productId} - ${o.productName}\nQty      : ${o.qty} pcs × ${formatMoney(o.unitPrice)}\nSubtotal : ${formatMoney(o.subtotal)}\nDelivery : ${formatMoney(o.deliveryFee)}\nTOTAL    : ${formatMoney(o.total)}\n─────────────────────────\nPayment  : ${o.payment}\nStatus   : ${o.status}\n━━━━━━━━━━━━━━━━━━━━━━━━━`;

  const tabs=[
    {key:"waiting",label:"⏳ Waiting",badge:waitingOrders.length},
    {key:"dashboard",label:"📊 Dashboard"},
    {key:"orders",label:"📋 Orders",badge:activeOrders.length},
    {key:"inventory",label:"📦 Stock"},
    {key:"delivery",label:"🚚 Delivery"},
  ];

  return (
    <div style={{ minHeight:"100vh", background:bg, fontFamily:"sans-serif", color:"#fff", maxWidth:900, margin:"0 auto" }}>
      <style>{`
        @keyframes slideDown{from{opacity:0;transform:translateY(-20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse2{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
        .toast{animation:slideDown 0.3s ease}
        .pulse{animation:pulse2 1.2s ease-in-out infinite}
      `}</style>

      {/* Toast notification */}
      {toast && (
        <div className="toast" style={{ position:"fixed", top:16, left:"50%", transform:"translateX(-50%)", background:"#1a0a2e", border:`1px solid ${gold}`, borderRadius:40, padding:"10px 20px", fontSize:13, color:"#fff", zIndex:500, whiteSpace:"nowrap", boxShadow:`0 4px 20px rgba(0,0,0,0.6)` }}>
          {toast}
        </div>
      )}

      {/* Header */}
      <div style={{ background:"linear-gradient(135deg,#1a0a2e,#0f0a15)", padding:"14px 24px", borderBottom:`1px solid ${border}`, display:"flex", alignItems:"center", gap:16 }}>
        <button onClick={onBack} style={{ background:"none", border:"none", color:"#9d7ab8", cursor:"pointer", fontSize:18, lineHeight:1 }}>←</button>
        <div style={{ flex:1 }}>
          <div style={{ fontWeight:700, fontSize:18, letterSpacing:2 }}>✦ NOVA ADMIN</div>
          <div style={{ fontSize:11, color:"#9d7ab8" }}>Order Management System</div>
        </div>
        <div style={{ display:"flex", gap:10 }}>
          <button onClick={()=>setShowAddOrder(true)} style={{ padding:"8px 16px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:20, color:"#fff", cursor:"pointer", fontSize:12, letterSpacing:1 }}>+ NEW ORDER</button>
          <button onClick={()=>setShowAddProduct(true)} style={{ padding:"8px 16px", background:"transparent", border:`1px solid ${gold}`, borderRadius:20, color:gold, cursor:"pointer", fontSize:12, letterSpacing:1 }}>+ PRODUCT</button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:"flex", borderBottom:`1px solid ${border}`, overflowX:"auto" }}>
        {tabs.map(t=>(
          <button key={t.key} onClick={()=>setTab(t.key)} style={{ padding:"12px 18px", background:tab===t.key?"#1a0a2e":"transparent", color:tab===t.key?gold:"#9d7ab8", border:"none", cursor:"pointer", fontSize:12, letterSpacing:1, whiteSpace:"nowrap", borderBottom:tab===t.key?`2px solid ${gold}`:"2px solid transparent", position:"relative" }}>
            {t.label}
            {t.badge>0 && <span className={t.key==="waiting"?"pulse":""} style={{ marginLeft:6, background:t.key==="waiting"?"#ff6b3d":purple, color:"#fff", borderRadius:20, padding:"1px 7px", fontSize:10, fontWeight:700 }}>{t.badge}</span>}
          </button>
        ))}
      </div>

      <div style={{ padding:20 }}>

        {/* ─── WAITING LIST ─── */}
        {tab==="waiting" && (
          <div>
            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:13, color:"#9d7ab8", marginBottom:4 }}>Customer orders ကို တစ်ခုချင်းစီ confirm သို့မဟုတ် reject လုပ်ပါ</div>
              {waitingOrders.length===0 && (
                <div style={{ textAlign:"center", padding:"60px 20px", color:"#9d7ab8" }}>
                  <div style={{ fontSize:40, marginBottom:12 }}>✅</div>
                  <div style={{ fontSize:14 }}>Waiting list empty — အားလုံး handle ပြီးပါပြီ</div>
                </div>
              )}
            </div>
            {waitingOrders.map((o,idx)=>(
              <div key={o.id} style={{ background:card, border:`1px solid #f0a50033`, borderRadius:20, padding:20, marginBottom:14, position:"relative", overflow:"hidden" }}>
                {/* Queue badge */}
                <div style={{ position:"absolute", top:16, right:16, background:"#f0a500", color:"#000", borderRadius:20, padding:"3px 10px", fontSize:11, fontWeight:700 }}>
                  #{idx+1} in queue
                </div>
                <div style={{ marginBottom:12 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                    <span style={{ color:gold, fontWeight:700, fontSize:14 }}>{o.id}</span>
                    <span style={{ fontSize:11, color:"#9d7ab8" }}>{new Date(o.date).toLocaleString()}</span>
                  </div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, fontSize:13, marginBottom:10 }}>
                    <div><span style={{ color:"#9d7ab8" }}>👤 </span>{o.customer}</div>
                    <div><span style={{ color:"#9d7ab8" }}>📞 </span>{o.phone}</div>
                    <div style={{ gridColumn:"span 2" }}><span style={{ color:"#9d7ab8" }}>📍 </span>{o.address}</div>
                    <div><span style={{ color:"#9d7ab8" }}>📦 </span>{o.productId} × {o.qty}</div>
                    <div><span style={{ color:"#9d7ab8" }}>💳 </span>{o.payment}</div>
                  </div>
                  <div style={{ display:"flex", justifyContent:"space-between", background:"#0c0b14", borderRadius:10, padding:"10px 14px", marginBottom:12 }}>
                    <div style={{ fontSize:13 }}>
                      <div style={{ color:"#9d7ab8", fontSize:11 }}>{o.productName}</div>
                      <div>{formatMoney(o.subtotal)} + {formatMoney(o.deliveryFee)}</div>
                    </div>
                    <div style={{ fontWeight:700, fontSize:18, color:gold }}>{formatMoney(o.total)}</div>
                  </div>
                  {/* Slip preview */}
                  {o.slip && (
                    <div style={{ marginBottom:12 }}>
                      <div style={{ fontSize:11, color:"#9d7ab8", marginBottom:6, letterSpacing:1 }}>PAYMENT SLIP</div>
                      <img src={o.slip} alt="slip" style={{ width:120, height:80, objectFit:"cover", borderRadius:8, border:`1px solid ${border}` }} />
                    </div>
                  )}
                  {o.payment==="COD" && <div style={{ fontSize:11, background:"#1a1a0a", border:"1px solid #f0a50033", borderRadius:8, padding:"6px 10px", color:"#f0a500", marginBottom:12 }}>💵 Cash on Delivery — slip မလိုအပ်ပါ</div>}
                </div>
                {/* Action buttons */}
                <div style={{ display:"flex", gap:10 }}>
                  <button onClick={()=>confirmOrder(o.id)} style={{ flex:1, padding:"14px", background:"linear-gradient(135deg,#1a7a2a,#0d5c1e)", border:"1px solid #4caf50", borderRadius:12, color:"#4caf50", cursor:"pointer", fontSize:14, fontWeight:700, letterSpacing:1 }}>
                    ✓ CONFIRM
                  </button>
                  <button onClick={()=>rejectOrder(o.id)} style={{ flex:1, padding:"14px", background:"linear-gradient(135deg,#3a0a0a,#2a0606)", border:"1px solid #ff6b6b", borderRadius:12, color:"#ff6b6b", cursor:"pointer", fontSize:14, fontWeight:700, letterSpacing:1 }}>
                    ✕ REJECT
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ─── DASHBOARD ─── */}
        {tab==="dashboard" && (
          <div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:16, marginBottom:24 }}>
              {[{label:"Waiting",value:waitingOrders.length,icon:"⏳",color:"#f0a500"},{label:"Today Confirmed",value:todayOrders.length,icon:"📋",color:purple},{label:"Today Revenue",value:formatMoney(todayRevenue),icon:"💰",color:gold},{label:"Low Stock",value:lowStock.length,icon:"⚠️",color:"#ff6b6b"}].map((s,i)=>(
                <div key={i} style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:"20px 18px", borderLeft:`3px solid ${s.color}` }}>
                  <div style={{ fontSize:28, marginBottom:8 }}>{s.icon}</div>
                  <div style={{ fontSize:22, fontWeight:700, color:s.color }}>{s.value}</div>
                  <div style={{ fontSize:11, color:"#9d7ab8", marginTop:4, letterSpacing:1 }}>{s.label}</div>
                </div>
              ))}
            </div>
            {lowStock.length>0 && (
              <div style={{ background:"#1a0a0a", border:"1px solid #ff3b3b33", borderRadius:16, padding:16, marginBottom:16 }}>
                <div style={{ color:"#ff6b6b", fontWeight:700, marginBottom:12, fontSize:13 }}>⚠️ LOW STOCK ALERT</div>
                {lowStock.map(p=>(
                  <div key={p.id} style={{ display:"flex", justifyContent:"space-between", padding:"8px 0", borderTop:"1px solid #2a1a1a", fontSize:13 }}>
                    <span>{p.id} — {p.name}</span><span style={{ color:"#ff6b6b" }}>{p.stock} pcs</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:16 }}>
              <div style={{ fontWeight:700, marginBottom:12, color:gold, fontSize:13 }}>RECENT CONFIRMED ORDERS</div>
              {todayOrders.length===0 ? <div style={{ color:"#9d7ab8", fontSize:13, textAlign:"center", padding:20 }}>No confirmed orders today</div>
                : todayOrders.slice(0,8).map(o=>(
                  <div key={o.id} style={{ padding:"10px 0", borderTop:"1px solid #1e1830", display:"flex", justifyContent:"space-between", fontSize:13 }}>
                    <span><span style={{color:gold}}>{o.id}</span> — {o.customer} ({o.productId}×{o.qty})</span>
                    <div style={{ textAlign:"right" }}><div>{formatMoney(o.total)}</div><div style={{ fontSize:11, color:o.status==="Delivered"?"#4caf50":o.status==="Cancelled"?"#ff6b6b":"#f0a500" }}>{o.status}</div></div>
                  </div>
                ))
              }
            </div>
          </div>
        )}

        {/* ─── ORDERS ─── */}
        {tab==="orders" && (
          <div>
            {orders.filter(o=>o.status!=="Waiting").length===0
              ? <div style={{ textAlign:"center", color:"#9d7ab8", padding:40 }}>No confirmed orders yet</div>
              : orders.filter(o=>o.status!=="Waiting").map(o=>(
                <div key={o.id} style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:16, marginBottom:12 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:12 }}>
                    <div><div style={{ color:gold, fontWeight:700 }}>{o.id}</div><div style={{ fontSize:12, color:"#9d7ab8" }}>{new Date(o.date).toLocaleString()}</div></div>
                    <select value={o.status} onChange={e=>updateStatus(o.id,e.target.value)} style={{ background:"#1a0a2e", border:`1px solid ${border}`, color:o.status==="Delivered"?"#4caf50":o.status==="Cancelled"?"#ff6b6b":"#f0a500", borderRadius:8, padding:"4px 8px", fontSize:12, cursor:"pointer" }}>
                      {["Confirmed","Packing","Shipped","Delivered","Cancelled"].map(s=><option key={s}>{s}</option>)}
                    </select>
                  </div>
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, fontSize:12, marginBottom:10 }}>
                    <div><span style={{color:"#9d7ab8"}}>Customer: </span>{o.customer}</div>
                    <div><span style={{color:"#9d7ab8"}}>Phone: </span>{o.phone}</div>
                    <div><span style={{color:"#9d7ab8"}}>Product: </span>{o.productId}×{o.qty}</div>
                    <div><span style={{color:"#9d7ab8"}}>Payment: </span>{o.payment}</div>
                    <div style={{gridColumn:"span 2"}}><span style={{color:"#9d7ab8"}}>Address: </span>{o.address}</div>
                  </div>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", borderTop:`1px solid ${border}`, paddingTop:10 }}>
                    <div style={{ fontSize:14, fontWeight:700, color:gold }}>Total: {formatMoney(o.total)}</div>
                    <button onClick={()=>{navigator.clipboard.writeText(genLabel(o));alert("Copied!");}} style={{ padding:"6px 14px", background:"#1a0a2e", border:`1px solid ${gold}`, borderRadius:8, color:gold, cursor:"pointer", fontSize:11 }}>📋 Copy Label</button>
                  </div>
                </div>
              ))
            }
          </div>
        )}

        {/* ─── INVENTORY ─── */}
        {tab==="inventory" && (
          <div>
            {products.map(p=>(
              <div key={p.id} style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:16, marginBottom:12 }}>
                <div style={{ display:"flex", gap:12 }}>
                  <div style={{ width:70, height:70, borderRadius:10, overflow:"hidden", flexShrink:0, background:"#1a0a2e" }}>
                    <img src={p.image} alt="" style={{ width:"100%", height:"100%", objectFit:"cover" }} onError={e=>e.target.style.display="none"} />
                  </div>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between" }}>
                      <div><div style={{ fontSize:11, color:gold }}>{p.id}</div><div style={{ fontWeight:700, fontSize:14 }}>{p.name}</div><div style={{ fontSize:11, color:"#9d7ab8" }}>✦ {p.inspiredBy}</div></div>
                      <div style={{ textAlign:"right" }}><div style={{ fontSize:24, fontWeight:700, color:p.stock<=3?"#ff6b6b":"#4caf50" }}>{p.stock}</div><div style={{ fontSize:10, color:"#9d7ab8" }}>in stock</div></div>
                    </div>
                    <div style={{ marginTop:10, background:"#0c0b14", padding:"8px 10px", borderRadius:10, fontSize:11, color:"#9d7ab8", lineHeight:1.8 }}>
                      🌿 <strong style={{color:"#fff"}}>Top:</strong> {p.top}<br/>
                      🌸 <strong style={{color:"#fff"}}>Mid:</strong> {p.middle}<br/>
                      🌑 <strong style={{color:"#fff"}}>Base:</strong> {p.base}
                    </div>
                    <div style={{ marginTop:10, display:"flex", gap:8 }}>
                      <input type="number" placeholder="Add qty" value={stockEdit[p.id]||""} onChange={e=>setStockEdit(se=>({...se,[p.id]:e.target.value}))} style={{...inputStyle,width:100,padding:"6px 10px"}} />
                      <button onClick={()=>addStock(p.id,stockEdit[p.id])} style={{ padding:"6px 14px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:8, color:"#fff", cursor:"pointer", fontSize:12 }}>+ Add</button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ─── DELIVERY ─── */}
        {tab==="delivery" && (
          <div>
            <div style={{ background:card, border:`1px solid ${border}`, borderRadius:16, padding:16, marginBottom:16 }}>
              <div style={{ color:gold, fontWeight:700, marginBottom:8, fontSize:13 }}>📦 Delivery Label Format</div>
              <pre style={{ color:"#9d7ab8", fontSize:11, whiteSpace:"pre-wrap", fontFamily:"monospace", margin:0 }}>{genLabel({id:"ORD-000001",date:new Date().toISOString(),customer:"Customer Name",phone:"09XXXXXXXXX",address:"No.1, Street, Township, City",productId:"NV-001",productName:"Sauvage Inspired",qty:2,unitPrice:15000,subtotal:30000,deliveryFee:3000,total:33000,payment:"KPay",status:"Confirmed"})}</pre>
            </div>
            {orders.filter(o=>["Confirmed","Packing","Shipped"].includes(o.status)).map(o=>(
              <div key={o.id} style={{ background:card, border:`1px solid ${border}`, borderRadius:12, padding:14, marginBottom:10 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <div><div style={{ color:gold, fontWeight:700 }}>{o.id}</div><div style={{ fontSize:12 }}>{o.customer} • {o.phone}</div><div style={{ fontSize:11, color:"#9d7ab8" }}>{o.address}</div></div>
                  <div style={{ display:"flex", gap:8, flexDirection:"column", alignItems:"flex-end" }}>
                    <span style={{ padding:"3px 10px", background:"#1a0a2e", borderRadius:20, fontSize:11, color:"#f0a500" }}>{o.status}</span>
                    <button onClick={()=>{navigator.clipboard.writeText(genLabel(o));alert("Copied!");}} style={{ padding:"6px 12px", background:"transparent", border:`1px solid ${gold}`, borderRadius:8, color:gold, cursor:"pointer", fontSize:11 }}>📋 Copy</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* Modal: Add Product */}
      {showAddProduct && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", zIndex:100, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
          <div style={{ background:"#12101a", border:`1px solid ${border}`, borderRadius:20, padding:24, width:"100%", maxWidth:480, maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ fontWeight:700, color:gold, marginBottom:20, fontSize:16 }}>✦ Add New Product</div>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {[["id","Product ID (NV-0XX)"],["name","Product Name"],["inspiredBy","Inspired By"],["price","Price (Ks)"],["stock","Initial Stock"],["fragrance","Fragrance Type"],["top","Top Notes"],["middle","Middle Notes"],["base","Base Notes"],["image","Image URL (optional)"]].map(([key,ph])=>(
                <div key={key}><label style={labelStyle}>{ph.toUpperCase()}</label><input value={newProduct[key]} onChange={e=>setNewProduct(p=>({...p,[key]:e.target.value}))} placeholder={ph} style={inputStyle} /></div>
              ))}
              <div><label style={labelStyle}>GENDER</label><select value={newProduct.gender} onChange={e=>setNewProduct(p=>({...p,gender:e.target.value}))} style={inputStyle}>{["Female","Male","Unisex"].map(g=><option key={g}>{g}</option>)}</select></div>
            </div>
            <div style={{ display:"flex", gap:10, marginTop:20 }}>
              <button onClick={submitProduct} style={{ flex:1, padding:"12px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:10, color:"#fff", cursor:"pointer", fontWeight:700 }}>Add Product</button>
              <button onClick={()=>setShowAddProduct(false)} style={{ flex:1, padding:"12px", background:"transparent", border:`1px solid ${border}`, borderRadius:10, color:"#9d7ab8", cursor:"pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Order */}
      {showAddOrder && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", zIndex:100, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
          <div style={{ background:"#12101a", border:`1px solid ${border}`, borderRadius:20, padding:24, width:"100%", maxWidth:480, maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ fontWeight:700, color:gold, marginBottom:20, fontSize:16 }}>📋 New Order Entry</div>
            <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
              {[["productId","Product ID (e.g. NV-001)"],["qty","Quantity"],["customer","Customer Name"],["phone","Phone Number"],["address","Delivery Address"],["note","Note (optional)"]].map(([key,ph])=>(
                <div key={key}><label style={labelStyle}>{ph.toUpperCase()}</label><input type={key==="qty"?"number":"text"} value={newOrder[key]} onChange={e=>setNewOrder(o=>({...o,[key]:e.target.value}))} placeholder={ph} style={inputStyle} /></div>
              ))}
              <div><label style={labelStyle}>PAYMENT METHOD</label><select value={newOrder.payment} onChange={e=>setNewOrder(o=>({...o,payment:e.target.value}))} style={inputStyle}>{["KPay","KBZ","AYA","Wave","COD"].map(p=><option key={p}>{p}</option>)}</select></div>
              {newOrder.productId && products.find(p=>p.id.toUpperCase()===newOrder.productId.toUpperCase()) && (()=>{
                const p=products.find(x=>x.id.toUpperCase()===newOrder.productId.toUpperCase());
                const qty=parseInt(newOrder.qty)||1;
                return (<div style={{ background:"#0c0b14", border:`1px solid #9d4fc733`, borderRadius:10, padding:12, fontSize:12 }}><div style={{color:gold,marginBottom:6}}>Preview</div><div>{p.name} × {qty} = {formatMoney(p.price*qty)}</div><div style={{color:"#9d7ab8"}}>Delivery: {formatMoney(DELIVERY_FEE)}</div><div style={{fontWeight:700,color:gold,marginTop:4}}>Total: {formatMoney(p.price*qty+DELIVERY_FEE)}</div></div>);
              })()}
            </div>
            <div style={{ display:"flex", gap:10, marginTop:20 }}>
              <button onClick={submitOrder} style={{ flex:1, padding:"12px", background:`linear-gradient(135deg,${purple},#7b2fa8)`, border:"none", borderRadius:10, color:"#fff", cursor:"pointer", fontWeight:700 }}>Create Order</button>
              <button onClick={()=>setShowAddOrder(false)} style={{ flex:1, padding:"12px", background:"transparent", border:`1px solid ${border}`, borderRadius:10, color:"#9d7ab8", cursor:"pointer" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState("welcome");
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState([]);
  if (view==="welcome") return <WelcomeScreen onEnter={setView} />;
  if (view==="customer") return <CustomerView products={products} onNewOrder={o=>{setOrders(p=>[o,...p]);}} onBack={()=>setView("welcome")} />;
  if (view==="admin") return <AdminView products={products} setProducts={setProducts} orders={orders} setOrders={setOrders} onBack={()=>setView("welcome")} />;
}
