export default function TasksLoading() {
  return (
    <div aria-busy="true" aria-label="Topshiriqlar yuklanmoqda">
      <div className="s-skel" style={{ height: 32, width: 200, marginBottom: 10 }} />
      <div className="s-skel" style={{ height: 16, width: 380, marginBottom: 28 }} />
      <div className="s-box">
        <div className="s-skel" style={{ height: 18, width: 120, marginBottom: 22 }} />
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{ display: 'flex', gap: 14, padding: '12px 0' }}>
            <div className="s-skel" style={{ width: 24, height: 24, flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <div className="s-skel" style={{ height: 14, width: `${70 - i * 10}%`, marginBottom: 8 }} />
              <div className="s-skel" style={{ height: 11, width: '30%' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
