'use client';

import { useEffect, useRef } from 'react';

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 700;
const TRACK_CENTER = { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 };
const OUTER_RADIUS = 280;
const INNER_RADIUS = 150;
const START_LINE_ANGLE = -Math.PI / 2; // top of circle
const TOTAL_LAPS = 3;
const CAR_LENGTH = 46;
const CAR_WIDTH = 26;
const PLAYER_COLOR = '#ffb400';
const SKY_COLOR = '#0b1026';
const GRASS_COLOR = '#1f5328';
const TRACK_COLOR = '#393c47';
const TRACK_EDGE_COLOR = '#d1d5db';
const NUM_BACKGROUND_DETAILS = 140;

type LeaderboardEntry = {
  id: string;
  name: string;
  progress: number;
  lap: number;
  lapProgress: number;
  bestLap?: number;
  lastLap?: number;
  finished: boolean;
  isPlayer: boolean;
};

export type HudData = {
  speed: number;
  currentLap: number;
  totalLaps: number;
  lapTime: number;
  bestLap?: number;
  raceTime: number;
  statusMessage?: string;
  leaderboard: LeaderboardEntry[];
};

type GameCanvasProps = {
  onHudUpdate: (hud: HudData) => void;
};

type CarState = {
  id: string;
  name: string;
  color: string;
  isPlayer: boolean;
  x: number;
  y: number;
  angle: number;
  speed: number;
  maxSpeed: number;
  accel: number;
  brake: number;
  steer: number;
  grip: number;
  completedLaps: number;
  lapProgress: number;
  lapTimes: number[];
  currentLapStart: number;
  bestLap?: number;
  finished: boolean;
  targetSpeed: number;
  aggression: number;
  trackAngle: number;
  angleAccumulator: number;
};

type GameState = {
  cars: CarState[];
  keys: Record<string, boolean>;
  countdownStart: number;
  raceStarted: boolean;
  raceFinished: boolean;
  winnerId: string | null;
  lastFrame: number;
  lastHudUpdate: number;
  raceStartTimestamp: number;
};

type TrackDetail = {
  x: number;
  y: number;
  radius: number;
  hue: number;
};

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

const normalizeAngle = (angle: number) => {
  let normalized = angle % (Math.PI * 2);
  if (normalized < -Math.PI) normalized += Math.PI * 2;
  if (normalized > Math.PI) normalized -= Math.PI * 2;
  return normalized;
};

const polarFromCenter = (x: number, y: number) => {
  const dx = x - TRACK_CENTER.x;
  const dy = y - TRACK_CENTER.y;
  return {
    radius: Math.hypot(dx, dy),
    angle: Math.atan2(dy, dx),
  };
};

const createCar = (config: Partial<CarState> & Pick<CarState, 'id' | 'name' | 'color' | 'isPlayer'>): CarState => ({
  x: TRACK_CENTER.x,
  y: TRACK_CENTER.y - (INNER_RADIUS + OUTER_RADIUS) / 2,
  angle: Math.PI / 2,
  speed: 0,
  maxSpeed: 320,
  accel: config.isPlayer ? 180 : 130,
  brake: 210,
  steer: 2.8,
  grip: 0.92,
  completedLaps: 0,
  lapProgress: 0,
  lapTimes: [],
  currentLapStart: 0,
  bestLap: undefined,
  finished: false,
  targetSpeed: 240,
  aggression: 0.6,
  trackAngle: 0,
  angleAccumulator: 0,
  ...config,
});

const generateBackgroundDetails = (seed: number): TrackDetail[] => {
  const details: TrackDetail[] = [];
  let randomSeed = seed;

  const random = () => {
    randomSeed = (randomSeed * 16807) % 2147483647;
    return (randomSeed - 1) / 2147483646;
  };

  for (let i = 0; i < NUM_BACKGROUND_DETAILS; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = OUTER_RADIUS + 50 + random() * 220;
    const x = TRACK_CENTER.x + Math.cos(angle) * radius;
    const y = TRACK_CENTER.y + Math.sin(angle) * radius;
    const detailRadius = 6 + random() * 18;
    const hue = 100 + random() * 60;
    details.push({ x, y, radius: detailRadius, hue });
  }

  return details;
};

const backgroundDetailsCache: TrackDetail[] = generateBackgroundDetails(1337);

const drawTrack = (ctx: CanvasRenderingContext2D) => {
  ctx.fillStyle = SKY_COLOR;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.fillStyle = GRASS_COLOR;
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fill();

  backgroundDetailsCache.forEach((detail) => {
    ctx.fillStyle = `hsl(${detail.hue}, 45%, 32%)`;
    ctx.beginPath();
    ctx.arc(detail.x, detail.y, detail.radius, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = TRACK_COLOR;
  ctx.beginPath();
  ctx.arc(TRACK_CENTER.x, TRACK_CENTER.y, OUTER_RADIUS, 0, Math.PI * 2);
  ctx.arc(TRACK_CENTER.x, TRACK_CENTER.y, INNER_RADIUS, 0, Math.PI * 2, true);
  ctx.fill('evenodd');

  ctx.lineWidth = 6;
  ctx.strokeStyle = TRACK_EDGE_COLOR;
  ctx.beginPath();
  ctx.arc(TRACK_CENTER.x, TRACK_CENTER.y, OUTER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(TRACK_CENTER.x, TRACK_CENTER.y, INNER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();

  // Start/finish line
  ctx.save();
  ctx.translate(TRACK_CENTER.x, TRACK_CENTER.y);
  ctx.rotate(START_LINE_ANGLE);
  ctx.fillStyle = '#ffffff';
  const lineLength = OUTER_RADIUS - INNER_RADIUS - 20;
  ctx.fillRect(-3, -OUTER_RADIUS + 20, 6, lineLength);
  ctx.restore();

  // Track markers
  ctx.strokeStyle = '#70727a';
  ctx.setLineDash([18, 18]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(TRACK_CENTER.x, TRACK_CENTER.y, (OUTER_RADIUS + INNER_RADIUS) / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
};

const drawCar = (ctx: CanvasRenderingContext2D, car: CarState) => {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(-CAR_LENGTH / 2, CAR_WIDTH / 2 + 6, CAR_LENGTH, 10);

  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 6);
  ctx.fill();

  ctx.fillStyle = '#101010';
  ctx.beginPath();
  ctx.roundRect(6 - CAR_LENGTH / 2, -CAR_WIDTH / 2 + 3, CAR_LENGTH / 1.6, CAR_WIDTH - 6, 4);
  ctx.fill();

  ctx.fillStyle = '#dfe8ff';
  ctx.beginPath();
  ctx.roundRect(6 - CAR_LENGTH / 2, -CAR_WIDTH / 2 + 6, CAR_LENGTH / 1.8, CAR_WIDTH - 12, 4);
  ctx.fill();

  ctx.fillStyle = '#1a1a1a';
  const wheelWidth = 6;
  const wheelLength = 16;
  ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 4, wheelLength, wheelWidth);
  ctx.fillRect(-CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 + 4 - wheelWidth, wheelLength, wheelWidth);
  ctx.fillRect(CAR_LENGTH / 2 - wheelLength + 2, -CAR_WIDTH / 2 - 4, wheelLength, wheelWidth);
  ctx.fillRect(CAR_LENGTH / 2 - wheelLength + 2, CAR_WIDTH / 2 + 4 - wheelWidth, wheelLength, wheelWidth);

  ctx.restore();
};

const updatePlayerCar = (car: CarState, keys: Record<string, boolean>, dt: number) => {
  const accelerating = keys.ArrowUp || keys.KeyW;
  const braking = keys.ArrowDown || keys.KeyS;
  const turningLeft = keys.ArrowLeft || keys.KeyA;
  const turningRight = keys.ArrowRight || keys.KeyD;
  const drifting = keys.Space;

  if (accelerating) {
    car.speed += car.accel * dt;
  }

  if (braking) {
    if (car.speed > 0) {
      car.speed -= car.brake * dt;
    } else {
      car.speed -= car.accel * dt * 0.5;
    }
  }

  const speedFactor = clamp(Math.abs(car.speed) / car.maxSpeed, 0, 1);
  const turnRate = car.steer * (0.6 + speedFactor * 0.8);

  if (turningLeft) {
    car.angle -= turnRate * dt;
  }
  if (turningRight) {
    car.angle += turnRate * dt;
  }

  const driftLoss = drifting ? 0.965 : 0.985;
  car.speed *= car.grip * driftLoss;
};

const updateAICar = (car: CarState, dt: number) => {
  const polar = polarFromCenter(car.x, car.y);
  const tangentAngle = polar.angle + Math.PI / 2;
  const angleDiff = normalizeAngle(tangentAngle - car.angle);
  const steeringFactor = clamp(Math.abs(car.speed) / car.maxSpeed, 0.2, 1);
  car.angle += angleDiff * dt * (2.2 + car.aggression) * steeringFactor;

  const desiredRadius = (INNER_RADIUS + OUTER_RADIUS) / 2 + (car.aggression - 0.5) * 30;
  const radialError = desiredRadius - polar.radius;
  car.angle += radialError * 0.0009;

  const speedTarget = car.targetSpeed * (0.92 + Math.random() * 0.16);
  const speedDiff = speedTarget - car.speed;
  car.speed += clamp(speedDiff, -car.brake * dt, car.accel * dt * 0.8);
  car.speed *= car.grip;
};

const keepCarOnTrack = (car: CarState) => {
  const { radius } = polarFromCenter(car.x, car.y);

  if (radius > OUTER_RADIUS - CAR_WIDTH / 2) {
    const overshoot = radius - (OUTER_RADIUS - CAR_WIDTH / 2);
    car.speed *= 0.6;
    car.x -= Math.cos(car.angle) * overshoot * 0.1;
    car.y -= Math.sin(car.angle) * overshoot * 0.1;
  } else if (radius < INNER_RADIUS + CAR_WIDTH / 2) {
    const overshoot = INNER_RADIUS + CAR_WIDTH / 2 - radius;
    car.speed *= 0.6;
    car.x += Math.cos(car.angle) * overshoot * 0.1;
    car.y += Math.sin(car.angle) * overshoot * 0.1;
  }
};

const advanceCarPosition = (car: CarState, dt: number) => {
  car.speed = clamp(car.speed, -car.maxSpeed * 0.35, car.maxSpeed);
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
};

const updateLapProgress = (car: CarState, timestamp: number) => {
  if (car.finished) {
    car.lapProgress = 1;
    return;
  }

  const polar = polarFromCenter(car.x, car.y);
  const adjustedAngle = (polar.angle - START_LINE_ANGLE + Math.PI * 2) % (Math.PI * 2);
  const previousAngle = car.trackAngle;
  car.trackAngle = adjustedAngle;
  car.lapProgress = adjustedAngle / (Math.PI * 2);

  let delta = adjustedAngle - previousAngle;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;

  car.angleAccumulator += delta;

  if (car.angleAccumulator >= Math.PI * 2) {
    car.angleAccumulator -= Math.PI * 2;
    car.completedLaps += 1;
    const lapTime = (timestamp - car.currentLapStart) / 1000;
    car.lapTimes.push(lapTime);
    car.bestLap = car.bestLap
      ? Math.min(car.bestLap, lapTime)
      : lapTime;
    car.currentLapStart = timestamp;
    if (car.completedLaps >= TOTAL_LAPS) {
      car.finished = true;
      car.lapProgress = 1;
    }
  }

  if (car.angleAccumulator <= -Math.PI * 2) {
    car.angleAccumulator = -Math.PI * 2 + (car.angleAccumulator + Math.PI * 2);
    car.completedLaps = Math.max(0, car.completedLaps - 1);
    if (car.lapTimes.length > 0) {
      car.lapTimes.pop();
    }
  }
};

const resolveCollisions = (cars: CarState[]) => {
  const separationDistance = CAR_LENGTH * 0.75;

  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const carA = cars[i];
      const carB = cars[j];
      const dx = carB.x - carA.x;
      const dy = carB.y - carA.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0 && dist < separationDistance) {
        const overlap = (separationDistance - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;

        carA.x -= nx * overlap;
        carA.y -= ny * overlap;
        carB.x += nx * overlap;
        carB.y += ny * overlap;

        const exchange = (carB.speed - carA.speed) * 0.5;
        carA.speed += exchange;
        carB.speed -= exchange;
      }
    }
  }
};

const getLeaderboard = (cars: CarState[]): LeaderboardEntry[] => {
  return [...cars]
    .sort((a, b) => {
      if (a.finished && b.finished) {
        return a.lapTimes.reduce((acc, cur) => acc + cur, 0) -
          b.lapTimes.reduce((acc, cur) => acc + cur, 0);
      }
      if (a.finished) return -1;
      if (b.finished) return 1;
      const progressA = a.completedLaps + a.lapProgress;
      const progressB = b.completedLaps + b.lapProgress;
      return progressB - progressA;
    })
    .map((car) => ({
      id: car.id,
      name: car.name,
      progress: car.completedLaps + car.lapProgress,
      lap: car.completedLaps,
      lapProgress: car.lapProgress,
      bestLap: car.bestLap,
      lastLap: car.lapTimes.at(-1),
      finished: car.finished,
      isPlayer: car.isPlayer,
    }));
};

const speedToKmh = (speed: number) => Math.round(Math.abs(speed) * 2.4);

export const GameCanvas = ({ onHudUpdate }: GameCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStateRef = useRef<GameState | null>(null);
  const hudUpdateRef = useRef(onHudUpdate);
  const countdownRef = useRef(3);

  useEffect(() => {
    hudUpdateRef.current = onHudUpdate;
  }, [onHudUpdate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const initCars: CarState[] = [
      createCar({
        id: 'player',
        name: 'You',
        color: PLAYER_COLOR,
        isPlayer: true,
      }),
      createCar({
        id: 'falcon',
        name: 'Azure Falcon',
        color: '#2563eb',
        isPlayer: false,
        angle: Math.PI / 2,
        y: TRACK_CENTER.y - (INNER_RADIUS + OUTER_RADIUS) / 2 + 40,
        targetSpeed: 250,
        aggression: 0.72,
      }),
      createCar({
        id: 'crimson',
        name: 'Crimson Bolt',
        color: '#ef4444',
        isPlayer: false,
        y: TRACK_CENTER.y - (INNER_RADIUS + OUTER_RADIUS) / 2 + 80,
        targetSpeed: 235,
        aggression: 0.64,
      }),
      createCar({
        id: 'jade',
        name: 'Jade Phantom',
        color: '#10b981',
        isPlayer: false,
        y: TRACK_CENTER.y - (INNER_RADIUS + OUTER_RADIUS) / 2 + 120,
        targetSpeed: 228,
        aggression: 0.55,
      }),
    ];

    const now = performance.now();

    const gameState: GameState = {
      cars: initCars.map((car, index) => ({
        ...car,
        x: TRACK_CENTER.x + Math.cos(START_LINE_ANGLE + Math.PI / 40 * index) * ((INNER_RADIUS + OUTER_RADIUS) / 2),
        y: TRACK_CENTER.y + Math.sin(START_LINE_ANGLE + Math.PI / 40 * index) * ((INNER_RADIUS + OUTER_RADIUS) / 2),
        angle: Math.PI / 2,
        currentLapStart: now,
        trackAngle: 0,
        angleAccumulator: 0,
      })),
      keys: {},
      countdownStart: now,
      raceStarted: false,
      raceFinished: false,
      winnerId: null,
      lastFrame: now,
      lastHudUpdate: 0,
      raceStartTimestamp: now,
    };

    gameStateRef.current = gameState;

    const handleKeyDown = (event: KeyboardEvent) => {
      gameState.keys[event.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      gameState.keys[event.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let frameId: number;

    const loop = (timestamp: number) => {
      const state = gameStateRef.current;
      if (!ctx || !state) return;

      const deltaMs = timestamp - state.lastFrame;
      const dt = clamp(deltaMs / 1000, 0, 0.032);
      state.lastFrame = timestamp;

      if (!state.raceStarted) {
        const countdownElapsed = (timestamp - state.countdownStart) / 1000;
        const value = Math.max(0, 3 - countdownElapsed);
        const display = value > 0 ? Math.ceil(value) : 0;
        if (display !== countdownRef.current) {
          countdownRef.current = display;
        }

        if (value <= 0) {
          state.raceStarted = true;
          state.raceStartTimestamp = timestamp;
          state.cars.forEach((car) => {
            car.currentLapStart = timestamp;
          });
          countdownRef.current = 0;
        }
      }

      drawTrack(ctx);

      state.cars.forEach((car) => {
        if (car.isPlayer) {
          if (state.raceStarted && !state.raceFinished) {
            updatePlayerCar(car, state.keys, dt);
          } else {
            car.speed *= 0.97;
          }
        } else if (state.raceStarted && !state.raceFinished) {
          updateAICar(car, dt);
        } else {
          car.speed *= 0.94;
        }
      });

      if (!state.raceFinished) {
        state.cars.forEach((car) => {
          advanceCarPosition(car, dt);
          keepCarOnTrack(car);
          updateLapProgress(car, timestamp);
        });
        resolveCollisions(state.cars);
      } else {
        state.cars.forEach((car) => {
          car.speed *= 0.98;
          advanceCarPosition(car, dt);
        });
      }

      state.cars.forEach((car) => drawCar(ctx, car));

      if (!state.raceFinished) {
        const finishedCar = state.cars.find((car) => car.finished && car.completedLaps >= TOTAL_LAPS);
        if (finishedCar) {
          state.raceFinished = true;
          state.winnerId = finishedCar.id;
        }
      }

      const nowMs = timestamp;
      if (nowMs - state.lastHudUpdate > 120) {
        const leaderboard = getLeaderboard(state.cars);
        const player = state.cars.find((car) => car.isPlayer)!;
        const raceTime = state.raceStarted
          ? (state.raceFinished ? (state.cars.find((car) => car.id === state.winnerId)?.lapTimes.reduce((acc, cur) => acc + cur, 0) ?? (nowMs - state.raceStartTimestamp) / 1000) : (nowMs - state.raceStartTimestamp) / 1000)
          : 0;
        const lapTime = state.raceStarted ? (nowMs - player.currentLapStart) / 1000 : 0;

        hudUpdateRef.current({
          speed: speedToKmh(player.speed),
          currentLap: clamp(player.completedLaps + 1, 1, TOTAL_LAPS),
          totalLaps: TOTAL_LAPS,
          lapTime: player.finished ? player.lapTimes.at(-1) ?? lapTime : lapTime,
          bestLap: player.bestLap,
          raceTime,
          statusMessage: state.raceFinished
            ? state.winnerId === 'player'
              ? '🏁 You won the race!'
              : `🏁 ${state.cars.find((car) => car.id === state.winnerId)?.name ?? 'Opponent'} wins`
            : undefined,
          leaderboard,
        });

        state.lastHudUpdate = nowMs;
      }

      if (!state.raceFinished) {
        const countdownOverlay = state.raceStarted ? null : countdownRef.current;
        if (countdownOverlay && countdownOverlay > 0) {
          ctx.save();
          ctx.fillStyle = 'rgba(13, 16, 32, 0.65)';
          ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 180px var(--font-geist-sans, sans-serif)';
          ctx.textAlign = 'center';
          ctx.fillText(String(countdownOverlay), CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 60);
          ctx.restore();
        }
      } else if (state.winnerId) {
        const winnerCar = state.cars.find((car) => car.id === state.winnerId);
        ctx.save();
        ctx.fillStyle = 'rgba(12, 10, 23, 0.6)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 64px var(--font-geist-sans, sans-serif)';
        ctx.textAlign = 'center';
        ctx.fillText('Finish!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 32px var(--font-geist-sans, sans-serif)';
        ctx.fillText(
          state.winnerId === 'player' ? 'You took the victory!' : `${winnerCar?.name ?? 'Opponent'} wins!`,
          CANVAS_WIDTH / 2,
          CANVAS_HEIGHT / 2 + 38,
        );
        ctx.restore();
      }

      frameId = requestAnimationFrame(loop);
    };

    frameId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[1000px]">
      <canvas
        ref={canvasRef}
        className="h-auto w-full rounded-3xl border-4 border-slate-800 shadow-[0_20px_60px_rgba(9,9,16,0.45)]"
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
      />
      <div className="pointer-events-none absolute inset-0 rounded-3xl border border-white/5 shadow-inner shadow-white/5" />
    </div>
  );
};

export default GameCanvas;
