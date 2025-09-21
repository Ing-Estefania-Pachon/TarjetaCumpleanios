// app.js
(() => {
  const pokeballBtn = document.getElementById('pokeball');
  const inviteModal = document.getElementById('invite');
  const closeBtn = document.getElementById('closeBtn');
  const img = document.getElementById('pokeImg');
  const imgSkeleton = document.getElementById('imgSkeleton');
  const pokeNameEl = document.getElementById('pokeName');
  const typeBadges = document.getElementById('typeBadges');
  const confettiCanvas = document.getElementById('confettiCanvas');

  const anotherBtn = document.getElementById('anotherBtn');
  const shareBtn = document.getElementById('shareBtn');
  const copyBtn = document.getElementById('copyBtn');

  let pokemonList = null;
  let opening = false;

  // utils
  const rand = (min,max)=> Math.floor(Math.random()*(max-min+1))+min;
  const titleCase = s => s ? s.replace(/\b\w/g, c => c.toUpperCase()) : '';

  /* ===== Background decorative dots (pequeños puntos amarillos) */
  function createBackgroundDots(n = 18){
    const container = document.querySelector('.page-bg');
    for(let i=0;i<n;i++){
      const d = document.createElement('div');
      d.className = 'bg-dot';
      const size = rand(6,12);
      d.style.width = d.style.height = size + 'px';
      d.style.background = '#ffd54d';
      d.style.borderRadius = '50%';
      d.style.position = 'fixed';
      d.style.left = rand(2,96) + 'vw';
      d.style.top = rand(2,92) + 'vh';
      d.style.zIndex = 0;
      d.style.opacity = (Math.random()*0.6 + 0.25).toFixed(2);
      d.style.boxShadow = '0 0 8px rgba(255,213,77,0.6)';
      container.appendChild(d);
    }
  }

  /* ===== PokéAPI helpers (con caching) ===== */
  async function fetchList(){
    if(pokemonList) return pokemonList;
    const cacheKey = 'poke-list';
    const cached = sessionStorage.getItem(cacheKey);
    if(cached){
      try{ pokemonList = JSON.parse(cached); return pokemonList; }catch(e){}
    }
    // Nota: si el límite es muy grande el primer request puede tardar; aquí se mantiene la lógica original.
    const res = await fetch('https://pokeapi.co/api/v2/pokemon?limit=100000&offset=0');
    if(!res.ok) throw new Error('No se pudo obtener lista Pokémon');
    const data = await res.json();
    pokemonList = data.results.map(r => r.url);
    sessionStorage.setItem(cacheKey, JSON.stringify(pokemonList));
    return pokemonList;
  }
  function idFromUrl(url){
    const m = url.match(/\/pokemon\/(\d+)\//);
    return m ? Number(m[1]) : null;
  }

  async function fetchPokemonRandom(){
    const list = await fetchList();
    const url = list[rand(0, list.length-1)];
    const id = idFromUrl(url) || rand(1, 1025);
    return fetchPokemonById(id);
  }

  async function fetchPokemonById(id){
    const pRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
    const sRes = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`).catch(()=>null);
    if(!pRes.ok) throw new Error('Error cargando Pokémon');
    const p = await pRes.json();
    let displayName = p.name;
    if(sRes && sRes.ok){
      const species = await sRes.json();
      const es = species.names?.find(n => n.language?.name === 'es');
      if(es) displayName = es.name;
    }
    const imgUrl = p.sprites?.other?.['official-artwork']?.front_default ||
                   p.sprites?.other?.dream_world?.front_default ||
                   p.sprites?.front_default || '';
    const types = (p.types || []).map(t => t.type.name);
    return {id:p.id, name:displayName, imgUrl, types};
  }

  function setLoading(state){
    if(state){
      img.style.visibility = 'hidden';
      imgSkeleton.style.display = 'block';
    }else{
      img.style.visibility = 'visible';
      imgSkeleton.style.display = 'none';
    }
  }

  /* ===== Canvas Confetti (performante) ===== */
  const ctx = confettiCanvas.getContext('2d');
  let DPR = Math.max(window.devicePixelRatio || 1, 1);
  let cw = 0, ch = 0;
  function resizeCanvas(){
    DPR = Math.max(window.devicePixelRatio || 1, 1);
    cw = window.innerWidth;
    ch = window.innerHeight;
    confettiCanvas.width = Math.floor(cw * DPR);
    confettiCanvas.height = Math.floor(ch * DPR);
    confettiCanvas.style.width = cw + 'px';
    confettiCanvas.style.height = ch + 'px';
    ctx.setTransform(DPR,0,0,DPR,0,0);
  }
  window.addEventListener('resize', resizeCanvas, {passive:true});
  resizeCanvas();

  const COLORS = ['#ff1c1c','#ffd33d','#98e28a','#7ab6ff','#b69bff','#ff9be5','#29d398'];
  const MAX_PARTICLES = 300;
  const pool = [];
  const active = [];

  // Particle factory / pool
  function createParticle(){
    return {
      x:0,y:0,vx:0,vy:0,size:8,tilt:0,color:'#fff',
      rot:0, spin:0, lifetime:0, age:0, alive:false, drag:0.995
    };
  }
  // init pool
  for(let i=0;i<MAX_PARTICLES;i++) pool.push(createParticle());

  function spawnConfetti(count = 120, originX = null, originY = null){
    // origin in px (document coords). If null, spawn from top center area.
    const now = performance.now();
    const x0 = originX == null ? (cw * 0.5) : originX;
    const y0 = originY == null ? (ch * 0.28) : originY;
    for(let i=0;i<count;i++){
      if(active.length >= MAX_PARTICLES) break;
      const p = pool.length ? pool.pop() : createParticle();
      p.alive = true;
      p.age = 0;
      p.lifetime = rand(1400, 2600);
      p.size = rand(6,14);
      p.x = x0 + rand(-120, 120);
      p.y = y0 + rand(-40, 40);
      p.vx = (Math.random() * 10 - 5);
      p.vy = (Math.random() * -8 - 1);
      p.spin = (Math.random() * 0.2 - 0.1);
      p.rot = Math.random() * Math.PI * 2;
      p.color = COLORS[rand(0, COLORS.length-1)];
      p.tilt = Math.random() * 12 - 6;
      p.drag = 0.995 - Math.random()*0.002;
      p.gravity = 0.16 + Math.random()*0.14;
      active.push(p);
    }
    startLoop();
  }

  let rafId = null;
  let lastTime = performance.now();
  function startLoop(){
    if(rafId) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }
  function stopLoop(){
    if(rafId){ cancelAnimationFrame(rafId); rafId = null; }
    clearCanvas();
  }
  function clearCanvas(){
    ctx.clearRect(0,0,cw,ch);
  }

  function loop(now){
    const dt = Math.min(40, now - lastTime);
    lastTime = now;

    ctx.clearRect(0,0,cw,ch);

    for(let i = active.length - 1; i >= 0; i--){
      const p = active[i];
      p.age += dt;
      if(p.age >= p.lifetime || p.y - p.size > ch + 50){
        // recycle
        p.alive = false;
        pool.push(p);
        active.splice(i,1);
        continue;
      }
      // physics
      p.vy += p.gravity * (dt / 16);
      p.vx *= p.drag;
      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);
      p.rot += p.spin * (dt / 16);

      // fade factor
      const lifeFactor = 1 - (p.age / p.lifetime);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const w = p.size;
      const h = p.size * 0.6;
      // alpha
      ctx.globalAlpha = Math.max(0, Math.min(1, lifeFactor));
      // draw rectangle as confetti piece
      ctx.fillStyle = p.color;
      ctx.fillRect(-w/2, -h/2, w, h);
      ctx.restore();
    }

    if(active.length > 0){
      rafId = requestAnimationFrame(loop);
    } else {
      stopLoop();
    }
  }

  function triggerConfetti(burst = 120){
    // spawn in a couple of micro-bursts for nicer spread
    const modalRect = document.querySelector('.invite-card')?.getBoundingClientRect();
    let originX = window.innerWidth/2, originY = window.innerHeight * 0.28;
    if(modalRect){
      originX = modalRect.left + modalRect.width * 0.5;
      originY = modalRect.top + modalRect.height * 0.12;
    }
    const groups = 3;
    const perGroup = Math.ceil(burst / groups);
    for(let g=0; g<groups; g++){
      setTimeout(()=> spawnConfetti(perGroup, originX + rand(-60,60), originY + rand(-40,40)), g * 80);
    }
  }

  function clearConfetti(){
    active.length = 0;
    pool.length = 0;
    for(let i=0;i<MAX_PARTICLES;i++) pool.push(createParticle());
    stopLoop();
  }

  /* ===== Update card with Pokémon data ===== */
  function updateCard(pk){
    pokeNameEl.textContent = titleCase(pk.name);
    if(pk.imgUrl){
      img.src = pk.imgUrl;
      img.alt = `Imagen de ${pk.name}`;
    } else {
      img.removeAttribute('src');
      img.alt = 'Imagen no disponible';
    }
    typeBadges.innerHTML = '';
    (pk.types || []).forEach(t=>{
      const s = document.createElement('span');
      s.className = `badge badge--${t}`;
      s.textContent = t;
      typeBadges.appendChild(s);
    });
  }

  /* ===== Reveal flow ===== */
 // helper: precarga con timeout para no colgarse si falla la descarga
function preloadImage(url, timeout = 2000){
  return new Promise((resolve) => {
    if(!url) return resolve(false);
    const tmp = new Image();
    let done = false;
    const finish = (ok) => { if(done) return; done = true; resolve(!!ok); };
    tmp.onload  = () => finish(true);
    tmp.onerror = () => finish(false);
    tmp.src = url;
    // fallback para no esperar indefinidamente
    setTimeout(() => finish(false), timeout);
  });
}

async function revealRandom(){
  try{
    setLoading(true);                 // muestra skeleton
    const pk = await fetchPokemonRandom();

    // Actualizar nombre y tipos inmediatamente (evita flash de texto)
    pokeNameEl.textContent = titleCase(pk.name);
    typeBadges.innerHTML = '';
    (pk.types || []).forEach(t=>{
      const s = document.createElement('span');
      s.className = `badge badge--${t}`;
      s.textContent = t;
      typeBadges.appendChild(s);
    });

    // precargar imagen (espera corta, ej. 2s) antes de cambiar el src visible
    const ok = await preloadImage(pk.imgUrl, 2000);

    if(ok){
      // asigna la imagen sólo cuando ya está en cache del navegador
      img.setAttribute('aria-busy','true');   // oculta con CSS hasta que se muestre
      img.src = pk.imgUrl;
      img.alt = `Imagen de ${pk.name}`;
      // aseguramos que el browser ha renderizado la nueva imagen antes de mostrarla
      img.decode ? await img.decode().catch(()=>{}) : null;
      img.setAttribute('aria-busy','false');
    } else {
      // fallback: mostrar src igual (no bloquea), o usar una imagen local placeholder
      img.src = pk.imgUrl || 'assets/no-image.png';
      img.alt = `Imagen de ${pk.name}`;
      img.setAttribute('aria-busy','false');
    }

    // ocultar skeleton y mostrar imagen
    setLoading(false);

    // pequeña animación de entrada
    img.style.transform = 'translateY(-6px) scale(1.02)';
    setTimeout(()=> img.style.transform = 'translateY(0) scale(1)', 380);

    // confeti: disparo principal (rápido y performante)
    triggerConfetti(100);

  }catch(err){
    console.error('revealRandom error', err);
    setLoading(false);
  }
}


  /* ===== Pokeball click behaviour: quick shake then open modal ===== */
  function openSequence(){
    if(opening) return;
    opening = true;

    // Apply focus styling and shake animation
    pokeballBtn.classList.add('shake');

    const onAnimEnd = (e) => {
      // ensure responding to our shake animation
      if(e.animationName !== 'pokeball-shake') return;
      pokeballBtn.removeEventListener('animationend', onAnimEnd);
      pokeballBtn.classList.remove('shake');
      pokeballBtn.classList.add('open');

      // show modal
      inviteModal.classList.add('show');
      inviteModal.setAttribute('aria-hidden','false');
      document.body.classList.add('modal-open'); // can be used to disable scroll if needed

      // reveal pokemon and confetti
      revealRandom();
    };
    pokeballBtn.addEventListener('animationend', onAnimEnd);
  }

  /* ===== Close modal ===== */
  function closeModal(){
    inviteModal.classList.remove('show');
    inviteModal.setAttribute('aria-hidden','true');
    pokeballBtn.classList.remove('open');
    document.body.classList.remove('modal-open');
    opening = false;
    // stop confetti cleanly
    clearConfetti();
  }

  /* ===== Buttons: otro, compartir, copiar ===== */
  anotherBtn.addEventListener('click', async ()=>{
    anotherBtn.disabled = true;
    await revealRandom();
    anotherBtn.disabled = false;
  });

  // shareBtn.addEventListener('click', async ()=>{
  //   const text = buildShareText();
  //   if(navigator.share){
  //     try{ await navigator.share({ title: 'Invitación Pokémon', text }); }
  //     catch(_){ /* usuario canceló o no soporta */ }
  //   } else {
  //     try {
  //       await navigator.clipboard.writeText(text);
  //       shareBtn.textContent = '¡Copiado! ✅';
  //       setTimeout(()=> shareBtn.textContent = '📤 Compartir', 1200);
  //     } catch(e){}
  //   }
  // });

  // copyBtn.addEventListener('click', async ()=>{
  //   try{
  //     await navigator.clipboard.writeText(buildShareText());
  //     copyBtn.textContent = '¡Copiado! ✅';
  //     setTimeout(()=> copyBtn.textContent = '📋 Copiar texto', 1200);
  //   }catch(e){}
  // });

  function buildShareText(){
    const host = document.getElementById('hostName').textContent.trim();
    const date = document.getElementById('partyDate').textContent.trim();
    const time = document.getElementById('partyTime').textContent.trim();
    const place = document.getElementById('partyPlace').textContent.trim();
    const dress = document.getElementById('dressCode').textContent.trim();
    const rsvp = document.getElementById('rsvp').textContent.trim();
    const pName = pokeNameEl.textContent.trim() || 'Pokémon';
    return `🎉 Invitación al cumple de ${host}\n⭐ Invitad@ especial: ${pName}\n📅 ${date} • ⏰ ${time}\n📍 ${place}\n👕 ${dress}\n📱 Confirma: ${rsvp}\n\n¡Te esperamos para atraparlos a todos!`;
  }

  /* ===== Event listeners ===== */
  pokeballBtn.addEventListener('click', openSequence);
  pokeballBtn.addEventListener('keydown', (e) => {
    if(e.code === 'Enter' || e.code === 'Space'){ e.preventDefault(); openSequence(); }
  });

  closeBtn.addEventListener('click', closeModal);
  inviteModal.addEventListener('click', (e) => {
    // cerrar al hacer click fuera del card
    if(e.target === inviteModal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if(e.key === 'Escape' && inviteModal.classList.contains('show')) closeModal();
  });

  /* ===== Initialize UI ===== */
  function init(){
    createBackgroundDots(18);
    setLoading(false);
    // placeholder image small until loaded
    img.src = '';
    // ensure canvas sized
    resizeCanvas();
  }

  init();
})();
