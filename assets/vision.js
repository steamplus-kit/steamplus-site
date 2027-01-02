/* SteamPlus Ecosystem Vision (/vision/) — interactive demos, filters & scroll-spy */
(() => {
  'use strict';

  function toast(msg) {
    if (typeof window.SPShowToast === 'function') window.SPShowToast(msg);
    else {
      const t = document.getElementById('toast');
      if (t) { t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2400); }
    }
  }

  async function copyText(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(msg || '已复制到剪贴板');
  }

  /* 1. Terminal demo */
  const termSteps = [
    {
      cmd: 'spx init deal-helper --template userscript --agent cursor',
      lines: [
        '◇ 加载模板 userscript（版本规约 v1.0）',
        '◇ 生成 spec 引用：steam-dom-spa / api-rate-limit / userscript-security',
        '✓ 项目已创建 deal-helper/，已写入 .cursor/skills/steamplus-userscript-creator',
        '',
        '下一步：在 Cursor 中对 AI 说「用 userscript-creator 实现购物车内跨区史低对比」'
      ]
    },
    {
      cmd: 'spx dev',
      lines: [
        '◇ 启动本地预览与 Steam 接口 Mock（零外网暴力请求）',
        '  ➜ 预览地址: http://localhost:5180/preview',
        '  ➜ Mock 场景: 已登录商店 / 未登录 / 429 限流降级 / 多货币',
        '✓ 热重载已就绪，修改 src/*.js 即时刷新预览'
      ]
    },
    {
      cmd: 'spx test',
      lines: [
        '◇ Playwright E2E：挂载 SPA 路由切换与核心交互 ........ PASS',
        '◇ 控制台检查：0 pageerror / 0 未捕获异常 ............... PASS',
        '◇ 网络审计：外联域名 [store.steampowered.com] ⊆ @connect 声明  PASS',
        '◇ 权限最小化：@grant 3 项均实际使用，无冗余权限 ....... PASS',
        '✓ 已生成详情页实拍截图 6 张与权限说明表（test-report/）'
      ]
    },
    {
      cmd: 'spx publish --github --market steamkit.cn',
      lines: [
        '◇ 打包 deal-helper-1.0.0.zip + deal-helper.user.js（sha256 已生成）',
        '✓ 已推送 GitHub tag v1.0.0 并创建不可变 Release',
        '✓ 已提交 steamkit.cn 同步接口（绑定仓库 deal-helper）',
        '➜ 审核策略：只读权限且 @connect 未扩大 → 进入自动审核通道',
        '★ 提交完成（耗时 38 秒）· 目标自动审核时效 < 10 分钟'
      ]
    }
  ];
  const termBody = document.getElementById('termBody');
  const termTabs = document.querySelectorAll('[data-term-step]');

  function renderTerm(idx) {
    const s = termSteps[idx] || termSteps[0];
    if (!termBody) return;
    termBody.textContent = '';
    const cmdEl = document.createElement('span');
    cmdEl.className = 'cmd';
    cmdEl.textContent = '$ ' + s.cmd + '\n';
    termBody.appendChild(cmdEl);
    s.lines.forEach((line, i) => {
      const span = document.createElement('span');
      if (line.startsWith('✓') || line.startsWith('★')) span.className = 'ok';
      else if (line.startsWith('◇')) span.className = 'dim';
      span.textContent = line + (i < s.lines.length - 1 ? '\n' : '');
      termBody.appendChild(span);
    });
    termTabs.forEach((btn, i) => btn.setAttribute('aria-selected', String(i === idx)));
  }
  termTabs.forEach(btn => {
    btn.addEventListener('click', () => renderTerm(Number(btn.getAttribute('data-term-step'))));
  });
  renderTerm(0);

  /* 2. AI-friendly install instruction generator */
  const agentMap = {
    cursor: { label: 'Cursor', dir: '.cursor/skills' },
    claude: { label: 'Claude Code', dir: '.claude/skills' },
    workbuddy: { label: 'WorkBuddy', dir: '.workbuddy/skills' },
    codebuddy: { label: 'CodeBuddy', dir: '.codebuddy/skills' },
    lingma: { label: '通义灵码', dir: '.lingma/skills' }
  };
  const agentSel = document.getElementById('aiAgentSel');
  const skillSel = document.getElementById('aiSkillSel');
  const aiPreview = document.getElementById('aiPreview');
  const copyAiBtn = document.getElementById('copyAiBtn');

  function buildPrompt() {
    if (!agentSel || !skillSel || !aiPreview) return '';
    const a = agentMap[agentSel.value] || agentMap.cursor;
    const sk = skillSel.value;
    const text = [
      '请帮我安装 SteamPlus 开发技能 `' + sk + '`（规划中示例 v1.0.0），目标环境是 ' + a.label + '。',
      '1) 如果本机已安装 spx CLI，执行：spx skill install ' + sk + ' --agent ' + agentSel.value + '；',
      '2) 如果没有 spx，请从 https://github.com/steamplus-kit/steamplus-skills/releases 下载 ' + sk + '.zip，解压到本项目的 ' + a.dir + '/' + sk + '/ 目录（若目录不存在请创建）。',
      '3) 安装后先阅读其中的 SKILL.md 与 INSTALL.md，并遵循它引用的 Steam 安全与限流 Specs。',
      '4) 然后帮我实现：〈请在这里描述你想要的 Steam 工具功能〉。'
    ].join('\n');
    aiPreview.textContent = text;
    return text;
  }
  if (agentSel && skillSel) {
    agentSel.addEventListener('change', buildPrompt);
    skillSel.addEventListener('change', buildPrompt);
    buildPrompt();
  }
  if (copyAiBtn) {
    copyAiBtn.addEventListener('click', () => {
      copyText(buildPrompt(), 'AI 安装指令已复制，粘贴到编码助手对话框即可（Skill 仓库规划中）');
    });
  }

  /* 3. Skills batch filter */
  const filterBtns = document.querySelectorAll('[data-skill-filter]');
  const skillCards = document.querySelectorAll('#skillGrid .skill-card');
  const skillCount = document.getElementById('skillCount');
  const labelMap = {
    all: '全部规划 Skill',
    '1': '第一批 · 0→1 核心 Skills',
    '2': '第二批 · 多端进阶 Skills',
    '3': '第三批 · 治理与增长 Skills'
  };
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.getAttribute('data-skill-filter');
      let n = 0;
      filterBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      skillCards.forEach(card => {
        const show = f === 'all' || card.getAttribute('data-batch') === f;
        card.hidden = !show;
        if (show) n++;
      });
      if (skillCount) skillCount.textContent = n + ' 个 · ' + (labelMap[f] || '') + '（规划中）';
    });
  });

  /* 4. Sticky nav: exact anchor offset, active state & stuck shadow */
  const navWrap = document.getElementById('vSubnavWrap');
  const navLinks = Array.from(document.querySelectorAll('.v-subnav a.v-subnav-link'));
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setActiveLink(id) {
    let changed = false;
    navLinks.forEach(a => {
      const on = a.getAttribute('href') === '#' + id;
      if (on && !a.classList.contains('is-active')) changed = true;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    const active = navLinks.find(a => a.getAttribute('href') === '#' + id);
    if (active && changed) {
      const nav = active.parentElement;
      if (nav && nav.scrollWidth > nav.clientWidth) {
        const left = active.offsetLeft - nav.clientWidth / 2 + active.offsetWidth / 2;
        nav.scrollTo({ left: Math.max(0, left), behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    }
  }

  function scrollToSection(target, smooth) {
    if (!target) return;
    const barH = navWrap ? navWrap.getBoundingClientRect().height : 0;
    const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - barH - 18);
    window.scrollTo({ top: y, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
  }

  function updateStuck() {
    if (navWrap) navWrap.classList.toggle('is-stuck', navWrap.getBoundingClientRect().top <= 1 && window.scrollY > 0);
  }

  navLinks.forEach(a => {
    a.addEventListener('click', e => {
      const id = (a.getAttribute('href') || '').slice(1);
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      setActiveLink(id);
      scrollToSection(target, true);
      if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + id);
    });
  });

  const brandLink = document.querySelector('.v-subnav-brand');
  if (brandLink) {
    brandLink.addEventListener('click', e => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      if (window.history && window.history.replaceState) window.history.replaceState(null, '', window.location.pathname);
    });
  }

  function alignInitialHash() {
    if (!window.location.hash || window.location.hash.length < 2) return;
    let id = window.location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch (_) {}
    const target = document.getElementById(id);
    if (target) { setActiveLink(id); scrollToSection(target, false); }
  }
  if (window.location.hash) {
    alignInitialHash();
    window.addEventListener('load', () => {
      alignInitialHash();
      setTimeout(alignInitialHash, 260);
    }, { once: true });
    setTimeout(alignInitialHash, 120);
  }

  if (navLinks.length) {
    const spyTargets = navLinks.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
    let ticking = false;
    const onScroll = () => {
      updateStuck();
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(() => {
          ticking = false;
          const barH = navWrap ? navWrap.getBoundingClientRect().height : 0;
          const line = barH + Math.max(40, window.innerHeight * 0.24);
          let current = spyTargets[0];
          for (const sec of spyTargets) {
            if (sec.getBoundingClientRect().top <= line) current = sec;
            else break;
          }
          if (current) setActiveLink(current.id);
        });
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

})();
