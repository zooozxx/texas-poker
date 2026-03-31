import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { getSocket } from '../socket';

const S = {
  page: { minHeight: '100vh', background: '#0f2817', padding: '0 0 40px' },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '16px 24px',
    background: 'rgba(0,0,0,0.3)',
    borderBottom: '1px solid rgba(255,255,255,0.08)'
  },
  logo: { fontSize: 20, fontWeight: 700, color: '#f5c842' },
  userInfo: { display: 'flex', alignItems: 'center', gap: 12 },
  chips: { color: '#f5c842', fontWeight: 600, fontSize: 15 },
  logoutBtn: {
    background: 'transparent', border: '1px solid rgba(255,255,255,0.2)',
    borderRadius: 6, color: '#ccc', padding: '6px 12px', cursor: 'pointer', fontSize: 13
  },
  main: { maxWidth: 760, margin: '0 auto', padding: '24px 16px' },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: '#ddd', marginBottom: 16 },
  createForm: {
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 12, padding: '20px 20px', marginBottom: 32
  },
  row: { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' },
  formGroup: { display: 'flex', flexDirection: 'column', gap: 6, flex: '1 1 140px' },
  label: { fontSize: 12, color: '#9ab' },
  input: {
    padding: '8px 12px', background: 'rgba(255,255,255,0.07)',
    border: '1px solid rgba(255,255,255,0.12)', borderRadius: 7,
    color: '#fff', fontSize: 14, outline: 'none'
  },
  select: {
    padding: '8px 12px', background: '#1a3020',
    border: '1px solid rgba(255,255,255,0.12)', borderRadius: 7,
    color: '#fff', fontSize: 14, outline: 'none'
  },
  createBtn: {
    padding: '9px 22px', background: 'linear-gradient(90deg,#1a7a3e,#22a050)',
    border: 'none', borderRadius: 7, color: '#fff', fontWeight: 700,
    cursor: 'pointer', fontSize: 14, whiteSpace: 'nowrap'
  },
  refreshBtn: {
    padding: '8px 16px', background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.1)', borderRadius: 7,
    color: '#ccc', cursor: 'pointer', fontSize: 13, marginBottom: 12
  },
  roomList: { display: 'flex', flexDirection: 'column', gap: 10 },
  roomCard: {
    background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 10, padding: '14px 18px',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    gap: 12
  },
  roomName: { fontWeight: 600, color: '#eee', fontSize: 15 },
  roomMeta: { fontSize: 12, color: '#9ab', marginTop: 4 },
  stageBadge: (stage) => ({
    padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
    background: stage === 'waiting' ? 'rgba(40,160,80,0.2)' : 'rgba(220,160,30,0.2)',
    color: stage === 'waiting' ? '#4caf70' : '#f5c842'
  }),
  joinBtn: {
    padding: '8px 18px', background: '#1a7a3e',
    border: 'none', borderRadius: 7, color: '#fff', fontWeight: 600,
    cursor: 'pointer', fontSize: 13
  },
  emptyTip: { textAlign: 'center', color: '#567', padding: '40px 0' }
};

const STAGE_LABELS = {
  waiting: '等待中', preflop: '翻牌前', flop: '翻牌',
  turn: '转牌', river: '河牌', showdown: '摊牌'
};

export default function Lobby() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const socket = getSocket();

  const [rooms, setRooms] = useState([]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', maxPlayers: 6, smallBlind: 10, bigBlind: 20 });

  const fetchRooms = useCallback(() => {
    if (!socket) return;
    socket.emit('room:list', (res) => {
      if (res?.rooms) setRooms(res.rooms);
    });
  }, [socket]);

  useEffect(() => {
    fetchRooms();
    if (!socket) return;
    const interval = setInterval(fetchRooms, 5000);
    return () => clearInterval(interval);
  }, [fetchRooms]);

  const handleCreate = () => {
    if (!socket) return;
    setCreating(true);
    socket.emit('room:create', {
      name: form.name || undefined,
      maxPlayers: Number(form.maxPlayers),
      smallBlind: Number(form.smallBlind),
      bigBlind: Number(form.bigBlind)
    }, (res) => {
      setCreating(false);
      if (res?.ok && res.roomId) {
        navigate(`/game/${res.roomId}`);
      }
    });
  };

  const handleJoin = (roomId) => {
    if (!socket) return;
    socket.emit('room:join', { roomId }, (res) => {
      if (res?.ok) navigate(`/game/${roomId}`);
      else alert(res?.error || 'Failed to join');
    });
  };

  const currentChips = user?.chips ?? '—';

  return (
    <div style={S.page}>
      <header style={S.header}>
        <span style={S.logo}>🃏 Texas Hold'em</span>
        <div style={S.userInfo}>
          <span style={{ color: '#ccc', fontSize: 14 }}>{user?.username}</span>
          <span style={S.chips}>💰 {currentChips}</span>
          <button style={S.logoutBtn} onClick={logout}>退出</button>
        </div>
      </header>

      <div style={S.main}>
        {/* Create Room */}
        <div style={S.sectionTitle}>创建房间</div>
        <div style={S.createForm}>
          <div style={S.row}>
            <div style={S.formGroup}>
              <label style={S.label}>房间名称</label>
              <input
                style={S.input}
                placeholder={`${user?.username} 的牌桌`}
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div style={S.formGroup}>
              <label style={S.label}>最大人数</label>
              <select
                style={S.select}
                value={form.maxPlayers}
                onChange={e => setForm(f => ({ ...f, maxPlayers: e.target.value }))}
              >
                {[2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                  <option key={n} value={n}>{n} 人</option>
                ))}
              </select>
            </div>
            <div style={S.formGroup}>
              <label style={S.label}>小盲注</label>
              <input
                style={S.input}
                type="number"
                min="5"
                value={form.smallBlind}
                onChange={e => setForm(f => ({ ...f, smallBlind: e.target.value }))}
              />
            </div>
            <div style={S.formGroup}>
              <label style={S.label}>大盲注</label>
              <input
                style={S.input}
                type="number"
                min="10"
                value={form.bigBlind}
                onChange={e => setForm(f => ({ ...f, bigBlind: e.target.value }))}
              />
            </div>
            <button style={S.createBtn} onClick={handleCreate} disabled={creating}>
              {creating ? '创建中...' : '+ 创建'}
            </button>
          </div>
        </div>

        {/* Room List */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={S.sectionTitle}>房间列表</div>
          <button style={S.refreshBtn} onClick={fetchRooms}>↻ 刷新</button>
        </div>

        <div style={S.roomList}>
          {rooms.length === 0 ? (
            <div style={S.emptyTip}>暂无房间，创建一个开始游戏吧 🎮</div>
          ) : (
            rooms.map(room => (
              <div key={room.id} style={S.roomCard}>
                <div>
                  <div style={S.roomName}>{room.name}</div>
                  <div style={S.roomMeta}>
                    {room.playerCount}/{room.maxPlayers} 人 · 盲注 {room.smallBlind}/{room.bigBlind} · 房间号 {room.id}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={S.stageBadge(room.stage)}>{STAGE_LABELS[room.stage] || room.stage}</span>
                  <button
                    style={{ ...S.joinBtn, opacity: room.stage !== 'waiting' ? 0.5 : 1 }}
                    onClick={() => handleJoin(room.id)}
                    disabled={room.stage !== 'waiting'}
                  >
                    加入
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
