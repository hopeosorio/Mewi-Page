export function initFooterPearls() {
  const container = document.getElementById('footer-pearls');
  if (!container) return;

  const isMobile = window.innerWidth < 768;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Knob de oscuridad de la tapioca. Rango de brillo aplicado al sprite.
  // Esfera6 ya es oscura de origen: bajar de ~0.6 la aplana a negro y mata el
  // brillo especular.
  const BRIGHT_MIN = 0.7;
  const BRIGHT_RANGE = 0.3;    // → 0.70 .. 1.00 (el horneado solo oscurece)
  // Las perlas difuminadas del fondo no usan el sprite sino un gradiente
  // propio, por eso llevan su propio rango.
  const BG_BRIGHT_MIN = 0.25;
  const BG_BRIGHT_RANGE = 0.35;

  function makeCanvas(z) {
    const c = document.createElement('canvas');
    c.style.cssText = `position:absolute;bottom:0;left:0;width:100%;height:100%;pointer-events:none;z-index:${z};`;
    container.appendChild(c);
    return c;
  }

  // ---- Capa 1 (z2): perlas de fondo difuminadas. Se dibujan UNA vez. ----
  // Un canvas por nivel de desenfoque, aplicado con `filter` de CSS y no con
  // ctx.filter: Canvas2D.filter no existe en Safari iOS < 18 y se ignora sin
  // error — ahí las perlas de fondo salían con borde duro.
  const bgLayers = [
    { count: isMobile ? 60 : 150, bottomRange: [80, 250], sizeMin: 15, sizeMax: 35, opacity: 0.35, blur: 3 },
    { count: isMobile ? 40 : 100, bottomRange: [150, 350], sizeMin: 10, sizeMax: 25, opacity: 0.2, blur: 6 },
    { count: isMobile ? 25 : 70, bottomRange: [200, 400], sizeMin: 5, sizeMax: 15, opacity: 0.12, blur: 8 },
    { count: isMobile ? 20 : 55, bottomRange: [300, 450], sizeMin: 3, sizeMax: 10, opacity: 0.08, blur: 1 },
  ];

  const bgCanvases = bgLayers.map(layer => {
    const c = makeCanvas(2);
    c.style.filter = `blur(${layer.blur}px)`;
    return c;
  });

  function drawBgPearls() {
    bgLayers.forEach((layer, li) => {
      const canvas = bgCanvases[li];
      const ctx = canvas.getContext('2d');
      canvas.width = container.offsetWidth;
      canvas.height = container.offsetHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (let i = 0; i < layer.count; i++) {
        const size = Math.random() * (layer.sizeMax - layer.sizeMin) + layer.sizeMin;
        const x = Math.random() * (canvas.width + size * 2) - size;
        const bottomPx = Math.random() * (layer.bottomRange[1] - layer.bottomRange[0]) + layer.bottomRange[0];
        const y = canvas.height - bottomPx;
        const brightness = BG_BRIGHT_MIN + Math.random() * BG_BRIGHT_RANGE;

        ctx.globalAlpha = layer.opacity - Math.random() * 0.05;
        const grad = ctx.createRadialGradient(x - size * 0.3, y - size * 0.3, size * 0.05, x, y, size * 0.5);
        const hi = Math.round(40 + brightness * 40);
        const mid = Math.round(15 + brightness * 20);
        const dark = Math.round(5 + brightness * 10);
        // Canales sesgados a cálido: en gris neutro la neblina se lee como
        // polvo en vez de té.
        grad.addColorStop(0, `rgb(${hi + 30}, ${hi + 14}, ${hi - 2})`);
        grad.addColorStop(0.4, `rgb(${mid + 22}, ${mid + 9}, ${mid - 2})`);
        grad.addColorStop(1, `rgb(${dark + 6}, ${dark - 1}, ${dark - 6})`);
        ctx.beginPath();
        ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  }

  // ---- Sprites pre-horneados por bucket de brillo ----
  // El brillo va DENTRO del bitmap. `filter` por elemento obliga al navegador a
  // rasterizar cada perla aparte; horneado, la perla animada es una textura pura
  // que el compositor mueve sin tocar el hilo principal.
  const SPRITE = Math.round(72 * dpr);
  const BUCKETS = 4;       // niveles de brillo
  const ROTATIONS = 8;     // giros del sprite → el reflejo especular cae en
                           // distinto lado de cada perla. Sin esto el montón se
                           // lee como el mismo PNG pegado N veces.
  const VARIANTS = BUCKETS * ROTATIONS;
  const spriteURLs = [];   // data URL, para las perlas animadas del DOM

  function bakeSprites(img) {
    for (let i = 0; i < BUCKETS; i++) {
      const b = BRIGHT_MIN + (i / (BUCKETS - 1)) * BRIGHT_RANGE;
      for (let r = 0; r < ROTATIONS; r++) {
        const c = document.createElement('canvas');
        c.width = c.height = SPRITE;
        const cc = c.getContext('2d');
        cc.translate(SPRITE / 2, SPRITE / 2);
        cc.rotate((r / ROTATIONS) * Math.PI * 2);
        cc.drawImage(img, -SPRITE / 2, -SPRITE / 2, SPRITE, SPRITE);
        // Negro al (1-b) con source-atop = multiplicar RGB por b, o sea
        // brightness(b), pero sin ctx.filter (roto en Safari iOS < 18) y
        // respetando el alpha del sprite.
        cc.setTransform(1, 0, 0, 1, 0, 0);
        cc.globalCompositeOperation = 'source-atop';
        cc.globalAlpha = 1 - b;
        cc.fillStyle = '#000';
        cc.fillRect(0, 0, SPRITE, SPRITE);
        spriteURLs.push(c.toDataURL());
      }
    }
  }
  const randomBucket = () => Math.floor(Math.random() * VARIANTS);

  // ---- Capa 4 (z50): pila del fondo, imagen horneada. ----
  // Antes eran 450 sprites dibujados a canvas en cada init/resize. Una sola
  // imagen: ese presupuesto se gasta en perlas animadas.
  const pile = document.createElement('img');
  pile.src = '/brand/pila-tapioca.webp';
  pile.alt = '';
  // cover + anclaje abajo: la pila conserva su tamaño real en vez de encogerse
  // con el ancho de pantalla. El offset X aleatorio evita que en móvil se vea
  // siempre el mismo recorte.
  pile.style.cssText = 'position:absolute;bottom:0;left:0;width:100%;height:500px;' +
    'object-fit:cover;object-position:' + (20 + Math.random() * 60).toFixed(0) + '% bottom;' +
    'pointer-events:none;z-index:50;';
  container.appendChild(pile);

  // ---- Capa 3 (z48/49): perlas animadas. Divs con keyframe CSS de transform. ----
  // Sin JS por frame: el compositor las mueve solo. Por eso no vibran en móvil.
  // z < 30 a propósito: los vasos van en z30, así las perlas animadas pasan por
  // DETRÁS de la bebida donde se empalman. La pila horneada sigue en z50.
  const domLayers = [
    { count: isMobile ? 70 : 140, bottomRange: [10, 80], sizeMin: 35, sizeMax: 55, opacity: 1, speedMult: 0.8, z: 29 },
    { count: isMobile ? 50 : 110, bottomRange: [30, 150], sizeMin: 30, sizeMax: 48, opacity: 0.96, speedMult: 1.2, z: 28 },
  ];

  function buildDomPearls() {
    const frag = document.createDocumentFragment();
    domLayers.forEach(layer => {
      for (let i = 0; i < layer.count; i++) {
        const size = Math.random() * (layer.sizeMax - layer.sizeMin) + layer.sizeMin;
        const pearl = document.createElement('div');
        pearl.className = 'footer-pearl';
        pearl.style.cssText =
          `width:${size}px;height:${size}px;` +
          `left:${Math.random() * 115 - 7.5}%;` +
          `bottom:${Math.random() * (layer.bottomRange[1] - layer.bottomRange[0]) + layer.bottomRange[0]}px;` +
          `opacity:${layer.opacity - Math.random() * 0.08};z-index:${layer.z};` +
          `background-image:url(${spriteURLs[randomBucket()]});` +
          `will-change:transform;` +
          `animation-duration:${(12 + Math.random() * 10) / layer.speedMult}s;` +
          `animation-delay:${Math.random() * -20}s;`;
        frag.appendChild(pearl);
      }
    });
    container.appendChild(frag);

    // Pausa las animaciones con el footer fuera de viewport.
    const pearls = container.querySelectorAll('.footer-pearl');
    new IntersectionObserver((entries) => {
      const state = entries[0].isIntersecting ? 'running' : 'paused';
      pearls.forEach(p => { p.style.animationPlayState = state; });
    }, { threshold: 0 }).observe(container);
  }

  const pearlImg = new Image();
  pearlImg.onload = () => {
    bakeSprites(pearlImg);
    buildDomPearls();
  };
  pearlImg.src = '/brand/Esfera6.webp';

  drawBgPearls();

  let resizeTimer;
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    // Móvil: la barra de URL cambia solo el ALTO → redibujar re-randomiza las
    // perlas (salto brusco). Ignoramos resizes de solo alto.
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      drawBgPearls();
    }, 200);
  });

  // ---- Vasos flotantes (2 imgs DOM con animación CSS) ----
  ['/images/productos/mewi-1.webp', '/images/productos/mewi-12.webp'].forEach((src, i) => {
    const prod = document.createElement('img');
    prod.src = src;
    prod.className = 'footer-product-float';
    prod.loading = 'lazy';
    const size = isMobile ? 240 : 380;
    const leftPositions = isMobile ? [-8, 54] : [5, 72];
    const bottomBase = isMobile ? 20 : -35;
    Object.assign(prod.style, {
      width: `${size}px`,
      left: `${leftPositions[i]}%`,
      bottom: `${bottomBase + Math.random() * 20}px`,
      zIndex: 30,
      animationDuration: `${12 + Math.random() * 6}s`,
      animationDelay: `${Math.random() * -15}s`,
      filter: 'drop-shadow(0 20px 40px rgba(0,0,0,0.3))'
    });
    container.appendChild(prod);
  });
}
