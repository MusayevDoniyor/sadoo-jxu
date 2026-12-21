export default function CabinetLoading() {
  return (
    <div aria-busy="true" aria-label="Yuklanmoqda">
      <div className="s-skel" style={{ height: 32, width: 220, marginBottom: 10 }} />
      <div className="s-skel" style={{ height: 16, width: 320, marginBottom: 28 }} />
      <div className="s-cols">
        <div>
          <div className="s-skel" style={{ height: 96, marginBottom: 20 }} />
          <div className="s-tiles">
            <div className="s-skel" style={{ height: 92 }} />
            <div className="s-skel" style={{ height: 92 }} />
          </div>
          <div className="s-skel" style={{ height: 170 }} />
        </div>
        <div>
          <div className="s-skel" style={{ height: 290, marginBottom: 20 }} />
          <div className="s-skel" style={{ height: 200 }} />
        </div>
      </div>
    </div>
  );
}
