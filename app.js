(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const madeEl = document.getElementById('made');
  const shotsEl = document.getElementById('shots');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlayText = document.getElementById('overlayText');
  const playBtn = document.getElementById('playBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const newBtn = document.getElementById('newBtn');
  const highBtn = document.getElementById('highBtn');
  const installBtn = document.getElementById('installBtn');
  const toast = document.getElementById('toast');

  let W=800,H=500,dpr=1, running=false, paused=false, dragging=false, pointerId=null;
  let score=0, made=0, shots=0, best=Number(localStorage.getItem('bulletBallerBest')||0);
  let ball, hoop, aim={x:0,y:0}, particles=[], lastTime=0, resetTimer=0, shotScored=false, shotAge=0;
  let netPulse=0, scoredReturnTimer=0, loopActive=false, shotStartedAt=0, shotReturnTimeout=null;
  bestEl.textContent=best;

  function resize(){
    const rect=canvas.getBoundingClientRect(); dpr=Math.min(window.devicePixelRatio||1,2);
    W=Math.max(320,rect.width); H=Math.max(300,rect.height);
    canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    setPositions(); draw();
  }
  function setPositions(){
    hoop={x:W*0.77,y:H*0.36,rimW:Math.min(90,W*.13),rimY:H*.36};
    if(!ball || !ball.active) ball={x:W*.19,y:H*.78,vx:0,vy:0,r:Math.max(17,Math.min(24,W*.028)),active:false,trail:[]};
  }
  function resetBall(){if(shotReturnTimeout!==null){clearTimeout(shotReturnTimeout);shotReturnTimeout=null;}ball={x:W*.19,y:H*.78,vx:0,vy:0,r:Math.max(17,Math.min(24,W*.028)),active:false,trail:[],rotation:0};dragging=false;pointerId=null;resetTimer=0;scoredReturnTimer=0;shotScored=false;shotAge=0;shotStartedAt=0;}
  function updateUI(){scoreEl.textContent=score;bestEl.textContent=best;madeEl.textContent=made;shotsEl.textContent=shots;}
  function showOverlay(title,text,button='PLAY NOW'){
    overlayTitle.textContent=title;overlayText.textContent=text;playBtn.innerHTML=button+' <span>→</span>';overlay.classList.remove('hidden');
  }
  function hideOverlay(){overlay.classList.add('hidden');}
  function notify(message){toast.textContent=message;toast.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>toast.classList.remove('show'),1600);}
  function start(){score=0;made=0;shots=0;paused=false;running=true;resetBall();particles=[];netPulse=0;updateUI();hideOverlay();pauseBtn.disabled=false;pauseBtn.innerHTML='<span>Ⅱ</span> Pause';lastTime=performance.now();if(!loopActive){loopActive=true;requestAnimationFrame(loop);}}
  function pause(){if(!running)return;paused=!paused;if(paused){pauseBtn.innerHTML='<span>▶</span> Resume';showOverlay('Game paused','Take a breather. Your score is safe.','RESUME');}else{pauseBtn.innerHTML='<span>Ⅱ</span> Pause';hideOverlay();lastTime=performance.now();if(!loopActive){loopActive=true;requestAnimationFrame(loop);}}}
  function newGame(){start();notify('New game started!');}
  function highScore(){notify('Personal best: '+best+' points');}
  function pointerPos(e){const r=canvas.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
  function down(e){
    if(!running||paused||ball.active)return;
    const p=pointerPos(e);
    if(Math.hypot(p.x-ball.x,p.y-ball.y)<ball.r*2.4){dragging=true;pointerId=e.pointerId;aim=p;canvas.setPointerCapture?.(pointerId);e.preventDefault();}
  }
  function move(e){if(!dragging||e.pointerId!==pointerId)return;aim=pointerPos(e);e.preventDefault();draw();}
  function up(e){
    if(!dragging||e.pointerId!==pointerId)return;const p=pointerPos(e);dragging=false;
    let dx=ball.x-p.x,dy=ball.y-p.y;const power=Math.hypot(dx,dy);
    if(power<12){draw();return;}
    // Pull-back distance directly controls launch power. The previous formula
    // reduced short/medium pulls too much, making many shots barely move.
    const powerScale = Math.min(1.25, Math.max(0.82, power / 105));
    ball.vx = dx * 0.155 * powerScale;
    ball.vy = dy * 0.155 * powerScale;
    ball.vx = Math.max(-18, Math.min(18, ball.vx));
    ball.vy = Math.max(-19, Math.min(19, ball.vy));
    // Give a small upward lift when the player pulls mostly sideways.
    if (ball.vy > -4) ball.vy = -4;
    ball.trail=[];ball.rotation=0;ball.active=true;shots++;shotScored=false;scoredReturnTimer=0;shotAge=0;shotStartedAt=performance.now();resetTimer=0;
    // Independent watchdog: return the ball even if physics/collision logic fails.
    if(shotReturnTimeout!==null) clearTimeout(shotReturnTimeout);
    shotReturnTimeout=setTimeout(()=>{if(ball && ball.active){resetBall();draw();}},2200);
    updateUI();draw();e.preventDefault();
  }
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  playBtn.addEventListener('click',()=>{if(paused){paused=false;hideOverlay();pauseBtn.innerHTML='<span>Ⅱ</span> Pause';lastTime=performance.now();if(!loopActive){loopActive=true;requestAnimationFrame(loop);}}else start();});
  pauseBtn.addEventListener('click',pause);newBtn.addEventListener('click',newGame);highBtn.addEventListener('click',highScore);

  function addParticles(x,y,color,count=16){for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,s=1+Math.random()*4;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-1,life:1,color});}}
  function update(dt){
    // WALL-CLOCK WATCHDOG: return every launched ball after 2.4 seconds,
    // even if it remains inside the court or the physics/collision path misses it.
    // This is independent of shotAge and the floor/out-of-bounds checks.
    if (ball && ball.active && shotStartedAt && performance.now() - shotStartedAt > 2400) {
      resetBall();
      return;
    }
    // HARD WATCHDOG: every shot must end. This check is deliberately outside
    // the scoring/floor/off-screen branches so no collision outcome can strand it.
    if (ball && ball.active) {
      shotAge += 0; // shotAge is advanced by the physics step below.
      if (!Number.isFinite(ball.x) || !Number.isFinite(ball.y) ||
          ball.x < -W * 0.5 || ball.x > W * 1.5 ||
          ball.y < -H * 0.7 || ball.y > H * 1.25 || shotAge > 105) {
        resetBall();
      }
    }
    // Count down the missed-shot return independently of the ball-flight branch.
    // This prevents a missed ball from remaining parked on the court.
    if(!ball.active && resetTimer>0){
      resetTimer-=dt;
      if(resetTimer<=0){resetBall();}
    }
    // HARD VISIBILITY RULE: whenever a shot is not in flight, the ball is
    // drawn at the launch spot. Never leave an inactive ball at the floor or
    // off-screen while a return timer is counting down.
    if(!ball.active && !dragging){
      shotStartedAt=0;
      ball.x=W*.19;
      ball.y=H*.78;
      ball.vx=0;
      ball.vy=0;
      ball.trail=[];
      ball.r=Math.max(17,Math.min(24,W*.028));
    }
    // Recover if any calculation ever corrupts the ball's coordinates.
    if(!Number.isFinite(ball.x)||!Number.isFinite(ball.y)||!Number.isFinite(ball.r)||ball.r<=0){
      resetBall();
    }
    netPulse=Math.max(0,netPulse-.025*dt);
    particles=particles.filter(p=>p.life>0);
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.06*dt;p.life-=.025*dt;});

    if(ball.active){
      shotAge+=dt;
      const prevX=ball.x,prevY=ball.y;
      ball.x+=ball.vx*dt;
      ball.y+=ball.vy*dt;
      ball.vy+=.22*dt;
      ball.vx*=Math.pow(.999,dt);
      ball.trail.push({x:ball.x,y:ball.y});
      if(ball.trail.length>8)ball.trail.shift();

      const rimLeft=hoop.x-hoop.rimW/2;
      const rimRight=hoop.x+hoop.rimW/2;
      // Score only when the ball crosses the hoop opening while descending.
      if(!shotScored && ball.vy>0 && prevY<hoop.rimY && ball.y>=hoop.rimY &&
         ball.x>rimLeft+ball.r*.25 && ball.x<rimRight-ball.r*.25){
        score+=2; made++; shotScored=true; netPulse=1;
        addParticles(hoop.x,hoop.rimY,'#ffb35c',24);
        notify('SWISH! +2 POINTS'); updateUI();
        if(score>best){best=score;localStorage.setItem('bulletBallerBest',String(best));updateUI();}
        // Let the made shot travel through the net briefly, then return the ball.
        scoredReturnTimer=36;
      }

      // Soft rim response only at the two outer edges; keep the center open.
      const nearRimY=Math.abs(ball.y-hoop.rimY)<ball.r*.55+5;
      if(!shotScored && nearRimY && ball.vy>0){
        if(Math.abs(ball.x-rimLeft)<ball.r*.72){ball.vx=-Math.abs(ball.vx)*.55;ball.vy=-Math.abs(ball.vy)*.35;}
        else if(Math.abs(ball.x-rimRight)<ball.r*.72){ball.vx=Math.abs(ball.vx)*.55;ball.vy=-Math.abs(ball.vy)*.35;}
      }

      // If a basket was made, always return after the short scoring animation.
      if(scoredReturnTimer>0){
        scoredReturnTimer-=dt;
        if(scoredReturnTimer<=0){resetBall();return;}
      }

      // Missed shots: make a small court impact effect, then reset immediately.
      // Do not leave the ball inactive at a stale/off-screen coordinate.
      const floorY=H*.93;
      if(!shotScored && ball.y+ball.r>=floorY && ball.vy>0){
        addParticles(Math.max(ball.r,Math.min(W-ball.r,ball.x)),floorY,'#f3b36c',5);
        resetBall();
        return;
      }

      // Any missed shot leaving the play area returns immediately.
      if(!shotScored && (ball.y>H+20 || ball.x>W+30 || ball.x<-30 || shotAge>105)){
        resetBall();
        return;
      }
    }
    // Final failsafe: every launched ball must become ready for another shot.
    if(ball.active && shotAge>105){resetBall();}
  }
  function loop(now){
    if(!running||paused){loopActive=false;return;}
    loopActive=true;
    const dt=Math.min(2.2,(now-lastTime)/16.67||1);
    lastTime=now;
    try { update(dt); draw(); }
    catch(err) { console.error('Bullet Baller frame error:',err); resetBall(); draw(); }
    requestAnimationFrame(loop);
  }
  function roundedRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}

  function drawCourt(){
    const sky=ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,'#07172f');sky.addColorStop(.45,'#123e67');sky.addColorStop(.59,'#1b3551');sky.addColorStop(1,'#171d2a');
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    // Neon arcade wall panels and ambient glow
    const glow=ctx.createRadialGradient(W*.5,H*.18,5,W*.5,H*.18,W*.62);
    glow.addColorStop(0,'#1c7bb755');glow.addColorStop(1,'#06122600');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H*.62);
    ctx.save();ctx.shadowBlur=18;ctx.shadowColor='#21c8ff';ctx.strokeStyle='#22bfff';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,H*.09);ctx.lineTo(W,H*.09);ctx.stroke();
    ctx.shadowColor='#ff8b35';ctx.strokeStyle='#ff8b35';ctx.beginPath();ctx.moveTo(0,H*.55);ctx.lineTo(W,H*.55);ctx.stroke();ctx.restore();
    // gym wall panels
    ctx.fillStyle='#0a2543';ctx.fillRect(0,H*.09,W,H*.48);
    ctx.strokeStyle='#1b4c70';ctx.lineWidth=2;for(let x=0;x<W;x+=W/8){ctx.beginPath();ctx.moveTo(x,H*.09);ctx.lineTo(x,H*.57);ctx.stroke();}
    // Small arcade lights
    for(let i=0;i<9;i++){ctx.fillStyle=i%2?'#22cfff':'#ff9a3d';ctx.globalAlpha=.7;ctx.fillRect(W*(i+.25)/9,H*.13,Math.max(3,W*.006),5);}ctx.globalAlpha=1;
    // court floor
    ctx.fillStyle='#7a3b20';ctx.fillRect(0,H*.58,W,H*.42);
    const floor=ctx.createLinearGradient(0,H*.58,0,H);floor.addColorStop(0,'#d58a43');floor.addColorStop(.55,'#a9572b');floor.addColorStop(1,'#572c25');ctx.fillStyle=floor;ctx.fillRect(0,H*.58,W,H*.42);
    // Wood-plank perspective lines
    ctx.strokeStyle='#f7c17b55';ctx.lineWidth=1;
    for(let i=1;i<9;i++){const yy=H*(.58+i*i*.006);ctx.beginPath();ctx.moveTo(0,yy);ctx.lineTo(W,yy);ctx.stroke();}
    for(let i=0;i<9;i++){ctx.beginPath();ctx.moveTo(W*.5,H*.58);ctx.lineTo(W*i/8,H);ctx.stroke();}
    ctx.strokeStyle='#f8d2a1';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,H*.61);ctx.lineTo(W,H*.61);ctx.stroke();
    ctx.beginPath();ctx.ellipse(W*.5,H*.94,W*.36,H*.19,0,Math.PI,Math.PI*2);ctx.stroke();
    ctx.beginPath();ctx.moveTo(W*.7,H*.59);ctx.lineTo(W*.7,H);ctx.stroke();
    // backboard and hoop
    ctx.strokeStyle='#26384a';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(hoop.x+hoop.rimW*.58,H*.18);ctx.lineTo(hoop.x+hoop.rimW*.58,hoop.rimY+3);ctx.stroke();
    ctx.fillStyle='#f8fbff';ctx.strokeStyle='#43586c';ctx.lineWidth=3;roundedRect(hoop.x-hoop.rimW*.42,H*.16,hoop.rimW*.88,H*.19,5);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#d74e22';ctx.lineWidth=3;ctx.strokeRect(hoop.x-hoop.rimW*.12,H*.24,hoop.rimW*.3,H*.075);
    // Flexible net: it sways and stretches briefly after a made basket.
    const netTop=hoop.rimY+3, netBottom=hoop.rimY+H*.12;
    const netSwing=Math.sin((1-netPulse)*Math.PI*3)*netPulse*hoop.rimW*.11;
    ctx.strokeStyle='#f9f2e7';ctx.lineWidth=1.5;ctx.beginPath();
    ctx.moveTo(hoop.x-hoop.rimW*.39,netTop);
    ctx.quadraticCurveTo(hoop.x-hoop.rimW*.25+netSwing,netBottom*.83,hoop.x-hoop.rimW*.22+netSwing,netBottom);
    ctx.lineTo(hoop.x+hoop.rimW*.22+netSwing,netBottom);
    ctx.quadraticCurveTo(hoop.x+hoop.rimW*.25+netSwing,netBottom*.83,hoop.x+hoop.rimW*.39,netTop);ctx.stroke();
    for(let i=0;i<6;i++){const topX=hoop.x-hoop.rimW*.34+i*hoop.rimW*.136;const bottomX=hoop.x+(i-2.5)*hoop.rimW*.088+netSwing*(i/5-.5);ctx.beginPath();ctx.moveTo(topX,netTop);ctx.quadraticCurveTo((topX+bottomX)/2+netSwing*.25,netTop+(netBottom-netTop)*.55,bottomX,netBottom);ctx.stroke();}
    ctx.save();ctx.shadowBlur=18;ctx.shadowColor='#ff5b22';
    ctx.strokeStyle='#ff7a2d';ctx.lineWidth=6;ctx.beginPath();ctx.ellipse(hoop.x,hoop.rimY,hoop.rimW/2,7,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  function drawBall(x,y,r){
    ctx.save();ctx.translate(x,y);ctx.rotate(ball.rotation||0);
    ctx.fillStyle='#0003';ctx.beginPath();ctx.ellipse(3,r*.95,r*1.05,r*.3,0,0,Math.PI*2);ctx.fill();
    const g=ctx.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r*1.2);g.addColorStop(0,'#ffb35c');g.addColorStop(.6,'#f47b22');g.addColorStop(1,'#b94316');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#3a2119';ctx.lineWidth=Math.max(1.7,r*.09);ctx.beginPath();ctx.arc(0,0,r*.98,0,Math.PI*2);ctx.moveTo(-r,-r*.05);ctx.quadraticCurveTo(0,r*.3,r,-r*.05);ctx.moveTo(-r*.15,-r);ctx.quadraticCurveTo(r*.42,0,-r*.15,r);ctx.stroke();
    ctx.restore();
  }
  function draw(){
    if(!ctx)return;
    if(!ball) resetBall();
    ctx.clearRect(0,0,W,H);drawCourt();
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,3.5*p.life,0,Math.PI*2);ctx.fill();});ctx.globalAlpha=1;
    if(ball.active&&ball.trail){ball.trail.forEach((p,i)=>{ctx.globalAlpha=(i+1)/ball.trail.length*.18;ctx.fillStyle='#f47722';ctx.beginPath();ctx.arc(p.x,p.y,ball.r*(i+1)/ball.trail.length,0,Math.PI*2);ctx.fill();});ctx.globalAlpha=1;}
    if(dragging){
      const dx=ball.x-aim.x,dy=ball.y-aim.y;ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.setLineDash([7,6]);ctx.beginPath();ctx.moveTo(ball.x,ball.y);ctx.lineTo(ball.x+dx*1.5,ball.y+dy*1.5);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='#fff';ctx.font='bold 12px Arial';ctx.fillText('AIM & RELEASE',Math.min(W-100,ball.x+15),Math.max(20,ball.y-30));
    }
    if(!ball || !Number.isFinite(ball.x) || !Number.isFinite(ball.y) || !Number.isFinite(ball.r) || ball.r<=0){
      resetBall();
    }
    // Last-resort render recovery: inactive ball is always visible at spawn.
    if(!ball.active && !dragging){
      shotStartedAt=0;
      ball.x=W*.19; ball.y=H*.78;
      ball.r=Math.max(17,Math.min(24,W*.028));
    }
    drawBall(ball.x,ball.y,ball.r);
    // subtle hint if ball isn't in flight
    if(running&&!paused&&!ball.active&&!dragging){ctx.fillStyle='#fff';ctx.globalAlpha=.8;ctx.font='bold 12px Arial';ctx.fillText('DRAG BACK TO SHOOT',Math.max(10,ball.x-55),ball.y+ball.r+27);ctx.globalAlpha=1;}
  }

  // PWA install prompt
  let installPrompt=null;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;installBtn.hidden=false;});
  installBtn.addEventListener('click',async()=>{if(!installPrompt){notify('Use your browser menu to install this app.');return;}installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;installBtn.hidden=true;});
  window.addEventListener('appinstalled',()=>{installBtn.hidden=true;notify('Bullet Baller installed!');});
  window.addEventListener('resize',resize);
  resize();
})();