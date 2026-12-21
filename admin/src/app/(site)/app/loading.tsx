export default function CabinetLoading() {
  return (
    <div aria-busy="true" aria-label="Yuklanmoqda">
      <div className="s-skel" style={{ height: 34, width: 220, marginBottom: 26 }} />
      <div className="s-cols">
        <div className="s-skel" style={{ height: 340 }} />
        <div className="s-skel" style={{ height: 340 }} />
      </div>
    </div>
  );
}
