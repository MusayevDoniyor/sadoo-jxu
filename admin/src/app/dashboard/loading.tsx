import { Shell } from '../../components/shell';
import { SkeletonCard, SkeletonHeader, SkeletonStats, Sk } from '../../components/ui';

export default function DashboardLoading() {
  return (
    <Shell>
      <SkeletonHeader />
      <section className="hero" aria-busy="true">
        <div style={{ display: 'grid', gap: 12 }}>
          <Sk w="45%" h={20} />
          <Sk w="80%" h={12} />
          <Sk w="100%" h={8} r={99} />
        </div>
        <div className="hero-kpis">
          {[0, 1, 2].map(i => (
            <div key={i} className="hero-kpi" style={{ display: 'grid', gap: 8 }}>
              <Sk w="40%" h={22} />
              <Sk w="80%" h={10} />
            </div>
          ))}
        </div>
      </section>
      <SkeletonStats />
      <div className="grid g-2">
        {[0, 1, 2, 3].map(i => (
          <SkeletonCard key={i} lines={4} height={240} />
        ))}
      </div>
    </Shell>
  );
}
