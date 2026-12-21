export default function DocumentsLoading() {
  return (
    <div aria-busy="true" aria-label="Hujjatlar yuklanmoqda">
      <div className="s-skel" style={{ height: 32, width: 180, marginBottom: 10 }} />
      <div className="s-skel" style={{ height: 16, width: 360, marginBottom: 28 }} />
      {[0, 1, 2].map(i => (
        <div key={i} className="s-box" style={{ marginBottom: 14 }}>
          <div className="s-skel" style={{ height: 18, width: '45%', marginBottom: 10 }} />
          <div className="s-skel" style={{ height: 12, width: '25%', marginBottom: 18 }} />
          <div className="s-skel" style={{ height: 12, width: '90%', marginBottom: 8 }} />
          <div className="s-skel" style={{ height: 12, width: '70%', marginBottom: 18 }} />
          <div className="s-skel" style={{ height: 34, width: 240 }} />
        </div>
      ))}
    </div>
  );
}
