(function (global) {
  'use strict';
  const RN = (global.RunNow = global.RunNow || {});
  const { COLS, ROWS, BUSH_HIDE_DIST } = RN.CFG;
  const T = RN.TILES;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  const DIFF_CFG = {
    easy:   { speed: 0.84, thinkRate: 0.28, predict: false, skillChance: 0.25, avoidNext: false, sprintThresh: 2.2 },
    normal: { speed: 0.94, thinkRate: 0.17, predict: false, skillChance: 0.65, avoidNext: true,  sprintThresh: 3.4 },
    hard:   { speed: 1.00, thinkRate: 0.11, predict: true,  skillChance: 0.92, avoidNext: true,  sprintThresh: 4.6 }
  };

  function isCellWalkable(grid, x, y) {
    return x >= 0 && y >= 0 && x < COLS && y < ROWS && grid[y][x] !== T.WALL;
  }

  function nextStepTowards(grid, sx, sy, gx, gy, avoidTraps) {
    if (sx === gx && sy === gy) return [sx, sy];
    const back = RN.Maps.bfs(grid, gx, gy).dist;
    let best = [sx, sy];
    let bestScore = back[sy][sx];
    for (const [dx, dy] of DIRS) {
      const nx = sx + dx, ny = sy + dy;
      if (!isCellWalkable(grid, nx, ny)) continue;
      let score = back[ny][nx];
      if (grid[ny][nx] === T.MUD) score += 0.8;
      if (avoidTraps && avoidTraps.some(tr => Math.floor(tr.x) === nx && Math.floor(tr.y) === ny)) {
        score += 3.5;
      }
      if (score < bestScore) {
        bestScore = score;
        best = [nx, ny];
      }
    }
    return best;
  }

  function computeBotInput(bot, state, difficulty, dt) {
    const cfg = DIFF_CFG[difficulty] || DIFF_CFG.normal;
    const grid = state.map.grid;
    const bx = RN.clamp(Math.floor(bot.x), 1, COLS - 2);
    const by = RN.clamp(Math.floor(bot.y), 1, ROWS - 2);

    if (!bot._ai) {
      bot._ai = { timer: 0, goal: [bx, by], next: [bx, by], lastSeen: null, patrol: null };
    }
    const mem = bot._ai;
    mem.timer -= dt;

    const enemies = state.players.filter(p => p !== bot && p.isChaser !== bot.isChaser);
    const chasers = state.players.filter(p => p !== bot && p.isChaser);

    // Pick closest relevant opponent
    let target = null;
    let minTargetDist = 999;
    for (const e of enemies) {
      const d = Math.hypot(e.x - bot.x, e.y - bot.y);
      if (d < minTargetDist) {
        minTargetDist = d;
        target = e;
      }
    }

    // Check if target is hidden from Bot (in bush or stealth)
    let targetVisible = true;
    if (target && target.revealedTimer <= 0) {
      const tx = RN.clamp(Math.floor(target.x), 0, COLS - 1);
      const ty = RN.clamp(Math.floor(target.y), 0, ROWS - 1);
      if (target.stealthTimer > 0 && minTargetDist > 1.8) targetVisible = false;
      if (grid[ty][tx] === T.BUSH && minTargetDist > BUSH_HIDE_DIST) targetVisible = false;
    }

    if (target && targetVisible) {
      mem.lastSeen = [RN.clamp(Math.floor(target.x), 1, COLS - 2), RN.clamp(Math.floor(target.y), 1, ROWS - 2)];
    }

    if (mem.timer <= 0 || (mem.next && Math.hypot(mem.next[0] + 0.5 - bot.x, mem.next[1] + 0.5 - bot.y) < 0.16)) {
      mem.timer = cfg.thinkRate;
      const myBfs = RN.Maps.bfs(grid, bx, by);

      if (bot.isChaser) {
        // CHASER LOGIC
        let goal = mem.lastSeen || [Math.floor(COLS / 2), Math.floor(ROWS / 2)];
        if (target && targetVisible) {
          let gx = Math.floor(target.x);
          let gy = Math.floor(target.y);
          // Predictive interception on Hard!
          if (cfg.predict && minTargetDist > 2.2) {
            const px = RN.clamp(Math.floor(target.x + target.facingX * 1.8), 1, COLS - 2);
            const py = RN.clamp(Math.floor(target.y + target.facingY * 1.8), 1, ROWS - 2);
            if (isCellWalkable(grid, px, py)) { gx = px; gy = py; }
          }
          goal = [gx, gy];
        } else {
          // Patrol to find hidden runner
          if (!mem.patrol || (bx === mem.patrol[0] && by === mem.patrol[1]) || !isCellWalkable(grid, mem.patrol[0], mem.patrol[1])) {
            if (myBfs.cells.length) {
              mem.patrol = myBfs.cells[Math.floor(Math.random() * myBfs.cells.length)];
            }
          }
          if (mem.lastSeen && (bx !== mem.lastSeen[0] || by !== mem.lastSeen[1])) {
            goal = mem.lastSeen;
          } else if (mem.patrol) {
            goal = mem.patrol;
          }
        }

        // Opportunistically grab close speed/boost item if on the way
        for (const it of state.items) {
          if (it.type === 'dep' || it.type === 'tra' || it.type === 'khien') {
            const idist = myBfs.dist[it.y][it.x];
            if (idist <= 3 && minTargetDist > 2.2) {
              goal = [it.x, it.y];
              break;
            }
          }
        }

        mem.goal = goal;
        mem.next = nextStepTowards(grid, bx, by, goal[0], goal[1], difficulty === 'hard' ? state.traps : null);
      } else {
        // RUNNER LOGIC
        const chaserBfsList = chasers.map(c => RN.Maps.bfs(grid, RN.clamp(Math.floor(c.x), 1, COLS - 2), RN.clamp(Math.floor(c.y), 1, ROWS - 2)).dist);
        const warnNext = cfg.avoidNext && state.nextMap && state.shiftTimer <= RN.CFG.PREVIEW_LEAD_TIME;

        let bestScore = -1e9;
        let bestGoal = [bx, by];

        for (let i = 0; i < myBfs.cells.length; i++) {
          const [cx, cy] = myBfs.cells[i];
          const myD = myBfs.dist[cy][cx];
          let minChaserD = 999;
          for (const cd of chaserBfsList) {
            if (cd[cy][cx] < minChaserD) minChaserD = cd[cy][cx];
          }
          let exits = 0;
          for (const [dx, dy] of DIRS) if (isCellWalkable(grid, cx + dx, cy + dy)) exits++;

          let score = minChaserD * 2.35 - myD * 0.95 + exits * 1.15;
          if (minChaserD <= myD + 1) score -= 28;
          if (grid[cy][cx] === T.MUD) score -= 3.2;
          if (grid[cy][cx] === T.BUSH && minChaserD >= 4 && minChaserD <= 9) score += 3.2;
          if (grid[cy][cx] === T.PAD && minChaserD <= 6) score += 4.2;
          if (warnNext && state.nextMap.grid[cy][cx] === T.WALL) score -= 9;

          // Reward grabbing helpful items
          for (const it of state.items) {
            if (it.x === cx && it.y === cy && minChaserD > myD + 1) {
              score += (it.type === 'dep' || it.type === 'khien' || it.type === 'cong') ? 7.5 : 4.5;
            }
          }

          if (score > bestScore) {
            bestScore = score;
            bestGoal = [cx, cy];
          }
        }

        mem.goal = bestGoal;
        mem.next = nextStepTowards(grid, bx, by, bestGoal[0], bestGoal[1], state.traps);
      }
    }

    // Steering towards next cell center (or direct chase if very close!)
    let dx = 0, dy = 0;
    if (bot.isChaser && target && targetVisible && minTargetDist < 1.35) {
      dx = target.x - bot.x;
      dy = target.y - bot.y;
    } else if (mem.next) {
      dx = mem.next[0] + 0.5 - bot.x;
      dy = mem.next[1] + 0.5 - bot.y;
    }
    const len = Math.hypot(dx, dy);
    if (len > 0.02) { dx /= len; dy /= len; } else { dx = 0; dy = 0; }

    // Smart Sprint decision
    let sprint = false;
    if (!bot.fatigued && bot.stamina > 24) {
      if (bot.isChaser && target && targetVisible && minTargetDist < cfg.sprintThresh) sprint = true;
      if (!bot.isChaser && minTargetDist < cfg.sprintThresh) sprint = true;
    }

    // Smart Character Skill Usage
    let useSkill = false;
    if (state.skillsEnabled && bot.skillCd <= 0 && target && Math.random() < cfg.skillChance * dt * 2.5) {
      switch (bot.charId) {
        case 'ti':
          if (minTargetDist < 5.5 && minTargetDist > 1.2) useSkill = true;
          break;
        case 'bong':
          if (minTargetDist < 4.2 && len > 0.1) useSkill = true;
          break;
        case 'teo':
          if (!bot.isChaser && minTargetDist < 3.6) useSkill = true;
          else if (bot.isChaser && minTargetDist < 5.5 && minTargetDist > 2.4) useSkill = true;
          break;
        case 'meo':
          if (minTargetDist < 5.2 && minTargetDist > 1.6) useSkill = true;
          break;
        case 'ut':
          if (minTargetDist < 2.65) useSkill = true;
          break;
        case 'vang':
          if (!targetVisible || minTargetDist < 5.5) useSkill = true;
          break;
      }
    }

    return {
      dx,
      dy,
      sprint,
      useSkill,
      speedFactor: cfg.speed
    };
  }

  RN.AI = { computeBotInput };
})(window);
