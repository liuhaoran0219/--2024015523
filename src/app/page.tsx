'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

// Game constants
const GRID_SIZE = 20;
const CELL_SIZE = 20;
const INITIAL_SPEED = 150;
const MIN_SPEED = 50;
const SPEED_INCREMENT = 5;

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type Position = { x: number; y: number };
type GameStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'GAME_OVER';

/* ---------- 纯工具：生成食物 ---------- */
function randomFood(snake: Position[]): Position {
  let food: Position;
  do {
    food = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    };
  } while (snake.some((s) => s.x === food.x && s.y === food.y));
  return food;
}

export default function SnakeGame() {
  /* -------------- 状态 -------------- */
  const [snake, setSnake] = useState<Position[]>([{ x: 10, y: 10 }]);
  const [food, setFood] = useState<Position>({ x: 5, y: 5 });
  const [direction, setDirection] = useState<Direction>('RIGHT');
  const [gameStatus, setGameStatus] = useState<GameStatus>('IDLE');
  const [score, setScore] = useState(0);
  const [speed, setSpeed] = useState(INITIAL_SPEED);

  const directionRef = useRef(direction);
  const gameStatusRef = useRef(gameStatus);

  useEffect(() => {
    directionRef.current = direction;
    gameStatusRef.current = gameStatus;
  }, [direction, gameStatus]);

  /* -------------- 初始化 / 重新开始 -------------- */
  const initGame = useCallback(() => {
    const startSnake = [{ x: 10, y: 10 }];
    setSnake(startSnake);
    setDirection('RIGHT');
    directionRef.current = 'RIGHT';
    setScore(0);
    setSpeed(INITIAL_SPEED);
    setFood(randomFood(startSnake));          // ← 第一次生成
    setGameStatus('RUNNING');
    gameStatusRef.current = 'RUNNING';
  }, []);

  /* -------------- 键盘 -------------- */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameStatusRef.current === 'GAME_OVER' && e.key === ' ') {
        initGame();
        return;
      }
      if (e.key === ' ' || e.key === 'Escape') {
        setGameStatus((prev) => {
          const next = prev === 'RUNNING' ? 'PAUSED' : 'RUNNING';
          gameStatusRef.current = next;
          return next;
        });
        return;
      }
      if (gameStatusRef.current !== 'RUNNING') return;

      const keyDir: Record<string, Direction> = {
        arrowup: 'UP',
        arrowdown: 'DOWN',
        arrowleft: 'LEFT',
        arrowright: 'RIGHT',
        w: 'UP',
        s: 'DOWN',
        a: 'LEFT',
        d: 'RIGHT',
      };
      const k = keyDir[e.key.toLowerCase()];
      if (!k) return;
      const opposites: Record<Direction, Direction> = {
        UP: 'DOWN',
        DOWN: 'UP',
        LEFT: 'RIGHT',
        RIGHT: 'LEFT',
      };
      if (directionRef.current !== opposites[k]) {
        setDirection(k);
        directionRef.current = k;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [initGame]);

  /* -------------- 主循环 -------------- */
  useEffect(() => {
    if (gameStatus !== 'RUNNING') return;

    const tick = () => {
      setSnake((prevSnake) => {
        const head = { ...prevSnake[0] };
        switch (directionRef.current) {
          case 'UP': head.y -= 1; break;
          case 'DOWN': head.y += 1; break;
          case 'LEFT': head.x -= 1; break;
          case 'RIGHT': head.x += 1; break;
        }
        // 撞墙 / 撞自己
        if (
          head.x < 0 ||
          head.x >= GRID_SIZE ||
          head.y < 0 ||
          head.y >= GRID_SIZE ||
          prevSnake.some((s) => s.x === head.x && s.y === head.y)
        ) {
          setGameStatus('GAME_OVER');
          gameStatusRef.current = 'GAME_OVER';
          return prevSnake;
        }
        const newSnake = [head, ...prevSnake];
        // 吃到食物
        if (head.x === food.x && head.y === food.y) {
          setScore((prevScore) => {
            const nextScore = prevScore + 10;
            if (nextScore % 50 === 0 && speed > MIN_SPEED) {
              setSpeed((sp) => Math.max(MIN_SPEED, sp - SPEED_INCREMENT));
            }
            return nextScore;
          });
          setFood(randomFood(newSnake));   // ← 唯一重新生成
        } else {
          newSnake.pop();
        }
        return newSnake;
      });
    };

    const id = setInterval(tick, speed);
    return () => clearInterval(id);
  }, [gameStatus, speed, food]);   // 注意这里已经没有 generateFood 了

  /* -------------- 触屏 / 移动端按钮 -------------- */
  // 以下代码与闪动无关，保持原样
  const handleSwipe = useCallback(
    (startX: number, startY: number, endX: number, endY: number) => {
      if (gameStatus !== 'RUNNING') return;
      const dx = endX - startX;
      const dy = endY - startY;
      if (Math.abs(dx) > Math.abs(dy)) {
        dx > 0 && directionRef.current !== 'LEFT'
          ? (() => { setDirection('RIGHT'); directionRef.current = 'RIGHT'; })()
          : dx < 0 && directionRef.current !== 'RIGHT'
          ? (() => { setDirection('LEFT'); directionRef.current = 'LEFT'; })()
          : null;
      } else {
        dy > 0 && directionRef.current !== 'UP'
          ? (() => { setDirection('DOWN'); directionRef.current = 'DOWN'; })()
          : dy < 0 && directionRef.current !== 'DOWN'
          ? (() => { setDirection('UP'); directionRef.current = 'UP'; })()
          : null;
      }
    },
    [gameStatus]
  );

  useEffect(() => {
    let sx = 0;
    let sy = 0;
    const onStart = (e: TouchEvent) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; };
    const onEnd = (e: TouchEvent) => handleSwipe(sx, sy, e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    window.addEventListener('touchstart', onStart);
    window.addEventListener('touchend', onEnd);
    return () => { window.removeEventListener('touchstart', onStart); window.removeEventListener('touchend', onEnd); };
  }, [handleSwipe]);

  /* -------------- UI -------------- */
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col items-center">
        <div className="w-full flex justify-between items-center mb-4">
          <div className="text-xl font-bold">Score: <span className="text-green-400">{score}</span></div>
          <div className="text-lg">Speed: <span className="text-yellow-400">{Math.round((INITIAL_SPEED - speed + MIN_SPEED) / SPEED_INCREMENT)}</span></div>
        </div>

        <div
          className="relative bg-gray-800 border-4 border-gray-700 rounded-lg shadow-xl overflow-hidden"
          style={{ width: GRID_SIZE * CELL_SIZE, height: GRID_SIZE * CELL_SIZE }}
        >
          {snake.map((s, i) => (
            <div
              key={i}
              className={`absolute transition-all duration-100 ease-linear ${i === 0 ? 'bg-green-500 rounded-sm' : 'bg-green-400'}`}
              style={{ width: CELL_SIZE - 1, height: CELL_SIZE - 1, left: s.x * CELL_SIZE, top: s.y * CELL_SIZE }}
            />
          ))}
          <div
            className="absolute bg-red-500 rounded-full animate-pulse"
            style={{ width: CELL_SIZE - 2, height: CELL_SIZE - 2, left: food.x * CELL_SIZE + 1, top: food.y * CELL_SIZE + 1 }}
          />
        </div>

        {/* 下方按钮/提示 与源码相同，省略 */}
        {gameStatus === 'GAME_OVER' && (
          <div className="mb-4 text-center">
            <div className="text-2xl font-bold text-red-500 mb-2">Game Over!</div>
            <button onClick={initGame} className="px-6 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-semibold transition-colors">Play Again</button>
          </div>
        )}
        {gameStatus === 'IDLE' && (
          <div className="mb-4 text-center">
            <div className="text-xl font-bold mb-4">Snake Game</div>
            <button onClick={initGame} className="px-6 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-semibold transition-colors">Start Game</button>
          </div>
        )}
        {gameStatus === 'PAUSED' && (
          <div className="mb-4 text-center">
            <div className="text-xl font-bold text-yellow-400 mb-4">Game Paused</div>
            <button onClick={() => setGameStatus('RUNNING')} className="px-6 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-semibold transition-colors">Resume</button>
          </div>
        )}

        <div className="mt-6 text-sm text-gray-400 text-center">
          <p>Use arrow keys or WASD to control the snake</p>
          <p>Press SPACE to pause/resume, ESC to restart</p>
        </div>
      </div>
    </div>
  );
}