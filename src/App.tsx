import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Send, Terminal } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

// ==========================================
// 📺 หน้าจอทีวี (TV Display - จอแนวตั้ง)
// ==========================================
function TVDisplay() {
  const [players, setPlayers] = useState<any>({});
  const currentUrl = window.location.href.split('?')[0]; // ดึง URL ปัจจุบันเพื่อทำ QR Code

  useEffect(() => {
    const fetchPlayers = async () => {
      const { data } = await supabase.from('players').select('*');
      if (data) {
        const initialState: any = {};
        data.forEach(p => initialState[p.id] = p);
        setPlayers(initialState);
      }
    };
    fetchPlayers();

    const cleanupInterval = setInterval(() => {
      const now = new Date().getTime();
      setPlayers((prev: any) => {
        const newState = { ...prev };
        let changed = false;
        Object.values(newState).forEach((p: any) => {
          const lastSeen = new Date(p.last_seen || 0).getTime();
          if (now - lastSeen > 15000) {
            delete newState[p.id];
            changed = true;
            supabase.from('players').delete().eq('id', p.id).then();
          }
        });
        return changed ? newState : prev;
      });
    }, 5000);

    const channel = supabase.channel('ther_room')
      .on('postgres_changes', { event: '*', table: 'players' }, (payload: any) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          setPlayers((prev: any) => ({ ...prev, [payload.new.id]: payload.new }));
        }
        if (payload.eventType === 'DELETE') {
          setPlayers((prev: any) => {
            const newState = { ...prev };
            delete newState[payload.old.id];
            return newState;
          });
        }
      }).subscribe();

    return () => {
      supabase.removeChannel(channel);
      clearInterval(cleanupInterval);
    };
  }, []);

  return (
    <div 
      className="w-screen h-screen relative overflow-hidden"
      style={{ 
        backgroundImage: `linear-gradient(to bottom, rgba(0,0,0,0.1), rgba(0,0,0,0.4)), url('/ther-bar.png')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center bottom',
        imageRendering: 'pixelated' 
      }}
    >
      {/* โลโก้ร้านด้านซ้ายบน */}
      <div className="absolute top-12 left-0 w-full text-center pointer-events-none animate-pulse px-4">
        <h1 className="text-yellow-400 text-5xl md:text-6xl font-black uppercase tracking-[0.3em]" style={{ fontFamily: 'monospace', textShadow: '6px 6px 0px #000' }}>
          THER<br/>PHUKET
        </h1>
      </div>

      {/* 📲 ระบบ QR Code มุมขวาบนอัตโนมัติ */}
      <div className="absolute top-12 right-12 bg-black p-4 border-4 border-white shadow-[10px_10px_0px_#000] flex flex-col items-center z-50">
        <span className="text-yellow-400 text-sm md:text-lg font-black mb-3 tracking-widest animate-pulse" style={{ fontFamily: 'monospace' }}>
          SCAN TO PLAY!
        </span>
        <div className="bg-white p-2 border-2 border-zinc-300">
          <QRCodeSVG 
            value={currentUrl} 
            size={120} 
            level={"H"} 
            includeMargin={false}
          />
        </div>
      </div>

      {/* 👥 ส่วนแสดงตัวละคร */}
      {Object.values(players).map((p: any) => (
        <div 
          key={p.id} 
          style={{ 
            position: 'absolute', left: `${p.x}px`, top: `${p.y}px`, 
            transition: 'all 0.5s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
            transform: 'translate(-50%, -50%)', 
            display: 'flex', flexDirection: 'column', alignItems: 'center' 
          }}
        >
          {/* 💬 กล่องแชท (ขยายใหญ่ขึ้น) */}
          {p.message && (
            <div className="mb-4 animate-bounce z-20">
              <div className="bg-black text-white px-5 py-3 shadow-[6px_6px_0px_#fff] relative min-w-[120px] max-w-[280px] text-center border-4 border-white" style={{ borderRadius: '0' }}>
                <p className="font-bold text-lg md:text-xl uppercase tracking-widest break-words" style={{ fontFamily: 'monospace' }}>{p.message}</p>
                <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-5 h-5 bg-black border-b-4 border-r-4 border-white transform rotate-45" />
              </div>
            </div>
          )}

          {/* 👤 อวตาร (ขยายใหญ่ขึ้นเป็น w-40 h-40) */}
          <div className="relative z-10">
            <img 
              src={p.avatar_url} 
              className="w-40 h-40 md:w-48 md:h-48 object-contain" 
              style={{ filter: `drop-shadow(0 0 15px ${p.color})`, imageRendering: 'pixelated' }} 
            />
          </div>
          
          {/* 🏷️ ป้ายชื่อ (ขยายฟอนต์ใหญ่ขึ้น) */}
          <span className="bg-black text-white px-4 py-2 mt-2 font-black border-4 border-white text-xl md:text-2xl uppercase tracking-widest shadow-[6px_6px_0px_rgba(0,0,0,0.8)] z-20" style={{ borderRadius: '0', fontFamily: 'monospace', color: p.color }}>
            {p.nickname}
          </span>
        </div>
      ))}
    </div>
  );
}

// ==========================================
// 📱 หน้าจอมือถือ (Controller)
// ==========================================
function Controller() {
  const [myId, setMyId] = useState<string | null>(null);
  const [nickname, setNickname] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(0);
  const [isJoined, setIsJoined] = useState(false);
  const [chatMsg, setChatMsg] = useState('');
  const posRef = useRef({ x: 500, y: 500 });

  const avatarPresets = [
    { id: 0, url: "https://api.dicebear.com/7.x/pixel-art/svg?seed=Hero&backgroundColor=transparent", label: "P1", color: "#3b82f6" },
    { id: 1, url: "https://api.dicebear.com/7.x/pixel-art/svg?seed=Mage&backgroundColor=transparent", label: "P2", color: "#ec4899" },
    { id: 2, url: "https://api.dicebear.com/7.x/pixel-art/svg?seed=Ninja&backgroundColor=transparent", label: "P3", color: "#10b981" },
    { id: 3, url: "https://api.dicebear.com/7.x/pixel-art/svg?seed=King&backgroundColor=transparent", label: "P4", color: "#f59e0b" },
  ];

  useEffect(() => {
    if (!myId) return;
    const heartbeat = setInterval(async () => {
      await supabase.from('players').update({ last_seen: new Date().toISOString() }).eq('id', myId);
    }, 5000);
    return () => clearInterval(heartbeat);
  }, [myId]);

  const joinGame = async () => {
    if (!nickname.trim()) return alert('INSERT NAME TO PLAY!');
    const preset = avatarPresets[selectedAvatar];
    
    // สุ่มจุดเกิดช่วงครึ่งล่างของจอ
    const startX = Math.floor(Math.random() * 600) + 240; 
    const startY = Math.floor(Math.random() * 800) + 800;

    const { data } = await supabase.from('players').insert([
      { nickname: nickname.trim(), x: startX, y: startY, color: preset.color, avatar_url: preset.url, message: '', last_seen: new Date().toISOString() }
    ]).select();

    if (data) {
      setMyId(data[0].id);
      posRef.current = { x: startX, y: startY };
      setIsJoined(true);
    }
  };

  const move = async (dx: number, dy: number) => {
    if (!myId) return;
    // ขอบเขตการเดิน (เผื่อระยะตัวละครที่ใหญ่ขึ้น)
    const newX = Math.max(120, Math.min(960, posRef.current.x + dx));
    const newY = Math.max(250, Math.min(1800, posRef.current.y + dy));
    posRef.current = { x: newX, y: newY };
    
    await supabase.from('players').update({ x: newX, y: newY, last_seen: new Date().toISOString() }).eq('id', myId);
  };

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myId || !chatMsg.trim()) return;
    
    await supabase.from('players').update({ message: chatMsg.trim() }).eq('id', myId);
    setChatMsg('');
    
    setTimeout(async () => {
      await supabase.from('players').update({ message: '' }).eq('id', myId);
    }, 5000);
  };

  // --- หน้าจอ Login ---
  if (!isJoined) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-zinc-950 text-white p-6" style={{ fontFamily: 'monospace' }}>
        <Terminal size={56} className="text-blue-500 mb-4 animate-bounce" />
        <h1 className="text-5xl font-black text-white mb-2 uppercase tracking-[0.2em] text-center" style={{ textShadow: '4px 4px 0px #3b82f6' }}>
          THER<br/>ARCADE
        </h1>
        <p className="text-zinc-500 text-sm tracking-widest mb-8 animate-pulse">INSERT COIN TO START</p>

        <div className="w-full max-w-sm space-y-6 bg-black p-8 border-4 border-white shadow-[8px_8px_0px_#3b82f6]">
          <input 
            type="text" maxLength={10} placeholder="PLAYER NAME..." 
            className="w-full bg-zinc-900 border-2 border-zinc-700 py-4 px-6 text-center font-bold outline-none focus:border-blue-500 uppercase text-xl tracking-widest" 
            value={nickname} onChange={(e) => setNickname(e.target.value.toUpperCase())} 
          />
          <div className="grid grid-cols-4 gap-2">
            {avatarPresets.map((av) => (
              <button 
                key={av.id} onClick={() => setSelectedAvatar(av.id)} 
                className={`p-2 border-4 transition-all ${selectedAvatar === av.id ? 'border-white bg-zinc-800 scale-110' : 'border-zinc-800 bg-black'}`}
              >
                <img src={av.url} className="w-full h-12" alt={av.label} style={{ imageRendering: 'pixelated' }} />
              </button>
            ))}
          </div>
          <button onClick={joinGame} className="w-full bg-blue-600 border-4 border-white hover:bg-blue-500 text-white font-black py-5 text-xl active:translate-y-2 active:shadow-none transition-all uppercase tracking-widest shadow-[4px_4px_0px_#fff]">
            START
          </button>
        </div>
      </div>
    );
  }

  // --- หน้าจอยสติ๊ก ---
  return (
    <div className="flex flex-col items-center justify-between h-screen bg-zinc-950 text-white p-6 select-none touch-none" style={{ fontFamily: 'monospace' }}>
      
      <form onSubmit={sendChat} className="w-full mt-2 flex gap-2 bg-black p-2 border-4 border-white shadow-[4px_4px_0px_#3b82f6]">
        <input 
          type="text" placeholder="MESSAGE..." maxLength={25}
          className="flex-1 bg-transparent px-4 py-3 outline-none text-base uppercase font-bold" 
          value={chatMsg} onChange={(e) => setChatMsg(e.target.value.toUpperCase())} 
        />
        <button type="submit" className="bg-blue-600 px-5 border-2 border-white active:bg-blue-500 active:translate-y-1 transition-all"><Send size={24} /></button>
      </form>

      <div className="grid grid-cols-3 gap-2 p-8 bg-black border-4 border-white shadow-[8px_8px_0px_#3b82f6]">
        <div />
        <button onPointerDown={() => move(0, -120)} className="bg-zinc-800 active:bg-blue-600 p-8 border-b-4 border-black active:border-b-0 active:translate-y-1 transition-all"><ArrowUp size={50}/></button>
        <div />
        <button onPointerDown={() => move(-120, 0)} className="bg-zinc-800 active:bg-blue-600 p-8 border-b-4 border-black active:border-b-0 active:translate-y-1 transition-all"><ArrowLeft size={50}/></button>
        <button onPointerDown={() => move(0, 120)} className="bg-zinc-800 active:bg-blue-600 p-8 border-b-4 border-black active:border-b-0 active:translate-y-1 transition-all"><ArrowDown size={50}/></button>
        <button onPointerDown={() => move(120, 0)} className="bg-zinc-800 active:bg-blue-600 p-8 border-b-4 border-black active:border-b-0 active:translate-y-1 transition-all"><ArrowRight size={50}/></button>
      </div>

      <button 
        onClick={async () => { if (myId) await supabase.from('players').delete().eq('id', myId); window.location.reload(); }} 
        className="mb-4 px-8 py-4 bg-red-600 border-4 border-white font-bold text-base uppercase tracking-widest active:translate-y-1 shadow-[4px_4px_0px_#fff]"
      >
        GAME OVER (QUIT)
      </button>
    </div>
  );
}

export default function App() {
  const isTV = window.location.search.includes('tv');
  return <main className="fixed inset-0 bg-zinc-950 overflow-hidden">{isTV ? <TVDisplay /> : <Controller />}</main>;
}