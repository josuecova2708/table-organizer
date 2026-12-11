import { ImageResponse } from 'next/og';

export const alt = 'Table Organizer — plan your wedding seating in minutes';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const SEAT_COLORS = ['#EC4899', '#3B82F6', '#10B981', '#F59E0B'];

/** Social preview image, generated at build time (no binary in the repo). */
export default function OpengraphImage() {
  const table = (color: string, filled: number) => (
    <div style={{ position: 'relative', width: 190, height: 190, display: 'flex' }}>
      <div
        style={{
          position: 'absolute',
          left: 45,
          top: 45,
          width: 100,
          height: 100,
          borderRadius: 50,
          background: 'white',
          border: '5px solid #CBD5E1',
        }}
      />
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (2 * Math.PI * i) / 8 - Math.PI / 2;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: 95 + Math.cos(angle) * 80 - 16,
              top: 95 + Math.sin(angle) * 80 - 16,
              width: 32,
              height: 32,
              borderRadius: 16,
              background: i < filled ? color : '#F1F5F9',
              border: `3px solid ${i < filled ? color : '#CBD5E1'}`,
            }}
          />
        );
      })}
    </div>
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 80,
          background: 'linear-gradient(180deg, #FFF1F2 0%, #FFFFFF 60%, #F8FAFC 100%)',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', fontSize: 76, fontWeight: 800, color: '#0F172A' }}>
          Table Organizer
        </div>
        <div style={{ display: 'flex', marginTop: 20, fontSize: 34, color: '#475569', maxWidth: 900 }}>
          Plan your wedding seating in minutes — drag guests to tables and export a printable floor plan.
        </div>
        <div style={{ display: 'flex', gap: 40, marginTop: 50 }}>
          {table(SEAT_COLORS[0], 6)}
          {table(SEAT_COLORS[1], 7)}
          {table(SEAT_COLORS[2], 5)}
          {table(SEAT_COLORS[3], 4)}
        </div>
      </div>
    ),
    size
  );
}
