'use client';

import { useCallback, useState } from "react";
import GameCanvas, { HudData } from "@/components/GameCanvas";

const initialHud: HudData = {
  speed: 0,
  currentLap: 1,
  totalLaps: 3,
  lapTime: 0,
  bestLap: undefined,
  raceTime: 0,
  statusMessage: undefined,
  leaderboard: [],
};

const formatTime = (seconds: number, placeholder = "--:--.--") => {
  if (!Number.isFinite(seconds) || seconds <= 0) return placeholder;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds - minutes * 60;
  return `${minutes.toString().padStart(2, "0")}:${remainder
    .toFixed(2)
    .padStart(5, "0")}`;
};

const toPercent = (value: number) => `${Math.min(100, Math.max(0, value * 100)).toFixed(0)}%`;

export default function Home() {
  const [hud, setHud] = useState<HudData>(initialHud);

  const handleHudUpdate = useCallback((data: HudData) => {
    setHud(data);
  }, []);

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 pb-16 pt-12 lg:flex-row lg:items-start lg:gap-12 lg:px-10">
        <div className="flex-1">
          <div className="mb-8 flex flex-col gap-3">
            <span className="text-sm uppercase tracking-[0.4em] text-slate-400">
              Neon Drift Circuit
            </span>
            <h1 className="text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
              Midnight Velocity
            </h1>
            <p className="max-w-xl text-base text-slate-300 md:text-lg">
              Race through a neon-lit circuit, outmaneuver rival AI drivers, and
              cross the finish line first across {hud.totalLaps} laps. Arrow keys
              or WASD to drive, hold space to drift.
            </p>
          </div>
          <GameCanvas onHudUpdate={handleHudUpdate} />
        </div>

        <aside className="flex w-full max-w-xl flex-col gap-6 lg:w-[320px]">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_16px_40px_rgba(15,23,42,0.35)] backdrop-blur">
            <h2 className="text-sm uppercase tracking-[0.3em] text-sky-300">
              Race Telemetry
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 text-sm text-slate-200">
              <div className="rounded-2xl border border-white/5 bg-slate-900/70 p-4">
                <p className="text-[0.7rem] uppercase tracking-[0.3em] text-slate-400">
                  Speed
                </p>
                <p className="mt-2 text-3xl font-semibold text-sky-300">
                  {hud.speed.toString().padStart(3, "0")}
                  <span className="ml-1 text-sm text-slate-500">km/h</span>
                </p>
              </div>
              <div className="rounded-2xl border border-white/5 bg-slate-900/70 p-4">
                <p className="text-[0.7rem] uppercase tracking-[0.3em] text-slate-400">
                  Lap
                </p>
                <p className="mt-2 text-3xl font-semibold text-amber-300">
                  {hud.currentLap}/{hud.totalLaps}
                </p>
              </div>
              <div className="rounded-2xl border border-white/5 bg-slate-900/70 p-4">
                <p className="text-[0.7rem] uppercase tracking-[0.3em] text-slate-400">
                  Lap Time
                </p>
                <p className="mt-2 text-xl font-semibold">
                  {formatTime(hud.lapTime, "00:00.00")}
                </p>
              </div>
              <div className="rounded-2xl border border-white/5 bg-slate-900/70 p-4">
                <p className="text-[0.7rem] uppercase tracking-[0.3em] text-slate-400">
                  Best Lap
                </p>
                <p className="mt-2 text-xl font-semibold text-emerald-300">
                  {hud.bestLap ? formatTime(hud.bestLap, "00:00.00") : "—"}
                </p>
              </div>
            </div>
            <div className="mt-5 rounded-2xl border border-white/5 bg-slate-900/70 p-4 text-slate-300">
              <p className="text-[0.7rem] uppercase tracking-[0.3em] text-slate-400">
                Total Race Time
              </p>
              <p className="mt-1 text-lg font-semibold tracking-wide">
                {formatTime(hud.raceTime, "00:00.00")}
              </p>
              {hud.statusMessage ? (
                <p className="mt-3 text-sm font-medium text-amber-300">
                  {hud.statusMessage}
                </p>
              ) : (
                <p className="mt-3 text-sm text-slate-400">
                  Keep your momentum high to set a new personal record.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_16px_40px_rgba(15,23,42,0.35)] backdrop-blur">
            <h2 className="text-sm uppercase tracking-[0.3em] text-sky-300">
              Leaderboard
            </h2>
            <div className="mt-4 flex flex-col gap-4">
              {hud.leaderboard.length === 0 && (
                <p className="text-sm text-slate-400">
                  Race data will appear once engines ignite.
                </p>
              )}
              {hud.leaderboard.map((entry, index) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-white/5 bg-slate-900/70 p-4"
                >
                  <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-400">
                    <span>
                      {index + 1}
                      <span className="ml-2 normal-case tracking-normal text-base text-slate-200">
                        {entry.name}
                        {entry.isPlayer ? " (You)" : ""}
                      </span>
                    </span>
                    <span className="text-[0.65rem]">
                      Lap {Math.min(entry.lap + 1, hud.totalLaps)}/
                      {hud.totalLaps}
                    </span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-slate-800/80">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-fuchsia-500 transition-all duration-200"
                      style={{
                        width: toPercent(entry.progress / hud.totalLaps),
                      }}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                    <span>
                      Lap progress: {(entry.lapProgress * 100).toFixed(0)}%
                    </span>
                    {entry.bestLap && (
                      <span>
                        Best: {formatTime(entry.bestLap, "00:00.00")}
                      </span>
                    )}
                    {entry.finished && <span className="text-emerald-300">Finished</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-slate-900/60 p-6 shadow-[0_16px_40px_rgba(15,23,42,0.35)] backdrop-blur">
            <h2 className="text-sm uppercase tracking-[0.3em] text-amber-300">
              Controls
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">
              <li className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-900/70 px-4 py-2">
                <span>Accelerate</span>
                <span className="font-mono text-xs text-slate-200">
                  ↑ or W
                </span>
              </li>
              <li className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-900/70 px-4 py-2">
                <span>Brake / Reverse</span>
                <span className="font-mono text-xs text-slate-200">
                  ↓ or S
                </span>
              </li>
              <li className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-900/70 px-4 py-2">
                <span>Steer</span>
                <span className="font-mono text-xs text-slate-200">
                  ← → or A D
                </span>
              </li>
              <li className="flex items-center justify-between rounded-xl border border-white/5 bg-slate-900/70 px-4 py-2">
                <span>Drift boost</span>
                <span className="font-mono text-xs text-slate-200">
                  Space
                </span>
              </li>
            </ul>
            <p className="mt-5 text-xs text-slate-400">
              Conserve momentum, plan your steering arcs, and time drifts to
              rocket out of corners.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
