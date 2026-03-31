import React from 'react';

const SUIT_COLOR = { '♠': '#1a1a2e', '♣': '#1a1a2e', '♥': '#c0392b', '♦': '#c0392b' };

/**
 * Card component
 * Props:
 *   card  - { suit, rank } or null (face-down)
 *   size  - 'sm' | 'md' | 'lg'
 *   style - additional style
 */
export default function Card({ card, size = 'md', style = {} }) {
  const sizes = {
    sm: { width: 38, height: 54, fontSize: 13, borderRadius: 5 },
    md: { width: 52, height: 74, fontSize: 17, borderRadius: 7 },
    lg: { width: 68, height: 96, fontSize: 22, borderRadius: 9 }
  };
  const { width, height, fontSize, borderRadius } = sizes[size] || sizes.md;

  const base = {
    width, height, borderRadius,
    display: 'inline-flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    userSelect: 'none', flexShrink: 0,
    boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
    ...style
  };

  // Face-down card
  if (!card) {
    return (
      <div style={{
        ...base,
        background: 'linear-gradient(135deg, #1a3a5c 0%, #0d2240 100%)',
        border: '1px solid rgba(255,255,255,0.1)'
      }}>
        <span style={{ fontSize: fontSize * 0.9, opacity: 0.5 }}>🂠</span>
      </div>
    );
  }

  const color = SUIT_COLOR[card.suit] || '#111';

  return (
    <div style={{
      ...base,
      background: '#fffaf0',
      border: '1px solid #e0d5c0',
      color,
      padding: '3px 4px',
      position: 'relative'
    }}>
      <span style={{ fontSize: fontSize * 0.8, lineHeight: 1, fontWeight: 700, alignSelf: 'flex-start', marginLeft: 2 }}>
        {card.rank}
      </span>
      <span style={{ fontSize: fontSize, lineHeight: 1 }}>{card.suit}</span>
    </div>
  );
}
