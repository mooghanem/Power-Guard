window.PG_DETECTOR = {
  classify(node) {
    const cfg = window.PG_CONFIG;
    const delta = node.currentLossPct - node.baselineLossPct;
    if (delta >= cfg.ALERT_THRESHOLD_PCT * 2) return 'alert';
    if (delta >= cfg.ALERT_THRESHOLD_PCT * 0.6) return 'check';
    return 'ok';
  },

  summarize(nodes) {
    const cfg = window.PG_CONFIG;
    const enriched = nodes.map(n => ({ ...n, status: this.classify(n) }));
    const totalUnexplained = enriched.reduce((sum, n) => sum + n.unexplainedMonthKwh, 0);
    const estEgp = Math.round(totalUnexplained * cfg.EGP_PER_KWH);
    const estCo2Tons = +((totalUnexplained * cfg.CO2_KG_PER_KWH) / 1000).toFixed(2);
    const flagged = enriched
      .filter(n => n.status !== 'ok')
      .sort((a, b) => b.unexplainedMonthKwh - a.unexplainedMonthKwh);

    return { enriched, totalUnexplained, estEgp, estCo2Tons, flagged };
  }
};
