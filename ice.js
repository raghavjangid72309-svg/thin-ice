// ice.js: the physics. No DOM code here, so it's easy to test and explain.
//
// 1. Freezing degree days (FDD): every day with a mean temperature below 0 °C
//    adds |T| to a running total. Days above 0 °C subtract (melting).
//    The total can't go below zero (you can't have "negative ice").
// 2. Stefan's equation: thickness (cm) = alpha * sqrt(FDD).
//    alpha depends on conditions (snow insulates, moving water mixes in heat).

const Ice = {
  // Safe-load thresholds for clear (black) ice, in cm.
  LOADS: [
    { cm: 10, icon: '🚶', label: 'Walking' },
    { cm: 13, icon: '🛷', label: 'Snowmobile' },
    { cm: 20, icon: '🚗', label: 'Car' },
    { cm: 30, icon: '🛻', label: 'Pickup truck' },
  ],

  /**
   * @param {string[]} dates  ISO dates, oldest first
   * @param {(number|null)[]} temps  daily mean °C
   * @param {number} alpha  Stefan coefficient
   * @returns {{date:string,temp:number|null,fdd:number,cm:number}[]}
   */
  series(dates, temps, alpha) {
    let fdd = 0;
    return dates.map((date, i) => {
      const t = temps[i];
      if (typeof t === 'number') fdd = Math.max(0, fdd - t);
      return { date, temp: t, fdd, cm: alpha * Math.sqrt(fdd) };
    });
  },

  toInches(cm) { return cm / 2.54; },

  /** How much does the ice "count"? White/snow ice is about half as strong. */
  effective(cm, white) { return white ? cm / 2 : cm; },

  verdict(cm) {
    if (cm < 10) return { cls: 'v-red', title: 'STAY OFF', note: 'Too thin to walk on' };
    if (cm < 13) return { cls: 'v-amber', title: 'Walking only', note: 'Spread out, carry ice picks' };
    if (cm < 20) return { cls: 'v-green', title: 'Walk / snowmobile', note: 'No cars' };
    if (cm < 30) return { cls: 'v-green', title: 'Car OK', note: 'Small cars only' };
    return { cls: 'v-green', title: 'Truck OK', note: 'Still check for cracks' };
  },
};

if (typeof module !== 'undefined') module.exports = Ice;
