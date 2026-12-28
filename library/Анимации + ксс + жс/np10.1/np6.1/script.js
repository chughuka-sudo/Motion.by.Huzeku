const canvas = document.getElementById("constructionCanvas");
const ctx = canvas.getContext("2d");

let W, H, groundY, time = 0;
let mudXGlobal;

const craneImg = new Image();
craneImg.src = "crane.png";
let craneX = 0.05;
let craneArrived = false;
const craneTargetX = 0.45;
const craneSpeed = 0.001;
let chainStretch = 100;
let chainPhase = 'moving';
let chainTarget = 400;

function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
    groundY = H * 0.72;
}
window.addEventListener("resize", resize);
resize();

const dustParticles = [];
for (let i = 0; i < 80; i++) {
    dustParticles.push({
        x: Math.random() * 2000,
        y: Math.random() * 600,
        r: Math.random() * 2.5 + 0.5,
        vx: Math.random() * 0.4 + 0.1,
        vy: (Math.random() - 0.5) * 0.2,
        alpha: Math.random() * 0.4 + 0.1,
    });
}

const clouds = [];
for (let i = 0; i < 6; i++) {
    clouds.push({
        x: Math.random() * 2000,
        y: Math.random() * H * 0.25 + 20,
        w: Math.random() * 180 + 100,
        h: Math.random() * 40 + 20,
        speed: Math.random() * 0.3 + 0.1,
    });
}

const workers = [];
for (let i = 0; i < 4; i++) {
    workers.push({
        x: 200 + Math.random() * 800,
        dir: Math.random() > 0.5 ? 1 : -1,
        walkSpeed: Math.random() * 0.3 + 0.15,
        armSwing: 0,
    });
}

function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, groundY);
    grad.addColorStop(0, "#4a90d9");
    grad.addColorStop(0.4, "#87CEEB");
    grad.addColorStop(0.8, "#b8dff5");
    grad.addColorStop(1, "#e8c88a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, groundY);
}

function drawSun() {
    const sx = W * 0.85, sy = H * 0.12, sr = 45;
    const glow = ctx.createRadialGradient(sx, sy, sr * 0.3, sx, sy, sr * 3);
    glow.addColorStop(0, "rgba(255,240,180,0.9)");
    glow.addColorStop(0.4, "rgba(255,200,80,0.3)");
    glow.addColorStop(1, "rgba(255,200,80,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff5cc";
    ctx.beginPath();
    ctx.arc(sx - 10, sy - 10, sr * 0.55, 0, Math.PI * 2);
    ctx.fill();
}

function drawClouds() {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    clouds.forEach((c) => {
        c.x += c.speed;
        if (c.x > W + 200) c.x = -c.w - 100;
        const cx = c.x, cy = c.y;
        ctx.beginPath();
        ctx.ellipse(cx, cy, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx - c.w * 0.3, cy + 5, c.w * 0.35, c.h * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx + c.w * 0.3, cy + 3, c.w * 0.38, c.h * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawGround() {
    const grad = ctx.createLinearGradient(0, groundY, 0, H);
    grad.addColorStop(0, "#8B7355");
    grad.addColorStop(0.3, "#7a6548");
    grad.addColorStop(1, "#5c4a35");
    ctx.fillStyle = grad;
    ctx.fillRect(0, groundY, W, H - groundY);

    ctx.fillStyle = "#6b5b42";
    for (let i = 0; i < 40; i++) {
        const rx = (i * 97 + 30) % W;
        const ry = groundY + 5 + (i * 37) % 30;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 8 + (i % 5) * 3, 2, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.strokeStyle = "#5a4a35";
    ctx.lineWidth = 2;
    for (let i = 0; i < 15; i++) {
        const bx = (i * 143 + 50) % W;
        ctx.beginPath();
        ctx.moveTo(bx, groundY + 2);
        ctx.lineTo(bx + 30, groundY + 8);
        ctx.stroke();
    }
}

function drawBuilding(x, w, h, underConstruction) {
    const by = groundY - h;
    const concreteColor = "#9e9e9e";
    const darkConcrete = "#7a7a7a";

    ctx.fillStyle = concreteColor;
    ctx.fillRect(x, by, w, h);
    ctx.fillStyle = darkConcrete;
    ctx.fillRect(x, by, w, 4);

    for (let row = 0; row < Math.floor(h / 50); row++) {
        for (let col = 0; col < Math.floor(w / 40); col++) {
            const wx = x + 8 + col * 40;
            const wy = by + 15 + row * 50;
            if (wx + 25 < x + w - 5 && wy + 30 < groundY - 10) {
                ctx.fillStyle = "#4a6fa5";
                ctx.fillRect(wx, wy, 22, 28);
                ctx.fillStyle = "#7ab0e8";
                ctx.fillRect(wx + 2, wy + 2, 8, 12);
                ctx.fillRect(wx + 12, wy + 2, 8, 12);
                ctx.fillStyle = "rgba(200,230,255,0.4)";
                ctx.fillRect(wx + 2, wy + 16, 18, 12);
            }
        }
    }

    if (underConstruction) {
        ctx.strokeStyle = "#8B4513";
        ctx.lineWidth = 2;
        for (let i = 0; i < 5; i++) {
            const rx = x + 10 + i * (w / 5);
            ctx.beginPath();
            ctx.moveTo(rx, by);
            ctx.lineTo(rx, by - 20 - Math.random() * 10);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(rx - 3, by);
            ctx.lineTo(rx - 3, by - 15);
            ctx.stroke();
        }

        ctx.strokeStyle = "#cc8844";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x + 2, by + 2, w - 4, 30);
        ctx.setLineDash([]);
    }
}

function drawScaffolding(x, y, w, h) {
    ctx.strokeStyle = "#7a7a7a";
    ctx.lineWidth = 2;
    const cols = Math.floor(w / 25);
    const rows = Math.floor(h / 35);
    for (let c = 0; c <= cols; c++) {
        const sx = x + c * 25;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx, y + rows * 35);
        ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
        const sy = y + r * 35;
        ctx.beginPath();
        ctx.moveTo(x, sy);
        ctx.lineTo(x + cols * 25, sy);
        ctx.stroke();
    }
    ctx.strokeStyle = "#888";
    ctx.lineWidth = 1;
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
            ctx.beginPath();
            ctx.moveTo(x + c * 25, y + r * 35);
            ctx.lineTo(x + (c + 1) * 25, y + (r + 1) * 35);
            ctx.stroke();
        }
    }
}

function drawCrane(baseX, baseY, towerH, armLen, trolleyPos, angle) {
    const towerTop = baseY - towerH;

    ctx.fillStyle = "#f5c518";
    ctx.fillRect(baseX - 8, towerTop, 16, towerH);
    ctx.fillStyle = "#e6b800";
    ctx.fillRect(baseX - 10, towerTop, 20, 8);

    ctx.fillStyle = "#d4a017";
    ctx.fillRect(baseX - 15, baseY - 10, 30, 15);

    ctx.save();
    ctx.translate(baseX, towerTop);
    ctx.rotate(angle);

    ctx.strokeStyle = "#333";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(armLen, 0);
    ctx.stroke();

    ctx.strokeStyle = "#333";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-armLen * 0.25, 0);
    ctx.lineTo(0, -15);
    ctx.stroke();

    ctx.fillStyle = "#c0392b";
    ctx.fillRect(-armLen * 0.25, -8, armLen * 0.25 + 5, 8);

    ctx.strokeStyle = "#555";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(armLen * 0.15, towerTop * 0.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(armLen * 0.4, 0);
    ctx.lineTo(armLen * 0.35, towerTop * 0.05);
    ctx.stroke();

    const tx = trolleyPos;
    ctx.fillStyle = "#666";
    ctx.fillRect(tx - 10, -5, 20, 8);
    ctx.strokeStyle = "#444";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(tx, 3);
    ctx.lineTo(tx, 80);
    ctx.stroke();
    ctx.fillStyle = "#8B4513";
    ctx.fillRect(tx - 12, 75, 24, 12);

    ctx.restore();
}

function drawExcavator(x, y) {
    ctx.fillStyle = "#e6a817";
    ctx.fillRect(x - 35, y - 25, 70, 25);
    ctx.fillStyle = "#d49a14";
    ctx.fillRect(x + 5, y - 45, 35, 22);
    ctx.fillStyle = "#555";
    ctx.fillRect(x + 35, y - 40, 8, 10);
    ctx.fillStyle = "rgba(150,210,255,0.6)";
    ctx.fillRect(x + 37, y - 38, 5, 7);

    ctx.fillStyle = "#333";
    ctx.fillRect(x - 40, y - 5, 85, 8);
    ctx.fillRect(x - 38, y + 3, 15, 8);
    ctx.fillRect(x + 23, y + 3, 15, 8);

    ctx.strokeStyle = "#555";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 35, y - 20);
    ctx.lineTo(x - 65, y - 55);
    ctx.lineTo(x - 90, y - 35);
    ctx.stroke();

    ctx.strokeStyle = "#777";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 90, y - 35);
    ctx.lineTo(x - 85, y - 15);
    ctx.stroke();

    ctx.fillStyle = "#666";
    ctx.beginPath();
    ctx.moveTo(x - 90, y - 35);
    ctx.lineTo(x - 100, y - 25);
    ctx.lineTo(x - 85, y - 18);
    ctx.lineTo(x - 80, y - 30);
    ctx.closePath();
    ctx.fill();
}

function drawDumpTruck(x, y) {
    ctx.fillStyle = "#cc3333";
    ctx.fillRect(x, y - 40, 80, 35);
    ctx.fillStyle = "#aa2222";
    ctx.fillRect(x + 55, y - 50, 30, 45);
    ctx.fillStyle = "#888";
    ctx.fillRect(x + 58, y - 45, 22, 18);
    ctx.fillStyle = "rgba(150,200,240,0.6)";
    ctx.fillRect(x + 60, y - 43, 18, 14);

    ctx.fillStyle = "#222";
    ctx.beginPath();
    ctx.arc(x + 15, y + 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 60, y + 2, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#555";
    ctx.beginPath();
    ctx.arc(x + 15, y + 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 60, y + 2, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#997744";
    ctx.fillRect(x + 3, y - 42, 48, 8);
}

function drawBarrier(x, y, w) {
    ctx.fillStyle = "#ff6600";
    ctx.fillRect(x, y, w, 20);
    ctx.fillStyle = "#fff";
    for (let s = 0; s < w; s += 16) {
        ctx.fillRect(x + s, y, 8, 20);
    }
    ctx.fillStyle = "#666";
    ctx.fillRect(x + 5, y + 20, 4, 18);
    ctx.fillRect(x + w - 9, y + 20, 4, 18);
}

function drawHardHat(x, y) {
    ctx.fillStyle = "#f5c518";
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 5, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 10, y - 2, 20, 3);
    ctx.fillStyle = "#d4a017";
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
}

function drawWorker(x, y, armAngle, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);

    ctx.fillStyle = "#e87530";
    ctx.fillRect(-6, -35, 12, 20);

    ctx.fillStyle = "#445566";
    ctx.fillRect(-5, -15, 10, 20);
    ctx.fillRect(-6, -13, 4, 18);
    ctx.fillRect(2, -13, 4, 18);

    ctx.save();
    ctx.translate(-6, -30);
    ctx.rotate(armAngle);
    ctx.fillStyle = "#e87530";
    ctx.fillRect(-3, 0, 4, 14);
    ctx.restore();

    ctx.save();
    ctx.translate(6, -30);
    ctx.rotate(-armAngle * 0.8);
    ctx.fillStyle = "#e87530";
    ctx.fillRect(-1, 0, 4, 14);
    ctx.restore();

    drawHardHat(0, -40);

    ctx.restore();
}

function drawCraneTruckPng() {
    if (!craneImg.complete || craneImg.naturalWidth === 0) return;

    const krH = H * 0.55;
    const krW = craneImg.naturalWidth * (krH / craneImg.naturalHeight);

    if (!craneArrived) {
        craneX += craneSpeed;
        if (craneX >= craneTargetX) {
            craneX = craneTargetX;
            craneArrived = true;
            chainPhase = 'lowering';
        }
    }

    if (chainPhase === 'lowering') {
        chainStretch += 1;
        if (chainStretch >= 400) {
            chainStretch = 400;
            chainPhase = 'hooking';
            setTimeout(() => {
                chainPhase = 'raising';
            }, 800);
        }
    }

    if (chainPhase === 'raising') {
        chainStretch -= 0.8;
        const progress = Math.min(1, (400 - chainStretch) / 300);
        const boxEl = document.querySelector('.login-box');
        const boxH = boxEl.offsetHeight;
        const startY = groundY - boxH + 50;
        const endY = groundY - boxH + 70;
        const formTop = startY - progress * (startY - endY);
        boxEl.style.left = (mudXGlobal - 190) + 'px';
        boxEl.style.top = formTop + 'px';
        const rotX = 80 * (1 - progress);
        boxEl.style.transformOrigin = 'center bottom';
        boxEl.style.transform = `perspective(600px) rotateX(${rotX}deg)`;

        if (chainStretch <= 100) {
            chainStretch = 100;
            chainPhase = 'done';
            boxEl.style.top = endY + 'px';
            boxEl.style.transform = 'perspective(600px) rotateX(0deg)';
            canvas.classList.add('blurred');
        }
    }

    const krX = craneX * W;
    const krY = groundY - krH;

    ctx.drawImage(craneImg, krX, krY, krW, krH);

    const anchorX = krX + krW * 0.72 + 60;
    const anchorY = groundY - krH * 0.38 - 240;
    const linkW = 6;
    const linkH = 12;

    let hookX, hookY;
    const boxEl = document.querySelector('.login-box');
    const boxTop = parseFloat(boxEl.style.top) || (groundY - boxEl.offsetHeight + 50);
    const boxLeft = parseFloat(boxEl.style.left) || (mudXGlobal - 190);
    const boxW = boxEl.offsetWidth;
    const boxH = boxEl.offsetHeight;

    if (chainPhase === 'lowering') {
        const lowerProgress = Math.min(1, (chainStretch - 100) / 300);
        const targetX = boxLeft + boxW / 2;
        hookX = anchorX + (targetX - anchorX) * lowerProgress;
        hookY = anchorY + lowerProgress * (groundY + 25 - anchorY);
    } else if (chainPhase === 'hooking') {
        hookX = boxLeft + boxW / 2;
        hookY = groundY + 25;
    } else if (chainPhase === 'raising') {
        hookX = boxLeft + boxW / 2;
        const raiseProgress = Math.min(1, (400 - chainStretch) / 300);
        const hookEndY = (groundY - boxH + 70) + boxH * 0.15;
        hookY = (groundY + 25) + raiseProgress * (hookEndY - (groundY + 25));
    } else if (chainPhase === 'done') {
        hookX = boxLeft + boxW / 2;
        hookY = boxTop + boxH * 0.15;
    } else {
        hookX = anchorX;
        const gap = Math.max(0, chainStretch * 0.01);
        const linkSpacing = linkH + gap;
        const numLinks = Math.max(3, Math.floor(chainStretch / linkSpacing));
        hookY = anchorY + numLinks * linkSpacing;
    }

    const dx = hookX - anchorX;
    const dy = hookY - anchorY;
    const chainLen = Math.sqrt(dx * dx + dy * dy) - 32;
    const angle = Math.atan2(dy, dx);
    const numLinks = Math.max(3, Math.floor(chainLen / (linkH + 2)));

    for (let i = 0; i < numLinks; i++) {
        const t = i / numLinks;
        const lx = anchorX + dx * t;
        const ly = anchorY + dy * t;
        const isEven = i % 2 === 0;
        const lw = isEven ? linkW : linkW * 0.6;
        const lh = isEven ? linkH * 0.6 : linkH;

        ctx.save();
        ctx.translate(lx, ly + lh / 2);
        ctx.rotate(angle);
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, lw / 2, lh / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#222";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, lw / 2, lh / 2, 0, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.restore();
    }

    ctx.save();
    ctx.translate(hookX, hookY);
    ctx.rotate(angle);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(10, 22, 10, -Math.PI * 0.6, Math.PI * 0.8, false);
    ctx.stroke();
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(10, 22, 10, Math.PI * 0.8, Math.PI * 1.1);
    ctx.stroke();
    ctx.fillStyle = "#222";
    ctx.beginPath();
    ctx.arc(10, 22, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (chainPhase === 'hooking' || chainPhase === 'raising' || chainPhase === 'done') {
        ctx.fillStyle = "#333";
        ctx.fillRect(hookX - 4, hookY + 30, 8, 6);
        ctx.fillStyle = "#444";
        ctx.fillRect(hookX - 14, hookY + 32, 28, 4);
    }
}

function drawDust() {
    dustParticles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x > W + 10) p.x = -10;
        if (p.y < 0 || p.y > groundY) {
            p.y = Math.random() * groundY * 0.8 + groundY * 0.2;
            p.x = -10;
        }
        ctx.fillStyle = `rgba(180,160,130,${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
    });
}

function drawCones() {
    const conePositions = [150, 520, 900, W * 0.6, W * 0.75, W * 0.9];
    conePositions.forEach((cx) => {
        ctx.fillStyle = "#ff6600";
        ctx.beginPath();
        ctx.moveTo(cx - 8, groundY);
        ctx.lineTo(cx + 8, groundY);
        ctx.lineTo(cx + 3, groundY - 22);
        ctx.lineTo(cx - 3, groundY - 22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillRect(cx - 5, groundY - 15, 10, 4);
    });
}

function drawMaterials() {
    ctx.fillStyle = "#8B7355";
    ctx.fillRect(W * 0.12, groundY - 12, 60, 12);
    ctx.fillRect(W * 0.12 + 5, groundY - 24, 50, 12);
    ctx.fillRect(W * 0.12 + 10, groundY - 35, 40, 11);

    ctx.fillStyle = "#777";
    for (let i = 0; i < 6; i++) {
        ctx.fillRect(W * 0.55 + i * 12, groundY - 8, 10, 8);
    }

    ctx.fillStyle = "#555";
    ctx.strokeStyle = "#444";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W * 0.42, groundY);
    ctx.lineTo(W * 0.42 + 20, groundY - 40);
    ctx.lineTo(W * 0.42 + 40, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#888";
    ctx.beginPath();
    ctx.arc(W * 0.42 + 20, groundY - 40, 5, 0, Math.PI * 2);
    ctx.fill();
}

function drawFence() {
    ctx.strokeStyle = "#aaa";
    ctx.lineWidth = 2;
    const fenceTop = groundY - 50;
    const fenceBottom = groundY;
    for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, fenceTop);
        ctx.lineTo(x, fenceBottom);
        ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, fenceTop + 10);
    ctx.lineTo(W, fenceTop + 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, fenceTop + 30);
    ctx.lineTo(W, fenceTop + 30);
    ctx.stroke();
}

function drawScene() {
    ctx.clearRect(0, 0, W, H);

    drawSky();
    drawSun();
    drawClouds();
    drawGround();
    drawFence();

    drawBuilding(W * 0.05, W * 0.14, H * 0.45, true);
    drawScaffolding(W * 0.05, groundY - H * 0.45 + 20, W * 0.14, H * 0.3);

    drawBuilding(W * 0.22, W * 0.11, H * 0.55, true);
    drawScaffolding(W * 0.22 + W * 0.11 - 30, groundY - H * 0.55 + 15, 30, H * 0.35);

    drawBuilding(W * 0.36, W * 0.1, H * 0.35, false);

    drawBuilding(W * 0.52, W * 0.12, H * 0.5, true);

    drawBuilding(W * 0.68, W * 0.09, H * 0.3, false);

    const craneAngle = Math.sin(time * 0.0008) * 0.3;
    const trolleyX = 80 + Math.sin(time * 0.001) * 40;
    drawCrane(W * 0.3, groundY, H * 0.58, W * 0.22, trolleyX, craneAngle);

    const crane2Angle = Math.sin(time * 0.0006 + 1) * 0.25;
    drawCrane(W * 0.65, groundY, H * 0.48, W * 0.18, 60, crane2Angle);

    drawExcavator(W * 0.15, groundY);
    drawDumpTruck(W * 0.58, groundY);

    drawMaterials();
    drawCones();

    drawBarrier(W * 0.45, groundY - 22, 70);
    drawBarrier(W * 0.78, groundY - 22, 60);

    workers.forEach((w) => {
        w.x += w.walkSpeed * w.dir;
        w.armSwing = Math.sin(time * 0.005 + w.x) * 0.4;
        if (w.x > W + 30) { w.x = -30; w.dir = 1; }
        if (w.x < -30) { w.x = W + 30; w.dir = -1; }
        drawWorker(w.x, groundY, w.armSwing, w.dir);
    });

    const mudX = W * 0.5 + 150;
    mudXGlobal = mudX;

    drawCraneTruckPng();

    drawDust();
}

function loop(ts) {
    time = ts;
    drawScene();
    requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const boxEl = document.querySelector('.login-box');
    boxEl.style.top = (groundY - boxEl.offsetHeight + 50) + 'px';
    boxEl.style.left = (mudXGlobal - 190) + 'px';
    boxEl.style.transformOrigin = 'center bottom';
    boxEl.style.transform = 'perspective(600px) rotateX(80deg)';
    canvas.classList.remove('blurred');
    chainPhase = 'moving';
    chainStretch = 100;
    craneX = 0.05;
    craneArrived = false;
});

const initBoxEl = document.querySelector('.login-box');
initBoxEl.style.left = (W * 0.5 + 150 - 190) + 'px';
initBoxEl.style.top = (groundY - initBoxEl.offsetHeight + 50) + 'px';
initBoxEl.style.transformOrigin = 'center bottom';
initBoxEl.style.transform = 'perspective(600px) rotateX(80deg)';
