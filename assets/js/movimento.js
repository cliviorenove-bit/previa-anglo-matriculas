/* movimento.js — motor leve dos sites de matrícula do Anglo (degrau 1 da /siteskroll: JS puro + CSS).
   Regras da casa: só transform/opacity/clip-path; estado escondido só com a classe .js no modo completo;
   modo calmo pelo botão "Reduzir animações" (guardado no localStorage). O prefers-reduced-motion do
   sistema NÃO desliga nada aqui: o opt-out é o botão. Um motor por elemento. */
(() => {
  const raiz = document.documentElement;
  const calmo = () => raiz.dataset.movimento === 'calmo';

  /* 1. Botão "Reduzir animações" */
  const botoes = document.querySelectorAll('[data-botao-movimento]');
  const pintar = () => botoes.forEach((b) => b.setAttribute('aria-pressed', String(calmo())));
  botoes.forEach((b) => b.addEventListener('click', () => {
    raiz.dataset.movimento = calmo() ? 'completo' : 'calmo';
    try { localStorage.setItem('movimento', raiz.dataset.movimento); } catch (e) {}
    pintar();
    medir();
    progresso();
  }));
  pintar();

  /* 2. Revelar ao entrar na tela */
  const revelar = new IntersectionObserver((itens) => {
    itens.forEach((it) => {
      if (!it.isIntersecting) return;
      it.target.classList.add('visto');
      revelar.unobserve(it.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  document.querySelectorAll('[data-revela]').forEach((el) => revelar.observe(el));

  /* 3. Contadores: o número final já está no HTML; ao aparecer, conta de 0 até ele */
  const fmt = (n, casas) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const contar = (el) => {
    const alvo = parseFloat(el.dataset.conta);
    if (Number.isNaN(alvo) || calmo()) return;
    const casas = Number(el.dataset.casas || 0);
    const t0 = performance.now();
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / 1600);
      el.textContent = fmt(alvo * (1 - Math.pow(1 - p, 3)), casas);
      if (p < 1) requestAnimationFrame(passo); else el.textContent = fmt(alvo, casas);
    };
    requestAnimationFrame(passo);
  };
  const contadores = new IntersectionObserver((itens) => {
    itens.forEach((it) => { if (it.isIntersecting) { contar(it.target); contadores.unobserve(it.target); } });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-conta]').forEach((el) => contadores.observe(el));

  /* 4. Progresso de rolagem: cada [data-progresso] recebe --p de 0 a 1.
        modos: "passa" (do topo da seção entrando embaixo até sair em cima), "preso" (seção alta com palco sticky),
        "topo" (de 0 quando o topo da página está no início até 1 quando a seção sai). No calmo, --p = data-calmo. */
  const elems = [...document.querySelectorAll('[data-progresso]')];
  const trilhos = [...document.querySelectorAll('.galeria')];
  function medir() {
    trilhos.forEach((g) => {
      const trilho = g.querySelector('.trilho');
      if (!trilho) return;
      const dist = Math.max(0, trilho.scrollWidth - innerWidth + Math.max(24, (innerWidth - 1200) / 2));
      g.style.setProperty('--dist', `${Math.round(dist)}px`);
      const n = trilho.children.length;
      g.style.setProperty('--altura-galeria', `${Math.round(100 + (dist / innerHeight) * 100 + 20)}svh`);
      g.dataset.n = n;
    });
  }
  let pendente = false;
  function progresso() {
    pendente = false;
    const vh = innerHeight;
    elems.forEach((el) => {
      if (calmo()) { el.style.setProperty('--p', el.dataset.calmo ?? '1'); return; }
      const r = el.getBoundingClientRect();
      const modo = el.dataset.progresso;
      let p;
      if (modo === 'preso') p = (-r.top) / Math.max(1, r.height - vh);
      else if (modo === 'topo') p = (-r.top) / Math.max(1, r.height);
      else if (modo === 'entra') p = (vh - r.top) / (vh * 0.75);
      else p = (vh - r.top) / (r.height + vh);
      p = Math.max(0, Math.min(1, p));
      el.style.setProperty('--p', p.toFixed(4));
      if (el.dataset.etapas !== undefined) {
        const itens = el.querySelectorAll('[data-etapa]');
        itens.forEach((li, i) => li.classList.toggle('aceso', p >= (i + 0.2) / itens.length));
      }
    });
  }
  const agendar = () => { if (!pendente) { pendente = true; requestAnimationFrame(progresso); } };
  addEventListener('scroll', () => { agendar(); atualizarTopo(); }, { passive: true });
  addEventListener('resize', () => { medir(); agendar(); });
  addEventListener('load', () => { medir(); agendar(); });
  medir();
  progresso();

  /* 5. Camadas que seguem o ponteiro (herói). Só mouse e modo completo. */
  const finoPonteiro = matchMedia('(hover: hover) and (pointer: fine)');
  document.querySelectorAll('[data-ponteiro]').forEach((el) => {
    let raf = 0;
    const definir = (x, y) => { el.style.setProperty('--px', x.toFixed(3)); el.style.setProperty('--py', y.toFixed(3)); };
    el.addEventListener('pointermove', (e) => {
      if (!finoPonteiro.matches || calmo()) return;
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 2 - 1;
      const y = ((e.clientY - r.top) / r.height) * 2 - 1;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => definir(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))));
    });
    el.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); definir(0, 0); });
  });

  /* 6. Topo sólido depois do herói e barra de ação no celular */
  const heroi = document.querySelector('[data-heroi]');
  const final = document.querySelector('[data-cta-final]');
  const topo = document.querySelector('.topo');
  const barra = document.querySelector('.barra-cta');
  let heroiVisivel = !!heroi, finalVisivel = false;
  const atualizar = () => {
    topo?.classList.toggle('topo--solido', scrollY > 16 || !heroi);
    if (barra) {
      const mostrar = !heroiVisivel && !finalVisivel;
      barra.classList.toggle('barra-cta--ativa', mostrar);
      barra.toggleAttribute('inert', !mostrar);
    }
  };
  if (heroi) new IntersectionObserver(([it]) => { heroiVisivel = it.isIntersecting; atualizar(); }, { rootMargin: '-120px 0px 0px 0px' }).observe(heroi);
  const vistos = new Set();
  const obsFim = new IntersectionObserver((itens) => { itens.forEach((it) => (it.isIntersecting ? vistos.add(it.target) : vistos.delete(it.target))); finalVisivel = vistos.size > 0; atualizar(); });
  [final, document.querySelector('.rodape')].filter(Boolean).forEach((el) => obsFim.observe(el));
  atualizar();
  function atualizarTopo() { topo?.classList.toggle('topo--solido', scrollY > 16 || !heroi); }

  /* 7. Menu do celular */
  const abre = document.querySelector('[data-menu-abre]');
  const menu = document.getElementById('menu-principal');
  if (abre && menu) {
    const fechar = () => { abre.setAttribute('aria-expanded', 'false'); menu.classList.remove('menu--aberto'); };
    abre.addEventListener('click', () => {
      const aberto = abre.getAttribute('aria-expanded') === 'true';
      abre.setAttribute('aria-expanded', String(!aberto));
      menu.classList.toggle('menu--aberto', !aberto);
    });
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', fechar));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
  }

  /* 8. Galeria: o foco do teclado nunca fica fora da tela */
  document.querySelectorAll('.trilho').forEach((t) => t.addEventListener('focusin', (e) => e.target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })));

  /* 9. Filtro por categoria na lista de artigos */
  document.querySelectorAll('[data-filtros]').forEach((grupo) => {
    const itens = document.querySelectorAll('[data-cat]');
    grupo.querySelectorAll('[data-filtro]').forEach((b) => b.addEventListener('click', () => {
      const cat = b.dataset.filtro;
      grupo.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      itens.forEach((it) => { it.hidden = cat !== 'todas' && it.dataset.cat !== cat; });
    }));
  });

  /* 10. Voltar ao topo: aparece quando o rodapé chega à tela */
  const volta = document.querySelector('[data-volta-topo]');
  const rodape = document.querySelector('.rodape');
  if (volta && rodape) {
    new IntersectionObserver(([it]) => {
      volta.classList.toggle('volta-topo--ativa', it.isIntersecting);
      volta.toggleAttribute('inert', !it.isIntersecting);
    }, { rootMargin: '0px 0px 120px 0px' }).observe(rodape);
    volta.addEventListener('click', () => {
      scrollTo({ top: 0, behavior: calmo() ? 'auto' : 'smooth' });
      document.querySelector('.marca')?.focus({ preventScroll: true });
    });
  }

  /* 11. Ano no rodapé */
  document.querySelectorAll('[data-ano]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
