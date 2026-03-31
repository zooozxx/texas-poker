import React from 'react';
import Card from './Card';

/**
 * PlayerSeat - shows a player at the poker table
 * Props:
 *   player   - { id, username, chips, bet, folded, allIn, connected, holeCards, seatIndex }
 *   isMe     - boolean
 *   isActive - boolean (current turn)
 *   isDealer - boolean
 */
export default function PlayerSeat({ player, isMe, isActive, isDealer }) {
  if (!player) return null;

  const borderColor = isActive ? '#f5c842' : isMe ? '#4caf70' : 'rgba(255,255,255,0.12)';

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      gap: 6, minWidth: 90, position: 'relative'
    }}>
      {/* Dealer chip */}
      {isDealer && (
        <div style={{
          position: 'absolute', top: -10, right: -10,
          background: '#f5c842', color: '#1a1a2e',
          width: 22, height: 22, borderRadius: '50%',
          fontSize: 10, fontWeight: 900,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 10, boxShadow: '0 1px 4px rgba(0,0,0,0.4)'
        }}>D</div>
      )}

      {/* Avatar + info */}
      <div style={{
        background: 'rgba(0,0,0,0.35)',
        border: `2px solid ${borderColor}`,
        borderRadius: 12,
        padding: '8px 12px',
        textAlign: 'center',
        minWidth: 88,
        transition: 'border-color 0.3s',
        opacity: player.folded ? 0.45 : 1
      }}>
        <div style={{
          width: 36, height: 36, borderRadius: '50%',
          background: isMe ? 'linear-gradient(135deg, #1a7a3e, #22a050)' : 'linear-gradient(135deg, #2c3e50, #3a5068)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 4px',
          fontSize: 16
        }}>
          {player.connected === false ? '💤' : player.username?.[0]?.toUpperCase() || '?'}
        </div>
        <div style={{ fontSize: 12, color: isMe ? '#4caf70' : '#ddd', fontWeight: 600, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {player.username}{isMe ? ' (你)' : ''}
        </div>
        <div style={{ fontSize: 11, color: '#f5c842', marginTop: 2 }}>
          💰 {player.chips}
        </div>
        {player.bet > 0 && (
          <div style={{ fontSize: 10, color: '#9ab', marginTop: 1 }}>
            押注: {player.bet}
          </div>
        )}
        {player.allIn && (
          <div style={{
            marginTop: 4, fontSize: 10, fontWeight: 700,
            background: 'rgba(220,60,60,0.25)', color: '#f88',
            padding: '1px 6px', borderRadius: 4
          }}>ALL-IN</div>
        )}
        {player.folded && (
          <div style={{
            marginTop: 4, fontSize: 10, color: '#666'
          }}>弃牌</div>
        )}
      </div>

      {/* Hole cards */}
      {player.holeCards && player.holeCards.length > 0 ? (
        <div style={{ display: 'flex', gap: 4 }}>
          {player.holeCards.map((c, i) => (
            <Card key={i} card={c} size="sm" />
          ))}
        </div>
      ) : player.cardCount > 0 ? (
        <div style={{ display: 'flex', gap: 4 }}>
          {Array.from({ length: player.cardCount }).map((_, i) => (
            <Card key={i} card={null} size="sm" />
          ))}
        </div>
      ) : null}

      {/* Active indicator */}
      {isActive && (
        <div style={{
          fontSize: 10, color: '#f5c842', fontWeight: 700,
          animation: 'pulse 1s infinite'
        }}>▲ 行动中</div>
      )}
    </div>
  );
}
