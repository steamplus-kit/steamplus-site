/* SteamPlus shared sub-page behaviors: starfield, config links, copy buttons, feedback builder. */
(() => {
  'use strict';
  const GITHUB_REPO = 'https://github.com/steamplus-kit/SteamPlus-Crx';
  const CFG = window.SP_SITE_CONFIG || {};

  // Bind download links injected from deployment config
  document.querySelectorAll('[data-sp-download]').forEach(el => {
    if (CFG.downloadUrl) el.href = CFG.downloadUrl;
  });
  document.querySelectorAll('[data-sp-version]').forEach(el => {
    if (CFG.version) el.textContent = 'v' + CFG.version;
  });

  // Toast helper
  const toast = document.getElementById('toast');
  let toastTimer = null;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  window.SPShowToast = showToast;

  // Copy buttons with data-copy-target or data-copy-text
  document.querySelectorAll('[data-copy-text]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-text') || '';
      try {
        await navigator.clipboard.writeText(text);
        showToast('已复制：' + (text.length > 40 ? text.slice(0, 40) + '…' : text));
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); ta.remove();
        showToast('已复制');
      }
    });
  });

  // Feedback page logic
  const form = document.getElementById('fbForm');
  if (form) {
    const $ = id => document.getElementById(id);
    const fields = {
      title: $('fbTitle'), version: $('fbVersion'), browser: $('fbBrowser'),
      browserVer: $('fbBrowserVer'), module: $('fbModule'), pageUrl: $('fbPageUrl'), desc: $('fbDesc'),
    };
    if (fields.version && CFG.version && !fields.version.value) fields.version.value = CFG.version;
    // Try fetching live published version to prefill version placeholder
    if (CFG.feedUrl) {
      fetch(CFG.feedUrl, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => {
        if (d && d.version && fields.version && !fields.version.dataset.touched) fields.version.placeholder = d.version;
      }).catch(() => {});
      fields.version.addEventListener('input', () => { fields.version.dataset.touched = '1'; });
    }

    function typeVal() {
      const c = form.querySelector('input[name="fbType"]:checked');
      return c ? c.value : '功能异常';
    }
    function buildBody() {
      return [
        '### 反馈类型', typeVal(), '',
        '### 环境信息',
        '- SteamPlus 版本：' + (fields.version.value.trim() || '未填写'),
        '- 浏览器：' + fields.browser.value + (fields.browserVer.value.trim() ? ' ' + fields.browserVer.value.trim() : ''),
        '- 相关模块：' + (fields.module.value.trim() || '未指定'),
        '- 问题页面：' + (fields.pageUrl.value.trim() || '无 / 不适用'), '',
        '### 问题描述 / 建议内容', fields.desc.value.trim() || '（请在此补充详细描述与复现步骤）', '',
        '> 本反馈由 steamplus.cn 反馈页在本地浏览器生成，未上传至自建服务器。',
      ].join('\n');
    }
    function refreshPreview() {
      $('mdPreview').textContent = buildBody();
      $('fbError').textContent = '';
    }
    form.addEventListener('input', refreshPreview);
    form.addEventListener('change', refreshPreview);
    refreshPreview();

    form.addEventListener('submit', e => {
      e.preventDefault();
      const title = fields.title.value.trim();
      const desc = fields.desc.value.trim();
      if (!title || !desc) {
        $('fbError').textContent = '请先填写「标题」和「问题描述 / 建议内容」，再提交到 GitHub。';
        (!title ? fields.title : fields.desc).focus();
        return;
      }
      const fullTitle = '[' + typeVal() + '] ' + title;
      const url = GITHUB_REPO + '/issues/new?title=' + encodeURIComponent(fullTitle) + '&body=' + encodeURIComponent(buildBody());
      window.open(url, '_blank', 'noopener,noreferrer');
      showToast('已在新标签页打开 GitHub 新建 Issue 页面');
    });

    const copyBtn = $('copyTplBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const text = (fields.title.value.trim() ? '标题：' + fields.title.value.trim() + '\n\n' : '') + buildBody();
        try { await navigator.clipboard.writeText(text); showToast('反馈模板已复制到剪贴板'); }
        catch (_) {
          const ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); ta.remove();
          showToast('反馈模板已复制');
        }
      });
    }
  }

  // Starfield canvas (twinkling multi-temperature stars + occasional meteor)
  const canvas = document.getElementById('starCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, stars = [], t = 0, last = performance.now();
  const palette = ['198,230,255', '94,234,212', '167,139,250', '255,226,172', '255,255,255'];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(320, Math.max(110, Math.floor(W * H / 6200)));
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.4 + Math.random() * 1.3, base: 0.2 + Math.random() * 0.3,
      amp: 0.25 + Math.random() * 0.45, spd: 0.5 + Math.random() * 2.2, ph: Math.random() * Math.PI * 2,
      col: palette[Math.floor(Math.random() * palette.length)],
    }));
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduceMotion) t += dt;
    ctx.clearRect(0, 0, W, H);
    for (const s of stars) {
      const w = 0.5 + 0.5 * Math.sin(t * s.spd + s.ph);
      const a = Math.max(0.05, Math.min(1, s.base + s.amp * w * w));
      ctx.fillStyle = 'rgba(' + s.col + ',' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
