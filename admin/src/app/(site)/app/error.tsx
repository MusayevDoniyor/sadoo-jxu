'use client';

export default function CabinetError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="s-error">
      <h1>Ma’lumotni yuklab bo‘lmadi</h1>
      <p>{error.message || 'Kutilmagan xatolik yuz berdi.'}</p>
      <button type="button" className="s-btn solid" onClick={reset}>
        Qayta urinish
      </button>
    </div>
  );
}
