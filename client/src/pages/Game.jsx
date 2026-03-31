import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { getSocket } from '../socket';
import Card from '../components/Card';
import PlayerSeat from '../components/PlayerSeat';

const STAGE_LABEL = {
  waiting: '等待开始',
  preflop: '翻牌前',
  flop: '翻牌',
  turn: '转牌',
  river: '河牌',
  showdown: '摊牌'
};

export default function Game() {
  const { roomId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const socket = getSocket();

  const [gameState, setGameState] = useState(null);
  const [raiseAmount, setRaiseAmount] = useState('');
  const [message, setMessage] = useState('');
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');

  const addLog = useCallback((msg) => {
    setLog(prev => [...prev.slice(-49), msg]);
  }, []);

  useEffect(() => {
    if (!socket) { navigate('/lobby'); return; }

    // Request current game state
    socket.emit('get_game_state', { roomId });

    socket.on('game_state', (state) => {
      setGameState(state);
    });

    socket.on('game_update', (state) => {
      setGameState(state);
    });

    socket.on('game_log', ({ msg }) => {
      addLog(msg);
    });

    socket.on('game_over', ({ winners, pot }) => {
      const names = winners.map(w => w.username).join(', ');
      addLog(`🏆 赢家: ${names}，底池: ${pot}`);
    });

    socket.on('error', ({ msg }) => {
      setError(msg);
      setTimeout(() => setError(''), 3000);
    });

    socket.on('room_closed', () => {
      alert('房间已关闭');
      navigate('/lobby');
    });

    return () => {
      socket.off('game_state');
      socket.off('game_update');
      socket.off('game_log');
      socket.off('game_over');
      socket.off('error');
      socket.off('room_closed');
    };
  }, [socket, roomId, navigate, addLog]);

  // ── Actions ──────────────────────────────────────────────────────────────────

  const action = useCallback((type, amount) => {
    if (!socket) return;
    socket.emit('game_action', { roomId, action: type, amount: amount || undefined });
  }, [socket, roomId]);

  const startGame = useCallback(() => {
    if (!socket) return;
    socket.emit('start_game', { roomId });
  }, [socket, roomId]);

  const leaveRoom = useCallback(() => {
    if (socket) socket.emit('leave_room', { roomId });
    navigate('/lobby');
  }, [socket, roomId, navigate]);

  // ── Helpers ──────────────────────────────────────────────────────────────────

  if (!gameState) {
    return (
      <div style={styles.center}>
        <div style={styles.spinner}>⏳</div>
        <p style={{ color: '#aaa' }}>连接中...</p>
      </div>
    );
  }

  const me = gameState.players.find(p => p.id === user?.id);
  const isMyTurn = gameState.currentPlayerId === user?.id;
  const canCheck = isMyTurn && gameState.currentBet === (me?.bet || 0);
  const callAmount = Math.min((gameState.currentBet || 0) - (me?.bet || 0), me?.chips || 0);
  const minRaise = gameState.minRaise || gameState.bigBlind * 2;

  // Seat layout: arrange players around an oval
  const seats = arrangePlayers(gameState.players, user?.id);

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.roomLabel}>房间 #{roomId}</span>
          <span style={styles.stageLabel}>{STAGE_LABEL[gameState.stage] || gameState.stage}</span>
        </div>
        <button onClick={leaveRoom} style={styles.leaveBtn}>离开</button>
      </div>

      {error && <div style={styles.errorBanner}>{error}</div>}

      {/* Table */}
      <div style={styles.tableWrapper}>
        <div style={styles.table}>
          {/* Community Cards */}
          <div style={styles.communityArea}>
            <div style={{ marginBottom: 6, color: '#aaa', fontSize: 12 }}>
              公共牌 | 底池: <span style={{ color: '#f5c842', fontWeight: 700 }}>{gameState.pot}</span>
            </div>
            <div style={styles.communityCards}>
              {Array.from({ length: 5 }).map((_, i) => (
                <Card key={i} card={gameState.communityCards?.[i] || null} size="lg" />
              ))}
            </div>
          </div>

          {/* Players around table */}
          <div style={styles.seatsGrid}>
            {seats.map((seat, i) => (
              <div key={i} style={{ ...styles.seatCell, gridArea: seat.gridArea }}>
                {seat.player && (
                  <PlayerSeat
                    player={seat.player}
                    isMe={seat.player.id === user?.id}
                    isActive={gameState.currentPlayerId === seat.player.id}
                    isDealer={gameState.dealerIndex === gameState.players.findIndex(p => p.id === seat.player.id)}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Action Panel */}
      <div style={styles.actionPanel}>
        {gameState.stage === 'waiting' && gameState.hostId === user?.id && gameState.players.length >= 2 && (
          <button onClick={startGame} style={{ ...styles.actionBtn, background: '#2ecc71', fontSize: 16, padding: '12px 32px' }}>
            开始游戏
          </button>
        )}
        {gameState.stage === 'waiting' && gameState.hostId !== user?.id && (
          <p style={{ color: '#aaa' }}>等待房主开始游戏... ({gameState.players.length} 人已就绪)</p>
        )}

        {isMyTurn && gameState.stage !== 'waiting' && gameState.stage !== 'showdown' && (
          <div style={styles.actionRow}>
            <button onClick={() => action('fold')} style={{ ...styles.actionBtn, background: '#c0392b' }}>
              弃牌
            </button>
            {canCheck ? (
              <button onClick={() => action('check')} style={{ ...styles.actionBtn, background: '#2980b9' }}>
                过牌
              </button>
            ) : (
              <button onClick={() => action('call')} style={{ ...styles.actionBtn, background: '#2980b9' }}>
                跟注 {callAmount > 0 ? `(+${callAmount})` : ''}
              </button>
            )}
            <div style={styles.raiseGroup}>
              <input
                type="number"
                value={raiseAmount}
                onChange={e => setRaiseAmount(e.target.value)}
                placeholder={`加注 (最少${minRaise})`}
                style={styles.raiseInput}
                min={minRaise}
                max={me?.chips || 0}
              />
              <button
                onClick={() => { action('raise', Number(raiseAmount)); setRaiseAmount(''); }}
                disabled={!raiseAmount || Number(raiseAmount) < minRaise}
                style={{ ...styles.actionBtn, background: '#e67e22', opacity: (!raiseAmount || Number(raiseAmount) < minRaise) ? 0.5 : 1 }}
              >
                加注
              </button>
            </div>
            <button onClick={() => action('allin')} style={{ ...styles.actionBtn, background: '#8e44ad' }}>
              All-in
            </button>
          </div>
        )}

        {!isMyTurn && gameState.stage !== 'waiting' && (
          <p style={{ color: '#888', fontSize: 13 }}>
            {gameState.stage === 'showdown' ? '摊牌中...' : '等待其他玩家行动...'}
          </p>
        )}
      </div>

      {/* My hand */}
      {me?.holeCards?.length > 0 && (
        <div style={styles.myHand}>
          <span style={{ color: '#aaa', fontSize: 12, marginRight: 8 }}>你的手牌:</span>
          {me.holeCards.map((c, i) => <Card key={i} card={c} size="md" />)}
        </div>
      )}

      {/* Log */}
      <div style={styles.logBox}>
        {log.length === 0 ? (
          <div style={{ color: '#555', fontSize: 12 }}>游戏日志将在这里显示</div>
        ) : (
          log.map((l, i) => <div key={i} style={{ fontSize: 12, color: '#bbb', marginBottom: 2 }}>{l}</div>)
        )}
      </div>
    </div>
  );
}

// Arrange players into a fixed 9-seat grid layout
function arrangePlayers(players, myId) {
  // Grid areas: top row, sides, bottom row
  const gridAreas = ['t1', 't2', 't3', 'ml', 'mr', 'b1', 'b2', 'b3', 'b4'];
  // Put "me" at bottom center
  const sorted = [...players];
  const myIdx = sorted.findIndex(p => p.id === myId);
  if (myIdx > 0) {
    const [me] = sorted.splice(myIdx, 1);
    sorted.splice(4, 0, me); // place at b2 (center bottom)
  }
  return gridAreas.map((gridArea, i) => ({
    gridArea,
    player: sorted[i] || null
  }));
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = {
  container: {
    minHeight: '100vh',
    background: 'linear-gradient(160deg, #0a1628 0%, #0d2240 100%)',
    color: '#fff',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '"Segoe UI", sans-serif',
    padding: '0 0 16px'
  },
  center: {
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    minHeight: '100vh', color: '#fff'
  },
  spinner: { fontSize: 40, marginBottom: 12 },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '12px 20px',
    background: 'rgba(0,0,0,0.35)',
    borderBottom: '1px solid rgba(255,255,255,0.08)'
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 12 },
  roomLabel: { fontWeight: 700, fontSize: 16 },
  stageLabel: {
    background: 'rgba(245,200,66,0.15)', color: '#f5c842',
    padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600
  },
  leaveBtn: {
    background: 'transparent', color: '#f88', border: '1px solid #f88',
    padding: '6px 14px', borderRadius: 8, cursor: 'pointer', fontSize: 13
  },
  errorBanner: {
    background: '#c0392b', color: '#fff', padding: '8px 20px',
    textAlign: 'center', fontSize: 13
  },
  tableWrapper: {
    flex: 1, display: 'flex', alignItems: 'center',
    justifyContent: 'center', padding: '16px 12px'
  },
  table: {
    position: 'relative',
    background: 'radial-gradient(ellipse at center, #1a5c30 0%, #0f3d1e 100%)',
    border: '6px solid #8B6914',
    borderRadius: '50%',
    width: 'min(700px, 95vw)',
    height: '380px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 8px 40px rgba(0,0,0,0.7), inset 0 2px 20px rgba(0,0,0,0.4)'
  },
  communityArea: {
    position: 'absolute',
    top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)',
    textAlign: 'center',
    zIndex: 2
  },
  communityCards: { display: 'flex', gap: 8, justifyContent: 'center' },
  seatsGrid: {
    position: 'absolute',
    inset: '-70px',
    display: 'grid',
    gridTemplateAreas: `
      ".  t1 t2 t3  ."
      "ml .  .  .  mr"
      ".  b1 b2 b3  ."
    `,
    gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr',
    gridTemplateRows: '1fr 1fr 1fr',
    pointerEvents: 'none'
  },
  seatCell: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    pointerEvents: 'all'
  },
  actionPanel: {
    display: 'flex', flexDirection: 'column',
    alignItems: 'center', gap: 8,
    padding: '12px 20px',
    background: 'rgba(0,0,0,0.3)',
    borderTop: '1px solid rgba(255,255,255,0.07)'
  },
  actionRow: { display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  actionBtn: {
    color: '#fff', border: 'none', borderRadius: 8,
    padding: '10px 22px', cursor: 'pointer', fontWeight: 700,
    fontSize: 14, transition: 'opacity 0.2s'
  },
  raiseGroup: { display: 'flex', gap: 6, alignItems: 'center' },
  raiseInput: {
    background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
    color: '#fff', borderRadius: 8, padding: '9px 12px',
    width: 140, fontSize: 14, outline: 'none'
  },
  myHand: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    gap: 8, padding: '10px 20px'
  },
  logBox: {
    margin: '0 16px', maxHeight: 100, overflowY: 'auto',
    background: 'rgba(0,0,0,0.3)',
    borderRadius: 10, padding: '10px 14px',
    border: '1px solid rgba(255,255,255,0.07)'
  }
};
