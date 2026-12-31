import { useCallback, useEffect, useRef, useState } from "react";
import { PlantEngine, type SimSnapshot } from "@/sim/engine";

/**
 * Owns one PlantEngine for the page lifecycle and republishes its snapshot
 * about ten times a second. The engine steps at a fixed 50 ms sim increment,
 * so behaviour is independent of display refresh rate.
 */
export function usePlantSim() {
  const engineRef = useRef<PlantEngine | null>(null);
  if (engineRef.current === null) engineRef.current = new PlantEngine();
  const engine = engineRef.current;

  const [snap, setSnap] = useState<SimSnapshot>(() => engine.snapshot());
  const sync = useCallback(() => setSnap(engine.snapshot()), [engine]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastPublish = 0;

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.25);
      last = now;
      engine.tick(dt);

      if (now - lastPublish >= 100) {
        lastPublish = now;
        setSnap(engine.snapshot());
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  const setRunning = useCallback(
    (value: boolean) => {
      engine.running = value;
      sync();
    },
    [engine, sync],
  );

  const setSpeed = useCallback(
    (value: number) => {
      engine.speed = value;
      sync();
    },
    [engine, sync],
  );

  const setDemandLpm = useCallback(
    (value: number) => {
      engine.demandLps = value / 60;
      sync();
    },
    [engine, sync],
  );

  const drawTo = useCallback(
    (pct: number) => {
      engine.drawTo(pct);
      sync();
    },
    [engine, sync],
  );

  const fillTo = useCallback(
    (pct: number) => {
      engine.fillTo(pct);
      sync();
    },
    [engine, sync],
  );

  const cutSource = useCallback(() => {
    engine.cutSource();
    sync();
  }, [engine, sync]);

  const sumpEmpty = useCallback(() => {
    engine.sumpEmpty();
    sync();
  }, [engine, sync]);

  const restoreSource = useCallback(() => {
    engine.restoreSource();
    sync();
  }, [engine, sync]);

  const injectEchoFault = useCallback(() => {
    engine.injectEchoFault();
    sync();
  }, [engine, sync]);

  const toggleEstop = useCallback(() => {
    engine.toggleEstop();
    sync();
  }, [engine, sync]);

  const resetLatch = useCallback(() => {
    engine.resetLatch();
    sync();
  }, [engine, sync]);

  const runAcceptance = useCallback(() => {
    engine.runAcceptance();
    sync();
  }, [engine, sync]);

  const clearSerial = useCallback(() => {
    engine.clearSerial();
    sync();
  }, [engine, sync]);

  return {
    ...snap,
    setRunning,
    setSpeed,
    setDemandLpm,
    drawTo,
    fillTo,
    cutSource,
    sumpEmpty,
    restoreSource,
    injectEchoFault,
    toggleEstop,
    resetLatch,
    runAcceptance,
    clearSerial,
  };
}

export type PlantSim = ReturnType<typeof usePlantSim>;
