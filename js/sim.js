// Simulated Cairo & Giza Transformer Grid (12 Stations)
window.PG_SIM = (function () {
  const transformers = [
    { id: 'TR-MAT', name_ar: 'محول المطرية', name_en: 'Matariya Sub-01', district_ar: 'المطرية', district_en: 'Matariya', lat: 30.1219, lng: 31.3142, baseLoss: 5.5, theftKw: 25.1, homes: 42 },
    { id: 'TR-IMB', name_ar: 'محول إمبابة', name_en: 'Imbaba Sub-04', district_ar: 'إمبابة', district_en: 'Imbaba', lat: 30.0750, lng: 31.2090, baseLoss: 5.8, theftKw: 17.3, homes: 38 },
    { id: 'TR-HEL', name_ar: 'محول حلوان', name_en: 'Helwan Sub-02', district_ar: 'حلوان', district_en: 'Helwan', lat: 29.8414, lng: 31.3008, baseLoss: 5.4, theftKw: 6.6, homes: 34 },
    { id: 'TR-SHU', name_ar: 'محول شبرا', name_en: 'Shubra Sub-01', district_ar: 'شبرا', district_en: 'Shubra', lat: 30.0980, lng: 31.2420, baseLoss: 5.7, theftKw: 0.0, homes: 40 },
    { id: 'TR-MAA', name_ar: 'محول المعادي', name_en: 'Maadi Sub-03', district_ar: 'المعادي', district_en: 'Maadi', lat: 29.9602, lng: 31.2569, baseLoss: 4.9, theftKw: 0.0, homes: 28 },
    { id: 'TR-ZEI', name_ar: 'محول الزيتون', name_en: 'El Zeitoun Sub-02', district_ar: 'الزيتون', district_en: 'El Zeitoun', lat: 30.1011, lng: 31.3110, baseLoss: 5.6, theftKw: 0.0, homes: 36 },
    { id: 'TR-NSR', name_ar: 'محول مدينة نصر', name_en: 'Nasr City Sub-07', district_ar: 'مدينة نصر', district_en: 'Nasr City', lat: 30.0511, lng: 31.3656, baseLoss: 5.1, theftKw: 11.4, homes: 46 },
    { id: 'TR-HLP', name_ar: 'محول مصر الجديدة', name_en: 'Heliopolis Sub-05', district_ar: 'مصر الجديدة', district_en: 'Heliopolis', lat: 30.0890, lng: 31.3280, baseLoss: 4.8, theftKw: 0.0, homes: 30 },
    { id: 'TR-ASH', name_ar: 'محول عين شمس', name_en: 'Ain Shams Sub-03', district_ar: 'عين شمس', district_en: 'Ain Shams', lat: 30.1310, lng: 31.3190, baseLoss: 6.0, theftKw: 14.2, homes: 44 },
    { id: 'TR-DOK', name_ar: 'محول الدقي', name_en: 'Dokki Sub-02', district_ar: 'الدقي', district_en: 'Dokki', lat: 30.0385, lng: 31.2119, baseLoss: 5.2, theftKw: 0.0, homes: 32 },
    { id: 'TR-MOH', name_ar: 'محول المهندسين', name_en: 'Mohandessin Sub-04', district_ar: 'المهندسين', district_en: 'Mohandessin', lat: 30.0561, lng: 31.2001, baseLoss: 5.0, theftKw: 0.0, homes: 35 },
    { id: 'TR-TGM', name_ar: 'محول التجمع الخامس', name_en: 'New Cairo Sub-09', district_ar: 'التجمع الخامس', district_en: 'New Cairo', lat: 30.0074, lng: 31.4913, baseLoss: 4.6, theftKw: 0.0, homes: 26 }
  ];

  function generateReadings() {
    return transformers.map((t, idx) => {
      const dailyOut = 260 + idx * 14;
      const baseLossKwh = dailyOut * (t.baseLoss / 100);
      const meterSum = Math.max(0, dailyOut - baseLossKwh - t.theftKw);
      const currentLossPct = ((dailyOut - meterSum) / dailyOut) * 100;

      const flaggedMeters = t.theftKw > 10
        ? [
            { id: `MTR-${t.id}-09`, dropPct: 68, note: 'Sudden night drop' },
            { id: `MTR-${t.id}-21`, dropPct: 44, note: 'Weekend anomaly' }
          ]
        : t.theftKw > 0
          ? [{ id: `MTR-${t.id}-14`, dropPct: 39, note: 'Steady decline' }]
          : [];

      return {
        ...t,
        dailyOut: +dailyOut.toFixed(1),
        meterSum: +meterSum.toFixed(1),
        baselineLossPct: t.baseLoss,
        currentLossPct: +currentLossPct.toFixed(1),
        unexplainedDayKwh: +t.theftKw.toFixed(1),
        unexplainedMonthKwh: Math.round(t.theftKw * 30),
        flaggedMeters
      };
    });
  }

  return { transformers, generateReadings };
})();
