/**
 * Reusable KPI stat card grid using AdminPanel.css stat-card styles.
 */
function StatCards({ stats }) {
  return (
    <section className="stats-section">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="stat-card"
          style={{ borderTopColor: stat.color }}
        >
          <div className="stat-icon" style={{ backgroundColor: stat.color }}>
            {stat.icon}
          </div>
          <div className="stat-content">
            <p className="stat-label">{stat.label}</p>
            <h3 className="stat-value">{stat.value}</h3>
            {stat.subtitle && <p className="stat-subtext">{stat.subtitle}</p>}
          </div>
        </div>
      ))}
    </section>
  );
}

export default StatCards;
