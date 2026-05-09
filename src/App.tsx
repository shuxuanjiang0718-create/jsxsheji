import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [gameStarted, setGameStarted] = useState(false);
  const [gameMode, setGameMode] = useState<'normal' | 'entertainment'>('normal');
  const [selectedShip, setSelectedShip] = useState<'xuanxuan' | 'jsx' | 'sty' | 'cysxaq'>('xuanxuan');

  const startGameFn = (mode: 'normal' | 'entertainment') => {
    setGameMode(mode);
    setGameStarted(true);
  };

  const returnToMenu = () => {
    setGameStarted(false);
    setGameOver(false);
    setScore(0);
  };

  const resetGame = () => {
    setGameOver(false);
    setScore(0);
    setGameStarted(true);
  };

  useEffect(() => {
    if (!gameStarted || gameOver) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let lastTime = performance.now();
    let fireTimer = 0;
    const BASE_FIRE_RATE = gameMode === 'entertainment' ? 50 : 200; // ms between shots
    let spawnTimer = 0;
    let SPAWN_RATE = gameMode === 'entertainment' ? 400 : 800; // ms between enemy spawns
    const MIN_SPAWN_RATE = gameMode === 'entertainment' ? 100 : 350;

    // Set canvas dimensions
    const resizeCanvas = () => {
      if (canvasRef.current && containerRef.current) {
        canvasRef.current.width = containerRef.current.clientWidth;
        canvasRef.current.height = containerRef.current.clientHeight;
      }
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Input state
    const keys = { w: false, a: false, s: false, d: false, space: false, shift: false, q: false, e: false, mouseDown: false };
    const mouse = { x: canvas.width / 2, y: canvas.height / 2 };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W') keys.w = true;
      if (e.key === 'a' || e.key === 'A') keys.a = true;
      if (e.key === 's' || e.key === 'S') keys.s = true;
      if (e.key === 'd' || e.key === 'D') keys.d = true;
      if (e.key === ' ' || e.code === 'Space') keys.space = true;
      if (e.key === 'Shift') keys.shift = true;
      if (e.key === 'q' || e.key === 'Q') keys.q = true;
      if (e.key === 'e' || e.key === 'E') keys.e = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W') keys.w = false;
      if (e.key === 'a' || e.key === 'A') keys.a = false;
      if (e.key === 's' || e.key === 'S') keys.s = false;
      if (e.key === 'd' || e.key === 'D') keys.d = false;
      if (e.key === ' ' || e.code === 'Space') keys.space = false;
      if (e.key === 'Shift') keys.shift = false;
      if (e.key === 'q' || e.key === 'Q') keys.q = false;
      if (e.key === 'e' || e.key === 'E') keys.e = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const handleMouseDown = (e: MouseEvent) => { keys.mouseDown = true; };
    const handleMouseUp = (e: MouseEvent) => { keys.mouseDown = false; };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    // Game Entities
    const player = {
      x: canvas.width / 2,
      y: canvas.height / 2,
      radius: 15,
      speed: 300, // pixels per second
      color: '#3b82f6', // blue-500
    };

    type Bullet = { x: number; y: number; vx: number; vy: number; radius: number; color: string; speed: number; damage?: number; source?: 'player' | 'clone' };
    const bullets: Bullet[] = [];

    type EnemyType = 'chaser' | 'sine' | 'shooter' | 'dasher' | 'boss';
    type Enemy = { 
       x: number; y: number; radius: number; speed: number; 
       color: string; hp: number; maxHp: number; type: EnemyType; 
       timeAlive: number; fireTimer: number; state?: string; stateTimer?: number; 
       targetX?: number; targetY?: number; dashCount?: number; lockedAngle?: number; dashOffset?: number; lastEmp?: number; lastHitTimer?: number; lastHitSource?: 'player' | 'clone'; freezeTimer?: number;
    };
    const enemies: Enemy[] = [];

    type Particle = { x: number; y: number; vx: number; vy: number; radius: number; color: string; alpha: number; life: number };
    const particles: Particle[] = [];

    type PowerUpType = 'rapid' | 'shield' | 'spread';
    type PowerUp = { x: number; y: number; radius: number; color: string; type: PowerUpType; life: number; };
    const powerUps: PowerUp[] = [];

    type EnemyBullet = { x: number; y: number; vx: number; vy: number; radius: number; color: string; };
    const enemyBullets: EnemyBullet[] = [];

    let rapidFireTimer = 0;
    let shieldTimer = 0;
    let spreadTimer = 0;

    let playerExp = 0;
    const MAX_EXP = selectedShip === 'sty' ? 60 : selectedShip === 'cysxaq' ? 100 : 120;
    let stealthTimer = 0;
    let skillCooldownTimer = 0;
    let laserEnhanceTimer = 0;
    
    let playerHp = 100;
    const PLAYER_MAX_HP = 100;
    let hitInvincibilityTimer = 0;
    let screenShake = 0;

    type Clone = {
      x: number;
      y: number;
      radius: number;
      hp: number;
      timeAlive: number;
      fireTimer: number;
      lockedAngle?: number;
    };
    const clones: Clone[] = [];

    let dashCooldown = 0;
    let isDashing = false;
    let prevMouseDown = false;

    // EMP state for xuanxuan
    let empActive = false;
    let empRadius = 0;
    let empOrigin = { x: 0, y: 0 };
    let empCount = 0;

    // Sty State
    type StyBomb = { x: number; y: number; vx: number; vy: number; speed: number; };
    const styBombs: StyBomb[] = [];
    type StyPortal = { x: number; y: number; };
    const styPortals: StyPortal[] = [];
    type StyDelayedBomb = { x: number; y: number; timer: number; };
    const styDelayedBombs: StyDelayedBomb[] = [];
    let styHuntTimer = 0;
    let styTeleportTimer = 0;
    type StyPathLine = { x1: number; y1: number; x2: number; y2: number; timer: number; maxTimer: number; };
    const styPathLines: StyPathLine[] = [];

    // cysxaq State
    let cysxaqMode: 'close' | 'open' = 'close'; 
    let cysxaqRadius = 20; // internal distance variable (from center to ship)
    let cysxaqAngle = 0;
    
    let cysxaqUltPhase: 'none' | 'catch' | 'sweep' | 'collide' = 'none';
    let cysxaqUltTimer = 0;
    let cysxaqUltY = 0; // The sweep Y coordinate
    let cysxaqUltDir = 1; // 1 for down, -1 for up
    let cysxaqUltA = { x: 0, y: 0 };
    let cysxaqUltB = { x: 0, y: 0 };
    let postDashInvincibilityTimer = 0;
    let dashTimer = 0;
    let dashDir = { x: 0, y: 0 };
    let DASH_COOLDOWN_MAX = gameMode === 'entertainment' ? 0.3 : 1.5;
    const DASH_DURATION = 0.2;
    let DASH_SPEED = 1800;

    let currentScore = 0;

    const spawnEnemy = () => {
      let radius = 12 + Math.random() * 8;
      let x, y;
      const margin = 150; // Margin from edge where player is considered close
      let side = Math.floor(Math.random() * 4); // 0: top, 1: right, 2: bottom, 3: left

      const allowedSides = [];
      if (player.y > margin) allowedSides.push(0); // Top
      if (player.x < canvas.width - margin) allowedSides.push(1); // Right
      if (player.y < canvas.height - margin) allowedSides.push(2); // Bottom
      if (player.x > margin) allowedSides.push(3); // Left

      if (allowedSides.length > 0) {
        side = allowedSides[Math.floor(Math.random() * allowedSides.length)];
      }

      if (side === 0) {
        x = Math.random() * canvas.width;
        y = -radius;
      } else if (side === 1) {
        x = canvas.width + radius;
        y = Math.random() * canvas.height;
      } else if (side === 2) {
        x = Math.random() * canvas.width;
        y = canvas.height + radius;
      } else {
        x = -radius;
        y = Math.random() * canvas.height;
      }

      const diff = 1 + (currentScore / (gameMode === 'entertainment' ? 1200 : 800));

      const rand = Math.random();
      let type: EnemyType = 'chaser';
      let color = '#eab308'; // yellow-500 for generic chaser
      let speed = (100 + Math.random() * 50) * diff;
      let hp = 1 + Math.floor(diff * 1.5);

      if (gameMode === 'entertainment') {
          type = 'dasher';
          color = '#f97316';
          radius = 15;
          speed = (150 + Math.random() * 100) * diff; // a bit faster / varied
          hp = 3 + Math.floor(diff * 2);
      } else {
        if (currentScore > 500 && Math.random() < 0.05) {
           type = 'boss';
           color = '#e11d48';
           radius = 40;
           hp = 100 + Math.floor(diff * 50);
           speed = 40 * diff;
        } else if (rand > 0.85) {
          type = 'sine';
          color = '#a855f7'; // purple-500
          radius = 16;
          hp = 2 + Math.floor(diff * 1.5);
          speed = 100 * diff;
        } else if (rand > 0.70) {
          type = 'shooter';
          color = '#14b8a6'; // teal-500
          radius = 18;
          speed = (60 + Math.random() * 40) * diff; // Shooters are a bit slower
          hp = 3 + Math.floor(diff * 2);
        } else if (rand > 0.45) {
          type = 'dasher';
          color = '#f97316'; // orange
          radius = 15;
          speed = 150 * diff;
          hp = 4 + Math.floor(diff * 2);
        } else {
          radius = 14;
          hp = 2 + Math.floor(diff * 1.5);
        }
      }

      enemies.push({ x, y, radius, color, speed, hp, maxHp: hp, type, timeAlive: 0, fireTimer: 0 });
    };

    const createExplosion = (x: number, y: number, color: string) => {
      for (let i = 0; i < 8; i++) {
        const speed = Math.random() * 150 + 50;
        const angle = Math.random() * Math.PI * 2;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: Math.random() * 3 + 1,
          color,
          alpha: 1,
          life: Math.random() * 0.5 + 0.2 // seconds
        });
      }
    };

    const gameLoop = (time: number) => {
      let dt = (time - lastTime) / 1000; // Delta time in seconds
      if (dt > 0.1) dt = 0.1; // Cap dt to prevent huge leaps
      lastTime = time;
      
      const mouseJustPressed = keys.mouseDown && !prevMouseDown;
      
      let currentFrameInvincibility = hitInvincibilityTimer;

      const difficulty = 1 + (currentScore / (gameMode === 'entertainment' ? 1200 : 800)); // Increases faster slightly in normal

      // Player gets stronger
      player.speed = 300 + (difficulty - 1) * 40;
      DASH_COOLDOWN_MAX = gameMode === 'entertainment' ? Math.max(0.1, 0.5 - (difficulty - 1) * 0.1) : Math.max(0.5, 1.5 - (difficulty - 1) * 0.3);
      DASH_SPEED = 1800 + (difficulty - 1) * 400;

      // Update Player
      let dx = 0;
      let dy = 0;
      if (keys.w) dy -= 1;
      if (keys.s) dy += 1;
      if (keys.a) dx -= 1;
      if (keys.d) dx += 1;

      // Normalize diagonal movement
      if (dx !== 0 && dy !== 0) {
        const length = Math.sqrt(dx * dx + dy * dy);
        dx /= length;
        dy /= length;
      }

      if (dashCooldown > 0) dashCooldown -= dt;

      if (keys.space && dashCooldown <= 0 && selectedShip === 'xuanxuan' && !isDashing && (dx !== 0 || dy !== 0)) {
        isDashing = true;
        dashTimer = DASH_DURATION;
        dashCooldown = DASH_COOLDOWN_MAX;
        dashDir = { x: dx, y: dy };
      } else if (keys.space && dashCooldown <= 0 && selectedShip === 'jsx') {
        laserEnhanceTimer = 4.0;
        dashCooldown = gameMode === 'entertainment' ? 2.0 : 6.0;
      } else if (keys.space && dashCooldown <= 0 && selectedShip === 'sty') {
        styPortals.push({ x: player.x, y: player.y });
        styDelayedBombs.push({ x: player.x, y: player.y, timer: 1.0 });
        dashCooldown = gameMode === 'entertainment' ? 1.0 : 2.0; // Reduced cooldown
      } else if (keys.space && dashCooldown <= 0 && selectedShip === 'cysxaq') {
        cysxaqMode = cysxaqMode === 'close' ? 'open' : 'close';
        dashCooldown = 2.0; // Fixed 2 second cooldown
      }


      if (isDashing) {
        dashTimer -= dt;
        player.x += dashDir.x * DASH_SPEED * dt;
        player.y += dashDir.y * DASH_SPEED * dt;
        createExplosion(player.x, player.y, 'rgba(59, 130, 246, 0.5)'); // trailing particles
        if (dashTimer <= 0) {
          isDashing = false;
        }
      } else {
        const currentSpeed = (selectedShip === 'cysxaq' && stealthTimer > 0) ? player.speed * 1.5 : player.speed;
        player.x += dx * currentSpeed * dt;
        player.y += dy * currentSpeed * dt;
        if ((selectedShip === 'xuanxuan' || selectedShip === 'cysxaq') && (dx !== 0 || dy !== 0) && Math.random() < 0.3) {
           particles.push({
             x: player.x,
             y: player.y,
             vx: -dx * 50 + (Math.random() - 0.5) * 50,
             vy: -dy * 50 + (Math.random() - 0.5) * 50,
             life: Math.random() * 0.4 + 0.1,
             color: selectedShip === 'cysxaq' ? (Math.random() < 0.5 ? '#f43f5e' : '#22d3ee') : '#60a5fa',
             radius: 2,
             alpha: 1
           });
        }
      }

      if (postDashInvincibilityTimer > 0) postDashInvincibilityTimer -= dt;
      if (stealthTimer > 0) stealthTimer -= dt;
      if (stealthTimer < 0) stealthTimer = 0;

      for (let i = clones.length - 1; i >= 0; i--) {
          const clone = clones[i];
          clone.timeAlive += dt;
          clone.fireTimer += dt;
          
          let moveX = 0;
          let moveY = 0;
          
          // 1. Avoid enemies (Repulsion) & check damage
          for (const e of enemies) {
             const dist = Math.hypot(clone.x - e.x, clone.y - e.y);
             if (dist < 200) {
                 const force = (200 - dist) / 200;
                 moveX -= ((e.x - clone.x) / dist) * force * 300;
                 moveY -= ((e.y - clone.y) / dist) * force * 300;
             }
             if (dist < clone.radius + e.radius) {
                 clone.hp -= 3 * dt; // Take continuous damage from touching enemies
             }
          }
          
          // 2. Stay somewhat near player to engage enemies they care about
          const distToPlayer = Math.hypot(player.x - clone.x, player.y - clone.y);
          if (distToPlayer > 300) {
             moveX += ((player.x - clone.x) / distToPlayer) * 150;
             moveY += ((player.y - clone.y) / distToPlayer) * 150;
          }
          
          // Wall Repulsion
          const wallMargin = 100;
          if (clone.x < wallMargin) moveX += (wallMargin - clone.x) * 3;
          if (clone.x > canvas.width - wallMargin) moveX -= (clone.x - (canvas.width - wallMargin)) * 3;
          if (clone.y < wallMargin) moveY += (wallMargin - clone.y) * 3;
          if (clone.y > canvas.height - wallMargin) moveY -= (clone.y - (canvas.height - wallMargin)) * 3;

          // 3. Dodge enemy bullets
          for (const b of enemyBullets) {
             const dist = Math.hypot(clone.x - b.x, clone.y - b.y);
             if (dist < 150) {
                 const force = (150 - dist) / 150;
                 // Dodge perpendicularly if we can, or just away
                 moveX -= ((b.x - clone.x) / dist) * force * 500;
                 moveY -= ((b.y - clone.y) / dist) * force * 500;
             }
          }

          // Dynamic Wandering to look alive and actively evade
          moveX += Math.cos(clone.timeAlive * 4 + i) * 200;
          moveY += Math.sin(clone.timeAlive * 3.3 + i * 2) * 200;

          // Limit speed
          const speed = Math.hypot(moveX, moveY);
          const maxSpeed = 350;
          if (speed > maxSpeed) {
              moveX = (moveX / speed) * maxSpeed;
              moveY = (moveY / speed) * maxSpeed;
          }

          clone.x += moveX * dt;
          clone.y += moveY * dt;

          // Keep in bounds
          clone.x = Math.max(clone.radius, Math.min(canvas.width - clone.radius, clone.x));
          clone.y = Math.max(clone.radius, Math.min(canvas.height - clone.radius, clone.y));
          
          let nearest = null;
          let minDist = Infinity;
          for (const e of enemies) {
              const d = Math.hypot(clone.x - e.x, clone.y - e.y);
              if (d < minDist) { minDist = d; nearest = e; }
          }
          if (nearest) {
              clone.lockedAngle = Math.atan2(nearest.y - clone.y, nearest.x - clone.x);
          } else {
              clone.lockedAngle = undefined;
          }

          if (selectedShip === 'jsx') {
              if (nearest && clone.lockedAngle !== undefined) {
                  const laserMaxDist = 450;
                  const laserWidth = 5;
                  const laserDamagePerSec = 5;
                  for (const e of enemies) {
                      const x1 = clone.x + Math.cos(clone.lockedAngle) * clone.radius;
                      const y1 = clone.y + Math.sin(clone.lockedAngle) * clone.radius;
                      const x2 = clone.x + Math.cos(clone.lockedAngle) * laserMaxDist;
                      const y2 = clone.y + Math.sin(clone.lockedAngle) * laserMaxDist;

                      const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
                      let t = ((e.x - x1) * (x2 - x1) + (e.y - y1) * (y2 - y1)) / l2;
                      t = Math.max(0, Math.min(1, t));
                      const projX = x1 + t * (x2 - x1);
                      const projY = y1 + t * (y2 - y1);
                      const distToLaser = Math.hypot(e.x - projX, e.y - projY);
                      
                      if (distToLaser < laserWidth / 2 + e.radius) {
                          e.hp -= laserDamagePerSec * dt;
                      }
                  }
              }
          } else {
              if (clone.fireTimer > 0.3) {
                  clone.fireTimer = 0;
                  if (nearest && clone.lockedAngle !== undefined) {
                      const a = clone.lockedAngle + (Math.random() - 0.5) * 0.2;
                      bullets.push({
                          x: clone.x + Math.cos(a) * clone.radius * 1.5,
                          y: clone.y + Math.sin(a) * clone.radius * 1.5,
                          vx: Math.cos(a) * 1000, vy: Math.sin(a) * 1000, radius: 4, color: '#a78bfa', damage: 0.8, speed: 1000
                      });
                  }
              }
          }

          if (clone.timeAlive > 10) clone.hp = 0; // Clones die after 10s
          if (clone.hp <= 0) {
              createExplosion(clone.x, clone.y, '#c084fc');
              clones.splice(i, 1);
          }
      }

      // Keep player inside canvas
      player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
      player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));

      // Update XP
      // Skill 2: Ultimate
      if (keys.shift) {
          if ((gameMode !== 'entertainment' && playerExp >= MAX_EXP) || (gameMode === 'entertainment' && skillCooldownTimer <= 0)) {
              if (selectedShip === 'xuanxuan') {
                  empActive = true;
                  empRadius = 0;
                  empOrigin = { x: player.x, y: player.y };
                  empCount++;
              } else if (selectedShip === 'jsx') {
                  clones.push({ x: player.x - 20, y: player.y, radius: player.radius, hp: 5, timeAlive: 0, fireTimer: 0 });
                  clones.push({ x: player.x + 20, y: player.y, radius: player.radius, hp: 5, timeAlive: 0, fireTimer: 0 });
              } else if (selectedShip === 'sty') {
                  styHuntTimer = 5.0;
                  styTeleportTimer = 0;
                  if (styPortals.length === 0) styPortals.push({x: player.x, y: player.y});
              } else if (selectedShip === 'cysxaq') {
                  cysxaqUltPhase = 'catch';
                  cysxaqUltTimer = 0.3; // Catch takes 0.3s
                  cysxaqUltA = { x: 0, y: player.y };
                  cysxaqUltB = { x: canvas.width, y: player.y };
              }

              if (gameMode !== 'entertainment') {
                  playerExp = 0;
              } else {
                  skillCooldownTimer = 10;
              }
              keys.shift = false;
          }
      }

      const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);

      if (rapidFireTimer > 0) rapidFireTimer -= dt;
      if (shieldTimer > 0) shieldTimer -= dt;
      if (spreadTimer > 0) spreadTimer -= dt;
      if (skillCooldownTimer > 0) skillCooldownTimer -= dt;
      if (hitInvincibilityTimer > 0) hitInvincibilityTimer -= dt;
      
      let actualFireRate = Math.max(gameMode === 'entertainment' ? 20 : 60, BASE_FIRE_RATE - (difficulty - 1) * (gameMode === 'entertainment' ? 10 : 45)); // Player shoots faster over time
      if (selectedShip === 'xuanxuan') {
          actualFireRate = actualFireRate * 0.7; // Moderate fire rate buff (slower than before)
      }
      const currentFireRate = rapidFireTimer > 0 ? actualFireRate / 1.5 : actualFireRate;

      // Auto Fire
      fireTimer += dt * 1000;
      if (laserEnhanceTimer > 0) laserEnhanceTimer -= dt;

      if (selectedShip === 'sty') {
          // Manual fire logic
          if (mouseJustPressed && !isDashing) {
              if (styBombs.length > 0) {
                  // Detonate active bombs
                  for (let i = styBombs.length - 1; i >= 0; i--) {
                      const bomb = styBombs[i];
                      const dx = bomb.x - player.x;
                      const dy = bomb.y - player.y;
                      const dist = Math.hypot(dx, dy);
                      for (let k = 0; k < dist; k += 10) {
                          particles.push({
                              x: player.x + (dx/dist)*k + (Math.random()-0.5)*10,
                              y: player.y + (dy/dist)*k + (Math.random()-0.5)*10,
                              vx: (Math.random()-0.5)*5, vy: (Math.random()-0.5)*5, life: 0.3, color: '#0ea5e9', radius: 3, alpha: 1
                          });
                      }
                      
                      createExplosion(player.x, player.y, '#0ea5e9'); // Visual portal at origin
                      createExplosion(bomb.x, bomb.y, '#0ea5e9'); // Visual portal at dest
                      
                      player.x = bomb.x;
                      player.y = bomb.y;
                      postDashInvincibilityTimer = 0.3; // brief invincibility
                      
                      for (const e of enemies) {
                          if (Math.hypot(e.x - bomb.x, e.y - bomb.y) < 150) { // Increased exploding radius
                              e.hp -= 20; // high damage
                              e.lastHitTimer = 0;
                              e.lastHitSource = 'player';
                          }
                      }
                  }
                  styBombs.length = 0;
              } else if (fireTimer >= (currentFireRate * 2)) {
                  fireTimer = 0;
                  const dx = mouse.x - player.x;
                  const dy = mouse.y - player.y;
                  const dist = Math.hypot(dx, dy);
                  if (dist > 0) {
                      styBombs.push({
                          x: player.x,
                          y: player.y,
                          vx: dx / dist,
                          vy: dy / dist,
                          speed: 350 // Slow speed
                      });
                  }
              }
          }
      } else if (selectedShip === 'jsx') {
          if (!isDashing) {
              const laserMaxDist = 700; 
              const laserWidth = laserEnhanceTimer > 0 ? 20 : 10;
              const laserDamagePerSec = laserEnhanceTimer > 0 ? 25 : 6; // Further reduced damage

              for (const e of enemies) {
                  const x1 = player.x + Math.cos(angle) * player.radius;
                  const y1 = player.y + Math.sin(angle) * player.radius;
                  const x2 = player.x + Math.cos(angle) * laserMaxDist;
                  const y2 = player.y + Math.sin(angle) * laserMaxDist;

                  const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
                  let t = ((e.x - x1) * (x2 - x1) + (e.y - y1) * (y2 - y1)) / l2;
                  t = Math.max(0, Math.min(1, t));
                  const projX = x1 + t * (x2 - x1);
                  const projY = y1 + t * (y2 - y1);
                  const dist = Math.hypot(e.x - projX, e.y - projY);
                  
                  if (dist < laserWidth / 2 + e.radius) {
                      e.hp -= laserDamagePerSec * dt;
                      if (e.hp <= 0 && e.lastHitTimer !== 0) {
                          e.lastHitTimer = 0;
                      }
                  }
              }
          }
      } else if (selectedShip === 'cysxaq') {
          const targetR = cysxaqMode === 'close' ? 20 : 90;
          cysxaqRadius += (targetR - cysxaqRadius) * 10 * dt;
          const rotSpeed = cysxaqMode === 'close' ? 0.8 : 2.5;
          cysxaqAngle += rotSpeed * Math.PI * dt;

          if (cysxaqUltPhase === 'none') {
              const rateMult = cysxaqMode === 'close' ? 1.2 : 0.4;
              if (fireTimer >= currentFireRate * rateMult && !isDashing) {
                  fireTimer = 0;
                  const speed = 2000;
                  if (cysxaqMode === 'close') {
                      bullets.push({
                          x: player.x + Math.cos(cysxaqAngle)*cysxaqRadius,
                          y: player.y + Math.sin(cysxaqAngle)*cysxaqRadius,
                          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                          radius: 5, color: '#22d3ee', speed, damage: 3.0
                      });
                      bullets.push({
                          x: player.x + Math.cos(cysxaqAngle+Math.PI)*cysxaqRadius,
                          y: player.y + Math.sin(cysxaqAngle+Math.PI)*cysxaqRadius,
                          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                          radius: 5, color: '#f43f5e', speed, damage: 3.0
                      });
                  } else {
                      const angA = cysxaqAngle;
                      const angB = cysxaqAngle + Math.PI;
                      bullets.push({
                          x: player.x + Math.cos(angA)*cysxaqRadius, y: player.y + Math.sin(angA)*cysxaqRadius,
                          vx: Math.cos(angA) * speed, vy: Math.sin(angA) * speed,
                          radius: 6, color: '#22d3ee', speed, damage: 4.0
                      });
                      bullets.push({
                          x: player.x + Math.cos(angB)*cysxaqRadius, y: player.y + Math.sin(angB)*cysxaqRadius,
                          vx: Math.cos(angB) * speed, vy: Math.sin(angB) * speed,
                          radius: 6, color: '#f43f5e', speed, damage: 4.0
                      });
                      
                      // Also deal damage on the connection line
                      for (const e of enemies) {
                          const p1 = {x: player.x + Math.cos(angA)*cysxaqRadius, y: player.y + Math.sin(angA)*cysxaqRadius};
                          const p2 = {x: player.x + Math.cos(angB)*cysxaqRadius, y: player.y + Math.sin(angB)*cysxaqRadius};
                          const l2 = (p2.x - p1.x)*(p2.x - p1.x) + (p2.y - p1.y)*(p2.y - p1.y);
                          if (l2 > 0) {
                              let t = ((e.x - p1.x)*(p2.x - p1.x) + (e.y - p1.y)*(p2.y - p1.y)) / l2;
                              t = Math.max(0, Math.min(1, t));
                              const projX = p1.x + t*(p2.x - p1.x);
                              const projY = p1.y + t*(p2.y - p1.y);
                              if (Math.hypot(e.x - projX, e.y - projY) < 10 + e.radius) {
                                  e.hp -= 400 * dt;
                                  if (e.hp <= 0 && e.lastHitTimer !== 0) e.lastHitTimer = 0;
                              }
                          }
                      }
                  }
              }
          } else {
              if (cysxaqUltPhase === 'catch') {
                  cysxaqUltTimer -= dt;
                  if (cysxaqUltTimer <= 0) {
                      cysxaqUltPhase = 'sweep';
                      cysxaqUltDir = player.y > canvas.height / 2 ? -1 : 1; 
                      cysxaqUltA = { x: 0, y: player.y };
                      cysxaqUltB = { x: canvas.width, y: player.y };
                  } else {
                      const t = 1 - (cysxaqUltTimer / 0.3);
                      cysxaqUltA = { x: (player.x) * (1-t), y: player.y };
                      cysxaqUltB = { x: player.x + (canvas.width - player.x) * t, y: player.y };
                  }
              } else if (cysxaqUltPhase === 'sweep') {
                  const sweepSpeed = 800;
                  cysxaqUltA.y += cysxaqUltDir * sweepSpeed * dt;
                  cysxaqUltB.y += cysxaqUltDir * sweepSpeed * dt;
                  
                  // Damage everything between
                  for (const e of enemies) {
                      const minY = Math.min(cysxaqUltA.y, cysxaqUltA.y - cysxaqUltDir * sweepSpeed * dt);
                      const maxY = Math.max(cysxaqUltA.y, cysxaqUltA.y - cysxaqUltDir * sweepSpeed * dt);
                      if (e.y >= minY - e.radius - 20 && e.y <= maxY + e.radius + 20) {
                          e.hp -= 1000 * dt;
                          e.lastHitTimer = 0;
                          if (Math.random() < 0.2) createExplosion(e.x, e.y, '#f43f5e');
                      }
                  }
                  
                  if (cysxaqUltA.y < 0 || cysxaqUltA.y > canvas.height) {
                      cysxaqUltPhase = 'collide';
                  }
              } else if (cysxaqUltPhase === 'collide') {
                  const speed = 3000;
                  const dxA = (canvas.width/2) - cysxaqUltA.x;
                  const dyA = (canvas.height/2) - cysxaqUltA.y;
                  const distA = Math.hypot(dxA, dyA);
                  
                  const dxB = (canvas.width/2) - cysxaqUltB.x;
                  const dyB = (canvas.height/2) - cysxaqUltB.y;
                  const distB = Math.hypot(dxB, dyB);
                  
                  if (distA < 20 || distB < 20) {
                      for (const e of enemies) {
                           if (Math.hypot(e.x - canvas.width/2, e.y - canvas.height/2) < 300) {
                               e.hp -= 2000;
                               e.lastHitTimer = 0;
                           }
                      }
                      createExplosion(canvas.width/2, canvas.height/2, '#f43f5e');
                      createExplosion(canvas.width/2, canvas.height/2, '#22d3ee');
                      for(let i=0; i<30; i++) {
                         particles.push({
                           x: canvas.width/2, y: canvas.height/2,
                           vx: (Math.random()-0.5)*800, vy: (Math.random()-0.5)*800,
                           life: 1.5, radius: 4, alpha: 1, color: Math.random() > 0.5 ? '#f43f5e' : '#22d3ee'
                         });
                      }
                      cysxaqUltPhase = 'none';
                  } else {
                      cysxaqUltA.x += (dxA/distA) * speed * dt;
                      cysxaqUltA.y += (dyA/distA) * speed * dt;
                      cysxaqUltB.x += (dxB/distB) * speed * dt;
                      cysxaqUltB.y += (dyB/distB) * speed * dt;
                  }
              }
          }
      } else {
          if (fireTimer >= currentFireRate && !isDashing) {
            fireTimer = 0;
            const speed = 1000;

            const shoot = (ang: number) => {
                bullets.push({
                  x: player.x + Math.cos(ang) * player.radius,
                  y: player.y + Math.sin(ang) * player.radius,
                  vx: Math.cos(ang) * speed,
                  vy: Math.sin(ang) * speed,
                  radius: 4,
                  color: rapidFireTimer > 0 ? '#f97316' : (spreadTimer > 0 ? '#10b981' : '#fbbf24'),
                  speed,
                  damage: 1.5 // Lower damage
                });
            };
            
            shoot(angle);
            if (spreadTimer > 0) {
                shoot(angle - 0.2);
                shoot(angle + 0.2);
            }
          }
      }

      // Spawn Enemies
      spawnTimer += dt * 1000;
      if (spawnTimer >= SPAWN_RATE) {
        spawnTimer = 0;
        spawnEnemy();
        // Increase difficulty slightly
        if (SPAWN_RATE > MIN_SPAWN_RATE) SPAWN_RATE -= 10;
      }

      // Update Bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Remove off-screen bullets
        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
          bullets.splice(i, 1);
        }
      }

      // Update Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        p.alpha = Math.max(0, p.life * 2); // Fade out

        if (p.life <= 0) {
          particles.splice(i, 1);
        }
      }

      // Update Enemy Bullets
      for (let i = enemyBullets.length - 1; i >= 0; i--) {
        const b = enemyBullets[i];
        let ebSpeedMult = 1;
        if (styHuntTimer > 0) ebSpeedMult = 0.15; // Bullet speed slow down

        b.x += b.vx * ebSpeedMult * dt;
        b.y += b.vy * ebSpeedMult * dt;

        if (b.x < 0 || b.x > canvas.width || b.y < 0 || b.y > canvas.height) {
          enemyBullets.splice(i, 1);
          continue;
        }

        const distToPlayer = Math.sqrt(Math.pow(player.x - b.x, 2) + Math.pow(player.y - b.y, 2));

        let hitClone = false;
        for (let j = clones.length - 1; j >= 0; j--) {
            const clone = clones[j];
            const dist = Math.hypot(clone.x - b.x, clone.y - b.y);
            if (dist < clone.radius + b.radius) {
                clone.hp--;
                if (clone.hp <= 0) {
                    createExplosion(clone.x, clone.y, '#c084fc');
                    clones.splice(j, 1);
                }
                hitClone = true;
                break;
            }
        }
        if (hitClone) {
            enemyBullets.splice(i, 1);
            continue;
        }

        if (isDashing || hitInvincibilityTimer > 0 || postDashInvincibilityTimer > 0 || (selectedShip === 'cysxaq' && cysxaqUltPhase !== 'none')) {
           // Invulnerable
        } else if (shieldTimer <= 0 && distToPlayer - player.radius - b.radius < 0) {
          if (playerExp >= MAX_EXP) {
            playerExp = 0;
            createExplosion(player.x, player.y, '#10b981'); // Green pulse
            enemyBullets.splice(i, 1);
            continue;
          } else {
            playerHp -= 20;
            hitInvincibilityTimer = 0.5;
            screenShake = 1.0;
            createExplosion(player.x, player.y, '#ef4444'); // Damage explosion
            const bAngle = Math.atan2(b.vy, b.vx);
            player.x += Math.cos(bAngle) * 60;
            player.y += Math.sin(bAngle) * 60;
            enemyBullets.splice(i, 1);
            if (playerHp <= 0) {
                setScore(Math.floor(currentScore));
                setGameOver(true);
                return;
            }
            continue;
          }
        } else if (shieldTimer > 0 && distToPlayer - (player.radius + 8) - b.radius < 0) {
          // Hit shield
          enemyBullets.splice(i, 1);
          shieldTimer = 0; // Shield breaks instantly
        }
      }

      // Update PowerUps
      for (let i = powerUps.length - 1; i >= 0; i--) {
        const p = powerUps[i];
        p.life -= dt;
        if (p.life <= 0) {
          powerUps.splice(i, 1);
          continue;
        }
        
        // Auto-magnetism
        const distToPlayer = Math.sqrt(Math.pow(player.x - p.x, 2) + Math.pow(player.y - p.y, 2));
        if (distToPlayer < 500) { // Magnetism radius
           p.x += ((player.x - p.x) / distToPlayer) * 800 * dt;
           p.y += ((player.y - p.y) / distToPlayer) * 800 * dt;
        }

        if (distToPlayer - player.radius - p.radius < 0) {
          // Collected
          if (p.type === 'rapid') rapidFireTimer = 6;
          if (p.type === 'shield') shieldTimer = 15; // Hold state for 15s (1-hit only)
          if (p.type === 'spread') spreadTimer = 3;
          powerUps.splice(i, 1);
        }
      }

      // Update XP
      // Update Sty Logic
      if (styHuntTimer > 0) {
          const prevHuntTimer = styHuntTimer;
          styHuntTimer -= dt;
          styTeleportTimer -= dt;
          if (styTeleportTimer <= 0) {
              if (styPortals.length > 0) {
                  const p = styPortals[Math.floor(Math.random() * styPortals.length)];
                  const dx = p.x - player.x;
                  const dy = p.y - player.y;
                  const dist = Math.hypot(dx, dy);
                  for (let k = 0; k < dist; k += 15) {
                      particles.push({
                          x: player.x + (dx/dist)*k + (Math.random()-0.5)*15,
                          y: player.y + (dy/dist)*k + (Math.random()-0.5)*15,
                          vx: (Math.random()-0.5)*10, vy: (Math.random()-0.5)*10, life: 0.5, color: '#06b6d4', radius: 4, alpha: 0.8
                      });
                  }
                  
                  // Save path line
                  styPathLines.push({ x1: player.x, y1: player.y, x2: p.x, y2: p.y, timer: 0.5, maxTimer: 0.5 });
                  
                  player.x = p.x;
                  player.y = p.y;
                  createExplosion(player.x, player.y, '#06b6d4'); // cyan teleport
                  
                  // Trigger stronger secondary explosion at anchor
                  for (const e of enemies) {
                      if (Math.hypot(e.x - player.x, e.y - player.y) < 250) { // Bigger than 1 skill radius (150)
                          e.hp -= 50; 
                          e.lastHitTimer = 0;
                          e.lastHitSource = 'player';
                      }
                  }
                  
                  postDashInvincibilityTimer = 0.3; // Invulnerable after teleport
              }
              styTeleportTimer = 0.2; // teleport every 0.2s
          }
          
          if (styHuntTimer <= 0 && prevHuntTimer > 0) {
              // Ultimate ending: Polygon destruction!
              if (styPortals.length >= 3) {
                  const isPointInPolygon = (point: {x: number, y: number}, polygon: {x: number, y: number}[]) => {
                      let isIn = false;
                      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
                          const xi = polygon[i].x, yi = polygon[i].y;
                          const xj = polygon[j].x, yj = polygon[j].y;
                          const intersect = ((yi > point.y) !== (yj > point.y))
                              && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
                          if (intersect) isIn = !isIn;
                      }
                      return isIn;
                  };
                  for (const e of enemies) {
                      if (isPointInPolygon(e, styPortals)) {
                          e.hp -= 2000; // Devastating blow
                          e.lastHitTimer = 0;
                          e.lastHitSource = 'player';
                          createExplosion(e.x, e.y, '#06b6d4');
                          for (let i = 0; i < 10; i++) {
                              particles.push({
                                  x: e.x + (Math.random()-0.5)*40, y: e.y + (Math.random()-0.5)*40,
                                  vx: (Math.random()-0.5)*200, vy: (Math.random()-0.5)*200, life: 1.0, color: '#22d3ee', radius: 3, alpha: 1
                              });
                          }
                      }
                  }
                  
                  // Empty portals to end it cleanly
                  styPortals.length = 0;
              }
          }
          // Hunt damage
          for (const e of enemies) {
              const d = Math.hypot(e.x - player.x, e.y - player.y);
              if (d < player.radius + e.radius + 30) {
                  e.hp -= 200 * dt; // massive damage per second while touching
                  e.lastHitTimer = 0;
                  e.lastHitSource = 'player';
              }
          }
      }

      // Process Path Lines (Visual Residue & Damage)
      for (let i = styPathLines.length - 1; i >= 0; i--) {
          const line = styPathLines[i];
          line.timer -= dt;
          
          const l2 = (line.x2 - line.x1) * (line.x2 - line.x1) + (line.y2 - line.y1) * (line.y2 - line.y1);
          if (l2 > 0) {
              for (const e of enemies) {
                  let t = ((e.x - line.x1) * (line.x2 - line.x1) + (e.y - line.y1) * (line.y2 - line.y1)) / l2;
                  t = Math.max(0, Math.min(1, t));
                  const projX = line.x1 + t * (line.x2 - line.x1);
                  const projY = line.y1 + t * (line.y2 - line.y1);
                  const dist = Math.hypot(e.x - projX, e.y - projY);
                  
                  if (dist < 15 + e.radius) { // 30 pixel beam width
                      e.hp -= 400 * dt; // Continuous high damage on the line
                      e.lastHitTimer = 0;
                      e.lastHitSource = 'player';
                  }
              }
          }
          
          if (line.timer <= 0) {
              styPathLines.splice(i, 1);
          }
      }

      for (let i = styDelayedBombs.length - 1; i >= 0; i--) {
          const db = styDelayedBombs[i];
          db.timer -= dt;
          if (db.timer <= 0) {
              createExplosion(db.x, db.y, '#f43f5e'); // red explosion
              for (const e of enemies) {
                  if (Math.hypot(e.x - db.x, e.y - db.y) < 250) { // Increased explosion radius
                      e.hp -= 30; // high damage
                      e.lastHitTimer = 0;
                      e.lastHitSource = 'player';
                  }
              }
              styDelayedBombs.splice(i, 1);
          }
      }

      for (let i = styBombs.length - 1; i >= 0; i--) {
          const bomb = styBombs[i];
          bomb.x += bomb.vx * bomb.speed * dt;
          bomb.y += bomb.vy * bomb.speed * dt;
          
          // Check bounds
          if (bomb.x < 0 || bomb.x > canvas.width || bomb.y < 0 || bomb.y > canvas.height) {
              styBombs.splice(i, 1);
              continue;
          }

          particles.push({
             x: bomb.x + (Math.random()-0.5)*10, y: bomb.y + (Math.random()-0.5)*10,
             vx: (Math.random()-0.5)*10,
             vy: (Math.random()-0.5)*10,
             life: 0.2, color: '#0ea5e9',
             radius: 2, alpha: 1
          });
      }

      // Check if any dasher is aiming or dashing to signal other enemies to back away
      let anyDasherAiming = false;
      for (const e of enemies) {
          if (e.type === 'dasher' && (e.state === 'aiming' || e.state === 'dashing')) {
              anyDasherAiming = true;
              break;
          }
      }

      // Update Enemies & Collisions
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0 || isNaN(e.hp)) {
            createExplosion(e.x, e.y, e.color);
            let expMultiplier = 1;
            if (e.lastHitSource === 'clone') expMultiplier = 0.2;

            if (e.type === 'boss') {
                playerExp += 50 * (1 + (difficulty - 1) * 0.5) * expMultiplier;
                currentScore += 50;
            } else {
                playerExp += 10 * (1 + (difficulty - 1) * 0.5) * expMultiplier;
                currentScore += 10;
            }
            if (playerExp > MAX_EXP) playerExp = MAX_EXP;
            
            if (selectedShip === 'xuanxuan' && gameMode !== 'entertainment' && Math.random() < 0.1) {
              const pRand = Math.random();
              const pType = pRand < 0.33 ? 'rapid' : (pRand < 0.66 ? 'shield' : 'spread');
              const color = pType === 'rapid' ? '#f97316' : (pType === 'shield' ? '#38bdf8' : '#10b981');
              powerUps.push({
                x: e.x, y: e.y, radius: 10, color, type: pType, life: 10
              });
            }
            enemies.splice(i, 1);
            continue;
        }

        e.timeAlive += dt;
        if (e.lastHitTimer !== undefined) e.lastHitTimer += dt;
        const trueEx = player.x - e.x;
        const trueEy = player.y - e.y;
        const trueDistToPlayer = Math.sqrt(trueEx * trueEx + trueEy * trueEy);

        let targetPoint = { x: player.x, y: player.y };
        let nearestClone = null;
        let minDistToClone = Infinity;
        for (const clone of clones) {
            const d = Math.hypot(clone.x - e.x, clone.y - e.y);
            if (d < minDistToClone) {
                minDistToClone = d;
                nearestClone = clone;
            }
        }
        if (styHuntTimer > 0) {
            targetPoint = { x: canvas.width / 2, y: canvas.height / 2 };
        } else if (nearestClone && (stealthTimer > 0 || minDistToClone < trueDistToPlayer)) {
            targetPoint = { x: nearestClone.x, y: nearestClone.y };
        } else if (stealthTimer > 0) {
            targetPoint = { x: e.x + Math.cos(e.timeAlive)*10, y: e.y + Math.sin(e.timeAlive)*10 };
        }

        const ex = targetPoint.x - e.x;
        const ey = targetPoint.y - e.y;
        let distToPlayer = Math.sqrt(ex * ex + ey * ey);
        if (distToPlayer === 0) distToPlayer = 0.001; // prevent div by zero
        
        let moveX = 0;
        let moveY = 0;

        if (e.type === 'chaser') {
          // Better pursuit, separation logic
          let sepX = 0, sepY = 0;
          for (let j = 0; j < enemies.length; j++) {
              if (i !== j) {
                  const other = enemies[j];
                  const dx = e.x - other.x;
                  const dy = e.y - other.y;
                  const dist = Math.hypot(dx, dy);
                  if (dist < e.radius + other.radius + 5) {
                      sepX += (dx / dist) * 15;
                      sepY += (dy / dist) * 15;
                  }
              }
          }
          const pSpeedX = (keys.d ? 1 : keys.a ? -1 : 0) * player.speed;
          const pSpeedY = (keys.s ? 1 : keys.w ? -1 : 0) * player.speed;
          
          // Clamp prediction so it doesn't inverse the direction heavily if player moves fast
          const timeToTarget = Math.min(distToPlayer / 300, 1.0);
          const maxPredOffset = distToPlayer * 0.8;
          let pOffsetX = pSpeedX * timeToTarget;
          let pOffsetY = pSpeedY * timeToTarget;
          const pOffsetMag = Math.hypot(pOffsetX, pOffsetY);
          if (pOffsetMag > maxPredOffset) {
              pOffsetX = (pOffsetX / pOffsetMag) * maxPredOffset;
              pOffsetY = (pOffsetY / pOffsetMag) * maxPredOffset;
          }
           
          const predX = ex + pOffsetX;
          const predY = ey + pOffsetY;
          const predDist = Math.hypot(predX, predY);
          
          moveX = (predX / predDist) * e.speed + sepX;
          moveY = (predY / predDist) * e.speed + sepY;
        } else if (e.type === 'sine') {
          const baseMoveX = (ex / distToPlayer) * e.speed;
          const baseMoveY = (ey / distToPlayer) * e.speed;
          const perpX = -baseMoveY;
          const perpY = baseMoveX;
          // Reduced unpredictable movement timing
          const sineValue = Math.sin(e.timeAlive * (3 + difficulty * 0.5) + i) * 1.0; 
          moveX = baseMoveX + perpX * sineValue;
          moveY = baseMoveY + perpY * sineValue;
        } else if (e.type === 'shooter') {
          // Maintain a tactical distance
          const targetDist = 280;
          if (distToPlayer > targetDist + 40) {
            moveX = (ex / distToPlayer) * e.speed;
            moveY = (ey / distToPlayer) * e.speed;
          } else if (distToPlayer < targetDist - 40) {
            moveX = -(ex / distToPlayer) * e.speed;
            moveY = -(ey / distToPlayer) * e.speed;
          } else {
            moveX = -(ey / distToPlayer) * e.speed * 0.5;
            moveY = (ex / distToPlayer) * e.speed * 0.5;
          }
          
          e.fireTimer += dt;
          const shooterFireDelay = Math.max(0.6, 2 - (difficulty - 1) * 0.4);
          const pSpeedX = (keys.d ? 1 : keys.a ? -1 : 0) * player.speed;
          const pSpeedY = (keys.s ? 1 : keys.w ? -1 : 0) * player.speed;
          const bulletSpeed = 250 * difficulty;
          
          let predAngle;
          if (targetPoint.x === player.x && targetPoint.y === player.y) {
              predAngle = Math.atan2(ey, ex);
          } else {
              predAngle = Math.atan2(ey, ex); // Always aim directly
          }
          
          e.lockedAngle = predAngle; // Store for rendering

          if (e.fireTimer >= shooterFireDelay) {
            e.fireTimer = 0;
            
            // Enhance Shooter: shoot a 3-bullet spread
            for (let bOffset = -1; bOffset <= 1; bOffset++) {
                const spreadAngle = predAngle + bOffset * 0.15;
                enemyBullets.push({
                  x: e.x, y: e.y,
                  vx: Math.cos(spreadAngle) * bulletSpeed,
                  vy: Math.sin(spreadAngle) * bulletSpeed,
                  radius: 5,
                  color: '#ef4444'
                });
            }
          }
        } else if (e.type === 'dasher') {
           if (!e.state) { e.state = 'moving'; e.stateTimer = gameMode === 'entertainment' ? Math.random() * 2.0 : 0; e.dashCount = 0; }
           e.stateTimer! += dt;
           
           if (e.state === 'moving') {
               const targetDist = 350;
               if (distToPlayer > targetDist + 50) {
                 moveX = (ex / distToPlayer) * e.speed;
                 moveY = (ey / distToPlayer) * e.speed;
               } else if (distToPlayer < targetDist - 50) {
                 moveX = -(ex / distToPlayer) * e.speed;
                 moveY = -(ey / distToPlayer) * e.speed;
               } else {
                 moveX = -(ey / distToPlayer) * e.speed * 0.5;
                 moveY = (ex / distToPlayer) * e.speed * 0.5;
               }
               
               let nearbyHit = false;
               for (const other of enemies) {
                   if (other !== e && Math.hypot(other.x - e.x, other.y - e.y) < 300 && other.lastHitTimer !== undefined && other.lastHitTimer < 0.5) {
                       nearbyHit = true;
                       break;
                   }
               }
               
               if (e.stateTimer! > 2.5 && (e.lastHitTimer === undefined || e.lastHitTimer > 0.5) && !nearbyHit) { // Faster dash frequency
                   e.state = 'aiming';
                   e.stateTimer = 0;
                   e.dashOffset = 0; // Initialize for initiator
                   // Coordinated attack: trigger other moving dashers to aim
                   let triggered = 0;
                   if (gameMode !== 'entertainment') {
                       for (const other of enemies) {
                           if (other.type === 'dasher' && other !== e && other.state === 'moving' && other.stateTimer! > 1.0 && triggered < 2) {
                               other.state = 'aiming';
                               other.stateTimer = 0;
                               other.dashOffset = (triggered === 0) ? 0.35 : -0.35; // Store angle offset
                               triggered++;
                           }
                       }
                   }
               }
           } else if (e.state === 'aiming') {
               moveX = 0;
               moveY = 0;
               const aimDuration = 0.5;
               
               if (e.stateTimer! < aimDuration - 0.1) {
                   const pSpeedX = (keys.d ? 1 : keys.a ? -1 : 0) * player.speed;
                   const pSpeedY = (keys.s ? 1 : keys.w ? -1 : 0) * player.speed;
                   const offsetAngle = e.dashOffset || 0;
                   const baseAngle = Math.atan2(ey + pSpeedY * 0.3, ex + pSpeedX * 0.3);
                   e.lockedAngle = baseAngle + offsetAngle;
               }

               if (e.stateTimer! > aimDuration) { // Distinct aim duration
                   e.state = 'dashing';
                   e.stateTimer = 0;
                   e.dashCount! += 1;
                   const angle = e.lockedAngle || 0;
                   const dashSpd = 1200 * (1 + (difficulty - 1) * 0.5); // Slower dashes
                   e.targetX = Math.cos(angle) * dashSpd;
                   e.targetY = Math.sin(angle) * dashSpd;
               }
           } else if (e.state === 'dashing') {
               const pAngle = Math.atan2(ey, ex);
               const currentAngle = Math.atan2(e.targetY!, e.targetX!);
               let diff = pAngle - currentAngle;
               while (diff > Math.PI) diff -= 2 * Math.PI;
               while (diff < -Math.PI) diff += 2 * Math.PI;

               // Strengthen the dash homing
               if (Math.abs(diff) > 0.05) {
                   const turn = Math.sign(diff) * 0.1 * dt; // practically no turn rate
                   const newAngle = currentAngle + turn;
                   const speed = Math.hypot(e.targetX!, e.targetY!);
                   e.targetX = Math.cos(newAngle) * speed;
                   e.targetY = Math.sin(newAngle) * speed;
               }

               moveX = e.targetX || 0;
               moveY = e.targetY || 0;
               if (e.stateTimer! > 0.6) {
                   e.state = 'drifting';
                   e.stateTimer = 0;
               }
           } else if (e.state === 'drifting') {
               moveX = (e.targetX || 0) * Math.max(0, 1 - e.stateTimer! * 2.0);
               moveY = (e.targetY || 0) * Math.max(0, 1 - e.stateTimer! * 2.0);
               
               if (Math.random() < 0.4) {
                   particles.push({
                     x: e.x, y: e.y,
                     vx: (Math.random() - 0.5) * 100, vy: (Math.random() - 0.5) * 100,
                     life: 0.4, radius: 2 + Math.random() * 2, color: e.color, alpha: 1
                   });
               }

               if (e.stateTimer! > 0.5) {
                   e.type = 'chaser';
                   e.color = '#10b981';
                   e.state = undefined;
                   e.stateTimer = 0;
               }
           }
        } else if (e.type === 'boss') {
            moveX = (ex / distToPlayer) * (e.speed * 0.5);
            moveY = (ey / distToPlayer) * (e.speed * 0.5);
            e.fireTimer += dt;
            if (e.fireTimer >= 3.5) { // Slower fire rate
                e.fireTimer = 0;
                
                // Buff other enemies
                for (const other of enemies) {
                    if (other !== e && other.hp > 0) {
                        other.speed += 5; // Permanent speed increase
                        if (other.hp < other.maxHp) other.hp++; 
                        // Visual effect
                        createExplosion(other.x, other.y, '#22c55e');
                    }
                }

                for(let a=0; a<Math.PI*2; a+=Math.PI/3) { // 6 bullets instead of 8
                   const angle = a + e.timeAlive;
                   enemyBullets.push({
                      x: e.x, y: e.y,
                      vx: Math.cos(angle) * 120,
                      vy: Math.sin(angle) * 120,
                      radius: 8, color: '#f43f5e'
                   });
                }
            }
        }
        
        // Give player dodge room: non-dashers implicitly back away when dashers are about to strike
        if (anyDasherAiming && e.type !== 'dasher' && trueDistToPlayer < 350) {
            moveX -= (trueEx / trueDistToPlayer) * e.speed * 0.9;
            moveY -= (trueEy / trueDistToPlayer) * e.speed * 0.9;
        }

        if (e.type !== 'dasher' || e.state !== 'dashing') {
            const margin = 30;
            if (e.x < margin && moveX < 0) moveX += (margin - e.x) * 2;
            if (e.x > canvas.width - margin && moveX > 0) moveX -= (e.x - (canvas.width - margin)) * 2;
            if (e.y < margin && moveY < 0) moveY += (margin - e.y) * 2;
            if (e.y > canvas.height - margin && moveY > 0) moveY -= (e.y - (canvas.height - margin)) * 2;
        }

        let speedMultiplier = 1;
        // removed sty hunt slow effect on enemies so they can enter the circle
        if (e.freezeTimer && e.freezeTimer > 0) {
            speedMultiplier *= 0.3; // 70% slow down
            e.freezeTimer -= dt;
            
            // Add some ice particles
            if (Math.random() < 0.1) {
                particles.push({
                   x: e.x + (Math.random()-0.5)*e.radius, y: e.y + (Math.random()-0.5)*e.radius,
                   vx: 0, vy: 0, radius: 2, color: '#22d3ee', alpha: 1, life: 0.2
                });
            }
        }

        e.x += moveX * speedMultiplier * dt;
        e.y += moveY * speedMultiplier * dt;

        // Death bounds
        let isOutOfBounds = e.x < -e.radius || e.x > canvas.width + e.radius || e.y < -e.radius || e.y > canvas.height + e.radius;
        if (e.type === 'dasher' && e.state !== 'moving' && isOutOfBounds) {
            // Dasher dashed off screen
            enemies.splice(i, 1);
            continue;
        }

        const BOUNDARY_KILL = 80;
        if (e.timeAlive > 2 && (e.x < -BOUNDARY_KILL || e.x > canvas.width + BOUNDARY_KILL || e.y < -BOUNDARY_KILL || e.y > canvas.height + BOUNDARY_KILL)) {
            enemies.splice(i, 1);
            continue;
        }

        // Player Collision
        if (isDashing || (selectedShip === 'cysxaq' && cysxaqUltPhase !== 'none')) {
          // Invulnerable, push enemy aside
          if (trueDistToPlayer - player.radius - e.radius < 0) {
             const overlap = (player.radius + e.radius) - trueDistToPlayer;
             if (trueDistToPlayer > 0 && e.type !== 'boss') {
                 e.x += (e.x - player.x) / trueDistToPlayer * overlap;
                 e.y += (e.y - player.y) / trueDistToPlayer * overlap;
                 if (e.type === 'dasher') {
                     screenShake = Math.max(screenShake, 4.0); // Big shake when dodging a dasher
                 }
             }
          }
        } else if (selectedShip === 'sty' && postDashInvincibilityTimer > 0 && trueDistToPlayer - player.radius - e.radius - 20 < 0) {
            // Space attraction device
            e.hp -= 2000; // massive damage
            e.lastHitSource = 'player';
            e.lastHitTimer = 0;
            createExplosion(e.x, e.y, '#06b6d4'); // cyan suck-in effect
        } else if (shieldTimer <= 0 && trueDistToPlayer - player.radius - e.radius < 0) {
          if (playerExp >= MAX_EXP) {
            playerExp = 0;
            createExplosion(player.x, player.y, '#10b981'); // Green pulse
            e.x += (e.x - player.x) / trueDistToPlayer * 50;
            e.y += (e.y - player.y) / trueDistToPlayer * 50;
          } else {
            playerHp = 0;
            screenShake = 3.0; // massive shake on death
            createExplosion(player.x, player.y, '#ef4444'); // Damage explosion
            
            setScore(Math.floor(currentScore));
            setGameOver(true);
            return; // Stop game loop immediately
          }
        } else if (shieldTimer > 0 && trueDistToPlayer - (player.radius + 8) - e.radius < 0) {
           shieldTimer = 0; 
           e.x += (e.x - player.x) / trueDistToPlayer * 50;
           e.y += (e.y - player.y) / trueDistToPlayer * 50;
        }

        // Bullet Collision
        for (let j = bullets.length - 1; j >= 0; j--) {
          const b = bullets[j];
          const bx = b.x - e.x;
          const by = b.y - e.y;
          const distToBullet = Math.sqrt(bx * bx + by * by);

          if (distToBullet - b.radius - e.radius < 0) {
            // Hit!
            bullets.splice(j, 1);
            e.hp -= (b as any).damage || 1;
            if (b.color === '#22d3ee') {
                e.freezeTimer = 2.0; // 2 seconds of slow
            }
            e.lastHitTimer = 0;
            break; // Bullet consumed
          }
        }
      }

      // Enforce boundary after all physics
      player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
      player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));

      // Draw Background
      ctx.fillStyle = '#050B14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      if (screenShake > 0) {
          const sx = (Math.random() - 0.5) * screenShake * 20;
          const sy = (Math.random() - 0.5) * screenShake * 20;
          ctx.translate(sx, sy);
          screenShake = Math.max(0, screenShake - dt * 5);
      }

      // Deep Grid Parallax
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.15)';
      ctx.lineWidth = 1;
      const gridSize = 80;
      const bgOffsetX = (time / 40) % gridSize;
      const bgOffsetY = (time / 50) % gridSize;
      
      ctx.beginPath();
      for(let x = bgOffsetX; x < canvas.width; x += gridSize) {
        for(let y = bgOffsetY; y < canvas.height; y += gridSize) {
           ctx.moveTo(x - 4, y);
           ctx.lineTo(x + 4, y);
           ctx.moveTo(x, y - 4);
           ctx.lineTo(x, y + 4);
        }
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(14, 165, 233, 0.05)';
      ctx.beginPath();
      for(let x = bgOffsetX; x < canvas.width; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
      }
      for(let y = bgOffsetY; y < canvas.height; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
      }
      ctx.stroke();

      const scanlineY = (time / 3) % (canvas.height + 100) - 50;
      const gradient = ctx.createLinearGradient(0, scanlineY - 50, 0, scanlineY + 50);
      gradient.addColorStop(0, 'rgba(14, 165, 233, 0)');
      gradient.addColorStop(0.5, 'rgba(14, 165, 233, 0.1)');
      gradient.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, scanlineY - 50, canvas.width, 100);

      // Update EMP
      if (empActive) {
          empRadius += 1500 * dt;
          if (empRadius > 600) {
             empActive = false;
          } else {
             // EMP Damage
             for (const e of enemies) {
                 const d = Math.hypot(empOrigin.x - e.x, empOrigin.y - e.y);
                 if (d < empRadius && e.lastEmp !== empCount && e.hp > 0) {
                    e.lastEmp = empCount;
                    e.hp -= 10;
                    e.lastHitTimer = 0;
                 }
             }
             // EMP destroy bullets
             for (let i = enemyBullets.length - 1; i >= 0; i--) {
                 const b = enemyBullets[i];
                 const d = Math.hypot(empOrigin.x - b.x, empOrigin.y - b.y);
                 if (d <= empRadius && d >= empRadius - 100) {
                     enemyBullets.splice(i, 1);
                 }
             }
          }
      }

      // Draw EMP
      if (empActive) {
          ctx.beginPath();
          ctx.arc(empOrigin.x, empOrigin.y, empRadius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(16, 185, 129, ${Math.max(0, 1 - empRadius/(canvas.width*1.5))})`;
          ctx.lineWidth = 20;
          ctx.stroke();
      }

      // Draw Sty Portals
      styPortals.forEach(p => {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(time / 1000);
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.strokeStyle = '#06b6d4'; // cyan
          ctx.lineWidth = 4;
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#06b6d4';
          ctx.stroke();
          
          ctx.beginPath();
          ctx.arc(0, 0, 10, -time/500, Math.PI - time/500);
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
      });

      if (styHuntTimer > 0 && styPortals.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(styPortals[0].x, styPortals[0].y);
          for (let i = 1; i < styPortals.length; i++) {
              ctx.lineTo(styPortals[i].x, styPortals[i].y);
          }
          ctx.closePath();
          ctx.strokeStyle = `rgba(6, 182, 212, ${0.5 + Math.sin(time/50)*0.5})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 10]);
          ctx.stroke();
          ctx.fillStyle = 'rgba(6, 182, 212, 0.05)';
          ctx.fill();
          ctx.setLineDash([]);
      }

      // Draw Sty Delayed Bombs
      styDelayedBombs.forEach(b => {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 8 + Math.sin(time/50)*4, 0, Math.PI * 2);
          ctx.fillStyle = '#f43f5e';
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#f43f5e';
          ctx.fill();
          ctx.shadowBlur = 0;
          // Pulse warning
          ctx.beginPath();
          ctx.arc(b.x, b.y, 150, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(244, 63, 94, ${b.timer * 0.1})`;
          ctx.fill();
      });

      // Draw Sty Bombs
      styBombs.forEach(b => {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#0ea5e9';
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#0ea5e9';
          ctx.fill();
          ctx.shadowBlur = 0;
      });

      // Draw Sty Path Lines
      styPathLines.forEach(line => {
          ctx.save();
          const ratio = line.timer / line.maxTimer;
          ctx.beginPath();
          ctx.moveTo(line.x1, line.y1);
          ctx.lineTo(line.x2, line.y2);
          ctx.strokeStyle = `rgba(34, 211, 238, ${ratio})`;
          ctx.lineWidth = 15 * ratio;
          ctx.shadowBlur = 20 * ratio;
          ctx.shadowColor = '#0891b2';
          ctx.lineCap = 'round';
          ctx.stroke();
          
          ctx.beginPath();
          ctx.moveTo(line.x1, line.y1);
          ctx.lineTo(line.x2, line.y2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${ratio * 0.8})`;
          ctx.lineWidth = 4 * ratio;
          ctx.stroke();
          ctx.restore();
      });

      // Draw Sty Hunt Area if active
      if (styHuntTimer > 0) {
          ctx.fillStyle = `rgba(6, 182, 212, ${0.05 + Math.sin(time / 50) * 0.05})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          // Draw a cool grid or vortex effect
          ctx.save();
          ctx.translate(player.x, player.y);
          ctx.rotate(time / 200);
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
              ctx.moveTo(100, 0);
              ctx.lineTo(canvas.width, 0);
              ctx.rotate(Math.PI / 4);
          }
          ctx.strokeStyle = `rgba(6, 182, 212, ${0.2 + Math.sin(time / 100) * 0.1})`;
          ctx.lineWidth = 2;
          ctx.stroke();
          
          ctx.beginPath();
          ctx.arc(0, 0, 100 + Math.sin(time / 50) * 20, 0, Math.PI * 2);
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();

          // Screen border
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 5;
          ctx.strokeRect(0, 0, canvas.width, canvas.height);
      }

      // Draw Particles
      particles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.restore();
      });

      // Draw PowerUps
      powerUps.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = p.life < 3 ? (Math.sin(time/50) > 0 ? 1 : 0.2) : 1;
        ctx.beginPath();
        if (p.type === 'rapid') {
          // Draw square
          ctx.rect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);
        } else if (p.type === 'shield') {
          // Draw diamond
          ctx.rotate(Math.PI / 4);
          ctx.rect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);
        } else if (p.type === 'spread') {
          // Draw triangle
          ctx.moveTo(0, -p.radius);
          ctx.lineTo(p.radius, p.radius);
          ctx.lineTo(-p.radius, p.radius);
          ctx.closePath();
        }
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
        
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (p.type === 'shield') ctx.rotate(-Math.PI / 4);
        ctx.fillText(p.type === 'rapid' ? 'R' : (p.type === 'shield' ? 'S' : 'W'), 0, p.type === 'spread' ? 2 : 0);
        ctx.restore();
      });

      // Draw Enemy Bullets
      enemyBullets.forEach(b => {
        ctx.save();
        ctx.translate(b.x, b.y);
        const bAngle = Math.atan2(b.vy, b.vx);
        ctx.rotate(bAngle);
        ctx.beginPath();
        ctx.moveTo(-b.radius * 2, 0);
        ctx.lineTo(b.radius * 2, 0);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.shadowBlur = 10;
        ctx.shadowColor = b.color;
        ctx.stroke();
        ctx.restore();
      });

      // Draw Enemies
      enemies.forEach(e => {
        const hpRatio = Math.max(0, e.hp / e.maxHp);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.shadowBlur = Math.sin(time / 100 + e.timeAlive * 10) * 10 + 10;
        ctx.shadowColor = e.color;

        if (e.type === 'chaser') {
          // Geometry: Arrow shape
          const eAngle = Math.atan2(player.y - e.y, player.x - e.x);
          ctx.rotate(eAngle);
          ctx.beginPath();
          ctx.moveTo(e.radius * 1.2, 0);
          ctx.lineTo(-e.radius * 0.8, e.radius * 0.8);
          ctx.lineTo(-e.radius * 0.4, 0);
          ctx.lineTo(-e.radius * 0.8, -e.radius * 0.8);
          ctx.closePath();
          ctx.fillStyle = `rgba(239, 68, 68, ${0.1 + 0.3 * hpRatio})`; 
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Engine core
          ctx.beginPath();
          ctx.arc(-e.radius * 0.3, 0, e.radius * 0.25, 0, Math.PI * 2);
          ctx.fillStyle = '#f87171';
          ctx.fill();
        } else if (e.type === 'sine') {
           // Geometry: Expanding/Contracting Diamond
          ctx.rotate(e.timeAlive * 3);
          const pulse = Math.sin(time / 150) * 0.2 + 1;
          const r = e.radius * pulse;
          
          ctx.beginPath();
          for(let j=0; j<4; j++) {
             const angle = (j / 4) * Math.PI * 2;
             if (j===0) ctx.moveTo(Math.cos(angle)*r*1.4, Math.sin(angle)*r*1.4);
             else ctx.lineTo(Math.cos(angle)*r*1.4, Math.sin(angle)*r*1.4);
             
             // Inner star spikes
             const innerAngle = angle + (Math.PI / 4);
             ctx.lineTo(Math.cos(innerAngle)*r*0.5, Math.sin(innerAngle)*r*0.5);
          }
          ctx.closePath();
          ctx.fillStyle = `rgba(168, 85, 247, ${0.1 + 0.3 * hpRatio})`;
          ctx.fill();
          ctx.strokeStyle = '#a855f7';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Center Eye
          ctx.beginPath();
          ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
          ctx.fillStyle = '#d8b4fe';
          ctx.fill();
        } else if (e.type === 'shooter') {
          // Geometry: Hexagon
          const eAngle = e.lockedAngle !== undefined ? e.lockedAngle : Math.atan2(player.y - e.y, player.x - e.x);
          ctx.rotate(eAngle);
          ctx.beginPath();
          for(let j=0; j<6; j++) {
             const a = (j/6) * Math.PI * 2 + (time/500); // constantly rotating shield
             const dist = e.radius * 1.1;
             if(j===0) ctx.moveTo(Math.cos(a)*dist, Math.sin(a)*dist);
             else ctx.lineTo(Math.cos(a)*dist, Math.sin(a)*dist);
          }
          ctx.closePath();
          ctx.fillStyle = `rgba(20, 184, 166, ${0.1 + 0.3 * hpRatio})`;
          ctx.fill();
          ctx.strokeStyle = '#14b8a6';
          ctx.lineWidth = 2;
          ctx.stroke();
          
          // Turret Barrel
          ctx.beginPath();
          ctx.moveTo(e.radius * 0.3, -5);
          ctx.lineTo(e.radius * 1.4, -3);
          ctx.lineTo(e.radius * 1.4, 3);
          ctx.lineTo(e.radius * 0.3, 5);
          ctx.fillStyle = '#ccfbf1';
          ctx.fill();
          ctx.stroke();
        } else if (e.type === 'dasher') {
          // Geometry: Stealth bomber shape
          let eAngle = Math.atan2(player.y - e.y, player.x - e.x);
          if (e.state === 'aiming' && e.stateTimer! >= 0.3) {
              eAngle = e.lockedAngle || eAngle;
          } else if (e.state === 'dashing') {
              eAngle = Math.atan2(e.targetY! || 0, e.targetX! || 1);
          } else if (e.state === 'drifting') {
              const baseAngle = Math.atan2(e.targetY! || 0, e.targetX! || 1);
              eAngle = baseAngle + e.stateTimer! * 15; // Spin out nicely
          }
          ctx.rotate(eAngle);
          
          if (e.state === 'aiming') {
              // Draw targeting laser
              ctx.beginPath();
              ctx.moveTo(e.radius * 1.6, 0);
              ctx.lineTo(2000, 0);
              const aimDuration = 1.0;
              const laserWidth = (e.stateTimer! / aimDuration) * 4;
              ctx.lineWidth = laserWidth;
              ctx.strokeStyle = `rgba(255, 50, 50, ${0.3 + Math.sin(time / 20) * 0.2})`;
              ctx.stroke();
              ctx.lineWidth = 2; // reset
          }

          ctx.beginPath();
          ctx.moveTo(e.radius * 1.6, 0);
          ctx.lineTo(-e.radius * 1.2, e.radius);
          ctx.lineTo(-e.radius * 0.4, 0);
          ctx.lineTo(-e.radius * 1.2, -e.radius);
          ctx.closePath();
          
          // Strobe when aiming
          const isStrobing = e.state === 'aiming' && Math.floor(time / 40) % 2 === 0;
          ctx.fillStyle = isStrobing ? 'rgba(255, 255, 255, 0.9)' : `rgba(249, 115, 22, ${0.1 + 0.4 * hpRatio})`;
          ctx.fill();
          ctx.strokeStyle = isStrobing ? '#fff' : '#f97316';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (e.type === 'boss') {
           // Geometry: Complex Multi-layer Polygon
           ctx.rotate(e.timeAlive * 0.3);
           
           // Outer spikes
           ctx.beginPath();
           for(let j=0; j<12; j++) {
              const a = (j/12) * Math.PI * 2;
              const isLong = j % 2 === 0;
              const r = isLong ? e.radius * 1.3 : e.radius * 0.8;
              const px = Math.cos(a) * r;
              const py = Math.sin(a) * r;
              if (j===0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
           }
           ctx.closePath();
           ctx.fillStyle = `rgba(225, 29, 72, ${0.1 + 0.3 * hpRatio})`;
           ctx.fill();
           ctx.strokeStyle = '#e11d48';
           ctx.lineWidth = 3;
           ctx.stroke();

           // Inner core rotating opposite
           ctx.rotate(-e.timeAlive * 0.6);
           ctx.beginPath();
           ctx.rect(-e.radius * 0.5, -e.radius * 0.5, e.radius, e.radius);
           ctx.fillStyle = '#000';
           ctx.fill();
           ctx.strokeStyle = '#fb7185';
           ctx.stroke();

           // Absolute center
           ctx.beginPath();
           ctx.arc(0, 0, e.radius * 0.25, 0, Math.PI * 2);
           ctx.fillStyle = '#ef4444';
           ctx.fill();
        }
        ctx.restore();

        if (e.hp < e.maxHp && e.hp > 0) {
           ctx.fillStyle = 'rgba(0,0,0,0.5)';
           ctx.fillRect(e.x - e.radius, e.y - e.radius - 14, e.radius * 2, 4);
           ctx.fillStyle = e.color;
           ctx.fillRect(e.x - e.radius, e.y - e.radius - 14, (e.radius * 2) * hpRatio, 4);
        }
      });

      // Draw Bullets
      bullets.forEach(b => {
        ctx.save();
        ctx.translate(b.x, b.y);
        const bAngle = Math.atan2(b.vy, b.vx);
        ctx.rotate(bAngle);
        ctx.beginPath();
        ctx.moveTo(-b.radius * 2, 0);
        ctx.lineTo(b.radius * 2, 0);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.shadowBlur = 10;
        ctx.shadowColor = b.color;
        ctx.stroke();
        ctx.restore();
      });

      // Draw Clones
      for (const clone of clones) {
          ctx.save();
          const cloneAngle = clone.lockedAngle || 0;
          ctx.translate(clone.x, clone.y);
          ctx.rotate(cloneAngle);
          ctx.beginPath();
          if (selectedShip === 'jsx') {
              ctx.moveTo(clone.radius + 12, 0); 
              ctx.lineTo(-clone.radius, clone.radius); 
              ctx.lineTo(-clone.radius * 0.2, 0); 
              ctx.lineTo(-clone.radius, -clone.radius); 
              ctx.lineTo(clone.radius + 12, 0);
          } else {
              ctx.moveTo(clone.radius, 0);
              ctx.lineTo(-clone.radius, clone.radius);
              ctx.lineTo(-clone.radius / 2, 0);
              ctx.lineTo(-clone.radius, -clone.radius);
          }
          ctx.closePath();
          ctx.fillStyle = `rgba(167, 139, 250, ${0.5 + Math.sin(time / 100) * 0.2})`;
          ctx.fill();
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Clone Laser (jsx)
          if (selectedShip === 'jsx' && clone.lockedAngle !== undefined) {
             ctx.beginPath();
             ctx.moveTo(clone.radius + 12, 0);
             ctx.lineTo(450, 0);
             ctx.lineWidth = 3 + Math.random() * 1;
             ctx.strokeStyle = `rgba(167, 139, 250, ${0.5 + Math.sin(time/50)*0.2})`;
             ctx.shadowBlur = 5;
             ctx.shadowColor = '#a78bfa';
             ctx.stroke();

             ctx.beginPath();
             for(let i = clone.radius + 12; i < 450; i += 20) {
                const x = i;
                const y = Math.sin(i / 20 - time / 50) * 3;
                if (i === clone.radius + 12) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
             }
             ctx.lineWidth = 1;
             ctx.strokeStyle = `rgba(196, 181, 253, 0.7)`;
             ctx.stroke();
          }

          ctx.restore();
      }

      // Draw Cysxaq Ultimate Line
      if (selectedShip === 'cysxaq' && cysxaqUltPhase !== 'none') {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cysxaqUltA.x, cysxaqUltA.y);
          ctx.lineTo(cysxaqUltB.x, cysxaqUltB.y);
          ctx.strokeStyle = `rgba(168, 85, 247, ${0.6 + Math.sin(time/20)*0.4})`;
          ctx.lineWidth = cysxaqUltPhase !== 'sweep' ? 4 : 10;
          ctx.shadowBlur = 20;
          ctx.shadowColor = '#a855f7';
          ctx.lineCap = 'round';
          ctx.stroke();
          
          ctx.beginPath();
          ctx.moveTo(cysxaqUltA.x, cysxaqUltA.y);
          ctx.lineTo(cysxaqUltB.x, cysxaqUltB.y);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.8})`;
          ctx.lineWidth = cysxaqUltPhase !== 'sweep' ? 2 : 4;
          ctx.stroke();
          
          // Draw the two spheres at the ends
          const drawUltSphere = (x: number, y: number, color: string) => {
              ctx.beginPath();
              ctx.arc(x, y, 15 + Math.sin(time/30)*5, 0, Math.PI*2);
              ctx.fillStyle = color;
              ctx.shadowBlur = 20;
              ctx.shadowColor = color;
              ctx.fill();
              ctx.beginPath();
              ctx.arc(x, y, 5, 0, Math.PI*2);
              ctx.fillStyle = '#fff';
              ctx.fill();
          };
          drawUltSphere(cysxaqUltA.x, cysxaqUltA.y, '#22d3ee');
          drawUltSphere(cysxaqUltB.x, cysxaqUltB.y, '#f43f5e');
          ctx.restore();
      }

      // Draw Player
      ctx.save();
      // If stealth, set transparency
      if (stealthTimer > 0) ctx.globalAlpha = 0.3;
      ctx.translate(player.x, player.y);

      // Player's EMP / Level / Cooldown Ring
      const expRatio = Math.min(playerExp / MAX_EXP, 1);
      const ringRadius = player.radius + 15 + expRatio * 20;

      if (gameMode === 'entertainment') {
          const cdRatio = Math.max(0, skillCooldownTimer / 10);
          const rRadius = player.radius + 15;
          ctx.beginPath();
          ctx.arc(0, 0, rRadius, -Math.PI / 2, -Math.PI / 2 + (1 - cdRatio) * Math.PI * 2);
          ctx.strokeStyle = cdRatio === 0 ? `rgba(16, 185, 129, ${0.4 + Math.sin(time / 100) * 0.3})` : `rgba(16, 185, 129, 0.4)`;
          ctx.lineWidth = 3;
          ctx.stroke();
      } else if (playerExp > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
        
        if (expRatio === 1) {
            ctx.strokeStyle = `rgba(16, 185, 129, ${0.4 + Math.sin(time / 100) * 0.3})`;
            ctx.lineWidth = 4;
            ctx.fillStyle = `rgba(16, 185, 129, ${0.1 + Math.sin(time / 200) * 0.05})`;
            ctx.fill();
        } else {
            ctx.strokeStyle = `rgba(16, 185, 129, ${0.2 + expRatio * 0.5})`;
            ctx.lineWidth = 2 + expRatio * 3;
        }

        ctx.shadowBlur = 10;
        ctx.shadowColor = '#10b981';
        ctx.stroke();

        if (expRatio === 1) {
           ctx.beginPath();
           // Draw a neat hexagon shield effect rotating
           ctx.save();
           ctx.rotate(time / 500);
           for (let i = 0; i < 6; i++) {
               const a = (i / 6) * Math.PI * 2;
               const px = Math.cos(a) * (ringRadius + 8 + Math.sin(time/200)*2);
               const py = Math.sin(a) * (ringRadius + 8 + Math.sin(time/200)*2);
               if (i === 0) ctx.moveTo(px, py);
               else ctx.lineTo(px, py);
           }
           ctx.closePath();
           ctx.restore();
           ctx.strokeStyle = 'rgba(16, 185, 129, 0.8)';
           ctx.lineWidth = 2;
           ctx.stroke();
        } else {
           ctx.setLineDash([10, 15]);
           ctx.beginPath();
           ctx.arc(0, 0, ringRadius + 5, -time/1000, Math.PI * 2 - time/1000);
           ctx.strokeStyle = `rgba(16, 185, 129, ${0.5 * expRatio})`;
           ctx.lineWidth = 2;
           ctx.stroke();
           ctx.setLineDash([]);
        }
        ctx.shadowBlur = 0;
      }

      if (selectedShip === 'cysxaq') {
          // do not rotate context, twin ships rotate themselves
      } else {
          ctx.rotate(angle);
      }

      // Hover and tilt logic
      const isInvinc = isDashing || postDashInvincibilityTimer > 0;
      if (isInvinc) {
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#60a5fa';
      }

      // Sci-Fi ship
      ctx.beginPath();
      if (selectedShip === 'jsx') {
          ctx.moveTo(player.radius + 12, 0); // long sharp nose
          ctx.lineTo(-player.radius, player.radius); // back right wing
          ctx.lineTo(-player.radius * 0.2, 0); // shallow cut
          ctx.lineTo(-player.radius, -player.radius); // back left wing
          ctx.lineTo(player.radius + 12, 0);
          
          // side details
          ctx.moveTo(player.radius - 4, 0);
          ctx.lineTo(-player.radius * 0.5, player.radius * 0.6);
          ctx.lineTo(-player.radius * 0.5, -player.radius * 0.6);
          ctx.lineTo(player.radius - 4, 0);
      } else if (selectedShip === 'sty') {
          // A sleek, sci-fi ring-like ship (Teleporter theme)
          const baseR = player.radius + 4;
          ctx.arc(0, 0, baseR, -Math.PI/3, Math.PI/3, true); 
          ctx.lineTo(-baseR*0.8, baseR*0.8);
          ctx.lineTo(baseR*1.2, 0);
          ctx.lineTo(-baseR*0.8, -baseR*0.8);
      } else if (selectedShip === 'cysxaq') {
          // Handled separately below, don't closepath immediately
      } else {
          // Xuanxuan - Cooler design (Aggressive Fighter)
          ctx.moveTo(player.radius + 15, 0); // small extended nose
          ctx.lineTo(player.radius * 0.3, player.radius * 0.3); // inner structure
          ctx.lineTo(-player.radius * 0.2, player.radius + 2); // swept wings
          ctx.lineTo(-player.radius, player.radius - 4); // outer wing
          ctx.lineTo(-player.radius * 0.6, 0); // rear engine bay
          ctx.lineTo(-player.radius, -player.radius + 4); // outer wing
          ctx.lineTo(-player.radius * 0.2, -player.radius - 2); // swept wings
          ctx.lineTo(player.radius * 0.3, -player.radius * 0.3); // inner structure
      }
      if (selectedShip !== 'cysxaq') ctx.closePath();
      
      // Pulse color during post dash invincibility or hit
      if (selectedShip === 'cysxaq' && cysxaqUltPhase === 'none') {
          // Cysxaq has two bodies
          const drawStar = (color: string, border: string, offsetX: number, offsetY: number, rotation: number) => {
              ctx.save();
              ctx.translate(offsetX, offsetY);
              ctx.rotate(rotation);
              ctx.beginPath();
              // A cool star-fighter shape
              ctx.moveTo(12, 0);
              ctx.lineTo(-8, 8);
              ctx.lineTo(-4, 0);
              ctx.lineTo(-8, -8);
              ctx.closePath();
              
              if (hitInvincibilityTimer > 0) {
                 ctx.fillStyle = `rgba(239, 68, 68, ${0.4 + Math.sin(time / 30) * 0.4})`;
                 ctx.strokeStyle = '#ef4444';
              } else {
                 ctx.fillStyle = color;
                 ctx.strokeStyle = border;
              }
              ctx.lineWidth = 2;
              ctx.fill();
              ctx.stroke();
              ctx.restore();
          };

          // Draw connecting line
          ctx.beginPath();
          ctx.moveTo(Math.cos(cysxaqAngle)*cysxaqRadius, Math.sin(cysxaqAngle)*cysxaqRadius);
          ctx.lineTo(Math.cos(cysxaqAngle + Math.PI)*cysxaqRadius, Math.sin(cysxaqAngle + Math.PI)*cysxaqRadius);
          ctx.strokeStyle = `rgba(168, 85, 247, ${0.5 + Math.sin(time/50)*0.5})`;
          ctx.lineWidth = cysxaqMode === 'open' ? 4 : 1; 
          ctx.stroke();

          // Draw the two stars
          drawStar('rgba(34, 211, 238, 0.4)', '#22d3ee', Math.cos(cysxaqAngle)*cysxaqRadius, Math.sin(cysxaqAngle)*cysxaqRadius, cysxaqAngle);
          drawStar('rgba(244, 63, 94, 0.4)', '#f43f5e', Math.cos(cysxaqAngle + Math.PI)*cysxaqRadius, Math.sin(cysxaqAngle + Math.PI)*cysxaqRadius, cysxaqAngle + Math.PI);
      } else if (selectedShip !== 'cysxaq') {
          if (hitInvincibilityTimer > 0) {
             ctx.fillStyle = `rgba(239, 68, 68, ${0.4 + Math.sin(time / 30) * 0.4})`;
             ctx.strokeStyle = '#ef4444';
          } else if (postDashInvincibilityTimer > 0) {
             ctx.fillStyle = `rgba(147, 197, 253, ${0.4 + Math.sin(time / 50) * 0.3})`;
             ctx.strokeStyle = '#93c5fd';
          } else {
             if (selectedShip === 'jsx') {
                 ctx.fillStyle = 'rgba(248, 113, 113, 0.4)'; // Red-ish for jsx
                 ctx.strokeStyle = '#fca5a5';
             } else if (selectedShip === 'sty') {
                 ctx.fillStyle = `rgba(6, 182, 212, 0.4)`; // Cyan for sty
                 ctx.strokeStyle = '#22d3ee';
             } else {
                 ctx.fillStyle = 'rgba(59, 130, 246, 0.4)'; // Blue for xuanxuan
                 ctx.strokeStyle = '#93c5fd';
             }
          }
      }
      
      if (selectedShip !== 'cysxaq') {
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.stroke();
      }
      ctx.shadowBlur = 0;

      if (selectedShip !== 'cysxaq') {
          // Speed Core inside the ship
          ctx.beginPath();
          ctx.arc(-2, 0, 3, 0, Math.PI * 2);
          if (selectedShip === 'sty') {
              ctx.fillStyle = dashCooldown > 0 ? '#4b5563' : '#22d3ee';
              ctx.shadowBlur = dashCooldown <= 0 ? 10 : 0;
              ctx.shadowColor = '#22d3ee';
          } else {
              ctx.fillStyle = dashCooldown > 0 ? '#4b5563' : '#60a5fa';
          }
          ctx.fill();
          ctx.shadowBlur = 0;
          if (dashCooldown <= 0) {
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#60a5fa';
            ctx.fill();
            ctx.shadowBlur = 0;
          }

          // Engine glow
          ctx.beginPath();
          ctx.arc(-player.radius/2 - 2, 0, 4, 0, Math.PI * 2);
          ctx.fillStyle = rapidFireTimer > 0 ? '#f97316' : '#60a5fa';
          ctx.fill();
          ctx.shadowBlur = 10;
          ctx.shadowColor = rapidFireTimer > 0 ? '#f97316' : '#60a5fa';
          ctx.fill();
          ctx.shadowBlur = 0;
      }

      // Draw Shield
      if (shieldTimer > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 12, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8'; // light blue
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.5 + Math.sin(time / 100) * 0.2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // Draw UI on Canvas
      // Dash Cooldown
      if (dashCooldown > 0) {
          const cdRatio = 1 - (dashCooldown / DASH_COOLDOWN_MAX);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.fillRect(player.x - 20, player.y + 25, 40, 4);
          ctx.fillStyle = '#60a5fa';
          ctx.fillRect(player.x - 20, player.y + 25, 40 * cdRatio, 4);
      }
      
      ctx.restore(); // Player restore
      
      if (selectedShip === 'jsx' && !isDashing) {
          ctx.save();
          const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
          ctx.translate(player.x, player.y);
          ctx.rotate(angle);
          
          // Main beam
          ctx.beginPath();
          ctx.moveTo(player.radius, 0);
          ctx.lineTo(700, 0);
          ctx.lineWidth = laserEnhanceTimer > 0 ? 25 + Math.sin(time/30) * 2 : 8 + Math.sin(time/40) * 1;
          ctx.strokeStyle = laserEnhanceTimer > 0 ? `rgba(248, 113, 113, ${0.8 + Math.sin(time/50)*0.1})` : `rgba(167, 139, 250, ${0.7 + Math.sin(time/50)*0.1})`; // Purple normal laser
          ctx.shadowBlur = 20;
          ctx.shadowColor = laserEnhanceTimer > 0 ? '#f87171' : '#c084fc';
          ctx.stroke();

          // Intense core
          ctx.beginPath();
          ctx.moveTo(player.radius, 0);
          ctx.lineTo(700, 0);
          ctx.lineWidth = laserEnhanceTimer > 0 ? 10 : 3;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.stroke();

          // High frequency electric wrapping effect
          ctx.beginPath();
          for(let i = player.radius; i < 700; i += 10) {
             const x = i;
             const y = Math.sin(i / (laserEnhanceTimer > 0 ? 20 : 10) - time / 30) * (laserEnhanceTimer > 0 ? 15 : 8) * (Math.random() * 0.5 + 0.5);
             if (i === player.radius) ctx.moveTo(x, y);
             else ctx.lineTo(x, y);
          }
          ctx.lineWidth = laserEnhanceTimer > 0 ? 4 : 2;
          ctx.strokeStyle = laserEnhanceTimer > 0 ? `rgba(253, 224, 71, ${0.8 + Math.random() * 0.2})` : `rgba(216, 180, 254, ${0.8 + Math.random() * 0.2})`; // Light purple logic
          ctx.stroke();

          ctx.beginPath();
          for(let i = player.radius; i < 700; i += 15) {
             const x = i;
             const y = Math.cos(i / (laserEnhanceTimer > 0 ? 30 : 15) + time / 20) * (laserEnhanceTimer > 0 ? 20 : 10) * (Math.random() * 0.5 + 0.5);
             if (i === player.radius) ctx.moveTo(x, y);
             else ctx.lineTo(x, y);
          }
          ctx.lineWidth = laserEnhanceTimer > 0 ? 3 : 1;
          ctx.strokeStyle = laserEnhanceTimer > 0 ? `rgba(251, 146, 60, ${0.8 + Math.random() * 0.2})` : `rgba(233, 213, 255, ${0.7 + Math.random() * 0.3})`;
          ctx.stroke();

          ctx.restore();
      }

      ctx.restore(); // Screen shake restore

      // Handle UI Updates via DOM
      const uiDashBtn = document.getElementById('ui-dash-btn');
      const uiDashFill = document.getElementById('ui-dash-fill');
      const uiEmpBtn = document.getElementById('ui-emp-btn');
      const uiEmpFill = document.getElementById('ui-emp-fill');
      const uiScoreDisplay = document.getElementById('ui-score-display');
      const uiScoreMobile = document.getElementById('ui-score-mobile');
      const uiHpFill = document.getElementById('ui-hp-fill');

      if (uiScoreDisplay) uiScoreDisplay.innerText = Math.floor(currentScore).toString().padStart(5, '0');
      if (uiScoreMobile) uiScoreMobile.innerText = Math.floor(currentScore).toString();
      
      if (uiHpFill) {
          const hpRatio = Math.max(0, playerHp / PLAYER_MAX_HP);
          uiHpFill.style.width = `${hpRatio * 100}%`;
          if (hpRatio < 0.3) {
              uiHpFill.className = "h-full bg-red-500 rounded-full transition-all duration-300";
          } else if (hpRatio < 0.6) {
              uiHpFill.className = "h-full bg-yellow-500 rounded-full transition-all duration-300";
          } else {
              uiHpFill.className = "h-full bg-emerald-500 rounded-full transition-all duration-300";
          }
      }
      
      const updateKeyUI = (id: string, isActive: boolean) => {
        const el = document.getElementById(id);
        if (el) {
          if (isActive) {
            el.style.borderColor = '#3b82f6';
            el.style.backgroundColor = 'rgba(59,130,246,0.2)';
            el.style.color = '#60a5fa';
            el.style.boxShadow = 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06), 0 0 10px rgba(59,130,246,0.5)';
          } else {
            el.style.borderColor = '#404040'; // border-neutral-700
            el.style.backgroundColor = '#262626'; // bg-neutral-800
            el.style.color = '#a3a3a3'; // text-neutral-400
            el.style.boxShadow = 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.5)';
          }
        }
      };
      
      updateKeyUI('ui-key-w', keys.w);
      updateKeyUI('ui-key-a', keys.a);
      updateKeyUI('ui-key-s', keys.s);
      updateKeyUI('ui-key-d', keys.d);

      if (uiDashBtn && uiDashFill) {
          if (dashCooldown > 0) {
              const cdRatio = dashCooldown / DASH_COOLDOWN_MAX;
              uiDashFill.style.width = `${(1 - cdRatio) * 100}%`;
              uiDashBtn.className = "relative z-0 w-full h-10 border border-neutral-700 rounded-lg flex items-center justify-center font-bold text-neutral-500 overflow-hidden transition-all duration-100";
              uiDashFill.className = "absolute left-0 top-0 bottom-0 bg-neutral-800 -z-10";
          } else {
              uiDashFill.style.width = '100%';
              uiDashBtn.className = "relative z-0 w-full h-10 border border-blue-500 rounded-lg flex items-center justify-center font-bold text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.5)] overflow-hidden transition-all duration-300";
              uiDashFill.className = "absolute left-0 top-0 bottom-0 bg-blue-500/20 -z-10";
          }
      }
      if (uiEmpBtn && uiEmpFill) {
          if (gameMode === 'entertainment') {
              if (skillCooldownTimer <= 0) {
                  uiEmpFill.style.width = '100%';
                  uiEmpBtn.className = "relative z-0 w-full h-10 border border-emerald-500 rounded-lg flex items-center justify-center font-bold text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.5)] animate-pulse transition-all duration-300";
              } else {
                  const cdRatio = skillCooldownTimer / 10;
                  uiEmpFill.style.width = `${(1 - cdRatio) * 100}%`;
                  uiEmpBtn.className = "relative z-0 w-full h-10 border border-neutral-700 rounded-lg flex items-center justify-center font-bold text-neutral-400 transition-all duration-100";
              }
          } else {
              if (playerExp >= MAX_EXP) {
                  uiEmpFill.style.width = '100%';
                  uiEmpBtn.className = "relative z-0 w-full h-10 border border-emerald-500 rounded-lg flex items-center justify-center font-bold text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.5)] animate-pulse transition-all duration-300";
              } else {
                  uiEmpFill.style.width = `${(playerExp / MAX_EXP) * 100}%`;
                  uiEmpBtn.className = "relative z-0 w-full h-10 border border-neutral-700 rounded-lg flex items-center justify-center font-bold text-neutral-400 transition-all duration-100";
              }
          }
      }

      prevMouseDown = keys.mouseDown;

      animationFrameId = requestAnimationFrame(gameLoop);
    };

    animationFrameId = requestAnimationFrame(gameLoop);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      cancelAnimationFrame(animationFrameId);
    };
  }, [gameStarted, gameOver, gameMode, selectedShip]);

  if (!isUnlocked) {
    return (
      <div className="w-screen h-screen bg-neutral-950 text-white font-sans flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center bg-neutral-900 border border-neutral-800 p-8 rounded-3xl shadow-2xl space-y-6 w-full max-w-sm">
          <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center border border-emerald-500/20">
             <div className="w-8 h-8 rounded-full bg-emerald-500/40 animate-pulse"></div>
          </div>
          <h1 className="text-2xl font-black tracking-widest uppercase">系统验证</h1>
          <input
            type="password"
            placeholder="输入授权识别码"
            className="bg-neutral-950 border border-neutral-700 w-full px-4 py-3 rounded-lg text-center tracking-widest focus:outline-none focus:border-emerald-500 transition-colors"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (passwordInput === 'jsx0718') setIsUnlocked(true);
                else setPasswordInput('');
              }
            }}
          />
          <button
            className="w-full py-3 bg-emerald-500 text-black font-bold uppercase tracking-widest rounded-lg hover:bg-emerald-400 transition-colors"
            onClick={() => {
              if (passwordInput === 'jsx0718') setIsUnlocked(true);
              else setPasswordInput('');
            }}
          >
            接入网络
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen bg-neutral-950 text-white font-sans overflow-hidden flex items-center justify-center p-6">
      <div className="grid grid-cols-1 md:grid-cols-12 grid-rows-6 w-full h-full max-w-7xl max-h-[900px] gap-4">
        
        {/* Main Game Viewport */}
        <div 
          ref={containerRef}
          className="col-span-1 md:col-span-12 lg:col-span-9 row-span-4 lg:row-span-5 bg-neutral-900 rounded-3xl border border-neutral-800 relative overflow-hidden flex items-center justify-center shadow-2xl"
        >
          <canvas
            ref={canvasRef}
            className="block cursor-crosshair bg-black"
          />
          
          {/* Start/Game Over Overlay */}
          {(!gameStarted || gameOver) && (
            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-10">
              {!gameStarted ? (
                <>
                  <h2 className="text-4xl md:text-6xl font-black mb-4 text-emerald-500 uppercase tracking-tighter">星际清道夫</h2>
                  <p className="text-xl md:text-2xl text-neutral-400 mb-8">在无尽的机械狂潮中生存下去。</p>
                  <div className="flex flex-col gap-4">
                    <div className="flex gap-4 justify-center items-center mb-4">
                      <button
                        onClick={() => setSelectedShip('xuanxuan')}
                        className={`px-4 py-2 rounded-lg border-2 font-bold transition-all ${selectedShip === 'xuanxuan' ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400' : 'border-neutral-700 text-neutral-500 hover:border-neutral-500'}`}
                      >
                        小头轩轩
                      </button>
                      <button
                        onClick={() => setSelectedShip('jsx')}
                        className={`px-4 py-2 rounded-lg border-2 font-bold transition-all ${selectedShip === 'jsx' ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400' : 'border-neutral-700 text-neutral-500 hover:border-neutral-500'}`}
                      >
                        jsx
                      </button>
                      <button
                        onClick={() => setSelectedShip('sty')}
                        className={`px-4 py-2 rounded-lg border-2 font-bold transition-all ${selectedShip === 'sty' ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400' : 'border-neutral-700 text-neutral-500 hover:border-neutral-500'}`}
                      >
                        sty
                      </button>
                      <button
                        onClick={() => setSelectedShip('cysxaq')}
                        className={`px-4 py-2 rounded-lg border-2 font-bold transition-all ${selectedShip === 'cysxaq' ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400' : 'border-neutral-700 text-neutral-500 hover:border-neutral-500'}`}
                      >
                        cysxaq
                      </button>
                    </div>
                    <button
                      onClick={() => startGameFn('normal')}
                      className="w-48 py-3 bg-emerald-500 text-black font-bold rounded-full hover:bg-emerald-400 transition-colors uppercase tracking-widest text-sm"
                    >
                      启动正常模式
                    </button>
                    <button
                      onClick={() => startGameFn('entertainment')}
                      className="w-48 py-3 bg-orange-500 text-black font-bold rounded-full hover:bg-orange-400 transition-colors uppercase tracking-widest text-sm"
                    >
                      娱乐模式(冲锋)
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-4xl md:text-6xl font-black mb-4 text-red-500 uppercase tracking-tighter">机体损毁</h2>
                  <p className="text-xl md:text-2xl text-neutral-400 mb-8">最终得分: {score}</p>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <button
                      onClick={resetGame}
                      className="px-8 py-3 bg-white text-black font-bold rounded-full hover:bg-neutral-200 transition-colors uppercase tracking-widest text-sm"
                    >
                      重新开始
                    </button>
                    <button
                      onClick={returnToMenu}
                      className="px-8 py-3 bg-neutral-700 text-white font-bold rounded-full hover:bg-neutral-600 transition-colors uppercase tracking-widest text-sm"
                    >
                      返回主界面
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar - Stats */}
        <div className="hidden lg:flex col-span-3 row-span-2 bg-neutral-900 rounded-3xl border border-neutral-800 p-6 flex-col justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-neutral-500 font-bold">当前得分</span>
            <div id="ui-score-display" className="text-4xl xl:text-5xl font-mono font-bold text-emerald-400 mt-2">{score.toString().padStart(5, '0')}</div>
          </div>
          <div className="h-1 bg-neutral-800 rounded-full mt-4">
            <div id="ui-hp-fill" className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: '100%' }}></div>
          </div>
        </div>

        {/* Right Sidebar - Controls */}
        <div className="hidden lg:block col-span-3 row-span-3 bg-neutral-900 rounded-3xl border border-neutral-800 p-6">
          <span className="text-[10px] uppercase tracking-widest text-neutral-500 font-bold mb-4 block">控制图谱</span>
          <div className="flex flex-col items-center">
            <div className="grid grid-cols-3 gap-1 w-fit mb-4 text-sm">
              <div id="ui-key-w" className="col-start-2 w-10 h-10 border border-neutral-700 bg-neutral-800 shadow-inner rounded-lg flex items-center justify-center font-bold text-neutral-400 transition-all duration-75">W</div>
              <div id="ui-key-a" className="row-start-2 col-start-1 w-10 h-10 border border-neutral-700 bg-neutral-800 shadow-inner rounded-lg flex items-center justify-center font-bold text-neutral-400 transition-all duration-75">A</div>
              <div id="ui-key-s" className="row-start-2 col-start-2 w-10 h-10 border border-neutral-700 bg-neutral-800 shadow-inner rounded-lg flex items-center justify-center font-bold text-neutral-400 transition-all duration-75">S</div>
              <div id="ui-key-d" className="row-start-2 col-start-3 w-10 h-10 border border-neutral-700 bg-neutral-800 shadow-inner rounded-lg flex items-center justify-center font-bold text-neutral-400 transition-all duration-75">D</div>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full text-sm">
              <div id="ui-dash-btn" className="relative z-0 w-full h-10 border border-neutral-700 rounded-lg flex items-center justify-center font-bold text-neutral-400 overflow-hidden">
                <div id="ui-dash-fill" className="absolute left-0 top-0 bottom-0 bg-neutral-800 -z-10"></div>
                <span>Space - {selectedShip === 'jsx' ? '强化武器' : selectedShip === 'sty' ? '空间锚点' : selectedShip === 'cysxaq' ? '极性开合' : '闪避'}</span>
              </div>
              <div id="ui-emp-btn" className="relative z-0 w-full h-10 border border-neutral-700 rounded-lg flex items-center justify-center font-bold text-neutral-400 overflow-hidden transition-all duration-300">
                <div id="ui-emp-fill" className="absolute left-0 top-0 bottom-0 bg-emerald-500/20 -z-10" style={{ width: '0%' }}></div>
                <span className="text-xs text-center leading-tight">
                  {selectedShip === 'jsx' ? <>Shift-召唤分身</> : selectedShip === 'sty' ? <>Shift-跃迁冲刺</> : selectedShip === 'cysxaq' ? <>Shift-二星坍缩</> : <>Shift-核爆</>}
                </span>
              </div>
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border border-neutral-400 flex items-center justify-center shrink-0">
                <div className="w-1 h-1 rounded-full bg-neutral-400"></div>
              </div>
              <span className="text-xs text-neutral-400 italic">{selectedShip === 'sty' ? '鼠标键瞄准并手动射击' : selectedShip === 'cysxaq' ? 'Space切换射向/防御范围' : '鼠标瞄准 / 自动射击'}</span>
            </div>
            {gameMode === 'normal' && (
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center shrink-0">
                  <div className="w-1 h-1 rounded-full bg-emerald-400"></div>
                </div>
                <span className="text-xs text-neutral-400 italic">
                  {selectedShip === 'jsx' ? '能量满后按Shift召唤分身' : selectedShip === 'sty' ? '能量满后按Shift开启杀戮时刻' : selectedShip === 'cysxaq' ? '能量满后按Shift释放二星坍缩' : '能量满后按Shift释放核爆'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Panel - Mission Log */}
        <div className="hidden md:flex col-span-12 row-span-1 bg-neutral-900 rounded-3xl border border-neutral-800 px-6 lg:px-8 py-4 items-center justify-between">
          <div className="flex items-center gap-6 lg:gap-8">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase text-neutral-500 font-bold">作战单元</span>
              <span className="text-sm font-bold">先锋-01</span>
            </div>
            <div className="w-px h-8 bg-neutral-800"></div>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase text-neutral-500 font-bold">扇区</span>
              <span className="text-sm font-bold">虚空-9号</span>
            </div>
            <div className="w-px h-8 bg-neutral-800"></div>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase text-neutral-500 font-bold">得分</span>
              <span id="ui-score-mobile" className="text-sm font-bold text-emerald-400 lg:hidden">{score}</span>
            </div>
          </div>
          <div className="flex gap-2 items-center">
            {gameOver ? (
              <>
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
                <span className="text-xs text-neutral-500 font-mono uppercase">系统离线 - 信号丢失</span>
              </>
            ) : gameStarted ? (
               <>
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-xs text-neutral-500 font-mono uppercase">系统在线 - 正在交战</span>
              </>
            ) : (
              <>
                <div className="w-2 h-2 rounded-full bg-emerald-500/50"></div>
                <span className="text-xs text-neutral-500 font-mono uppercase">系统待机 - 准备就绪</span>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

