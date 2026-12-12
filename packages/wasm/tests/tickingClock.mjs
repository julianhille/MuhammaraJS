/**
 * Runs a function on a clock that starts at a fixed time and moves one second
 * on at each read of `new Date()` or `Date.now()`, so two reads never give the
 * same second. Wasm reads its time through `Date.now()` too.
 * @param {number} time The start, in milliseconds since the epoch.
 * @param {function(): *} run The function.
 * @returns {*} What the function returns.
 */
export function withTickingClock(time, run) {
  var RealDate = Date;
  var next = () => (time += 1000) - 1000;
  class TickingDate extends RealDate {
    constructor(...args) {
      super(...(args.length ? args : [next()]));
    }
    static now() {
      return next();
    }
  }
  globalThis.Date = TickingDate;
  try {
    return run();
  } finally {
    globalThis.Date = RealDate;
  }
}
