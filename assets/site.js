(function () {
  'use strict';

  var PLYFS_VER = '0.5.0-r1';
  var langBtn = document.getElementById('langBtn');
  var mobileLangBtn = null;

  // Inject compact single-row mobile controls (GitHub icon + Lang + Hamburger Drawer)
  (function initMobileNav() {
    var header = document.querySelector('header');
    var siteNav = header && header.querySelector('.site-nav');
    var navLinks = header && header.querySelector('.nav-links');
    if (!header || !siteNav || !navLinks || siteNav.querySelector('.nav-mobile-bar')) return;

    var bar = document.createElement('div');
    bar.className = 'nav-mobile-bar';

    var origGh = navLinks.querySelector('.gh-nav');
    if (origGh) {
      var mGh = document.createElement('a');
      mGh.className = 'gh-nav';
      mGh.href = origGh.href;
      mGh.target = '_blank';
      mGh.rel = 'noopener';
      mGh.setAttribute('aria-label', 'GitHub');
      var ghSvg = origGh.querySelector('svg');
      if (ghSvg) mGh.appendChild(ghSvg.cloneNode(true));
      bar.appendChild(mGh);
    }

    if (langBtn) {
      mobileLangBtn = document.createElement('button');
      mobileLangBtn.className = 'lang-btn';
      mobileLangBtn.type = 'button';
      mobileLangBtn.textContent = langBtn.textContent;
      mobileLangBtn.addEventListener('click', function () {
        applyLang(!isZhActive());
      });
      bar.appendChild(mobileLangBtn);
    }

    var menuBtn = document.createElement('button');
    menuBtn.className = 'nav-menu-btn';
    menuBtn.type = 'button';
    menuBtn.setAttribute('aria-label', 'Toggle navigation menu');
    menuBtn.setAttribute('aria-expanded', 'false');

    function setMenuIcon(open) {
      menuBtn.innerHTML = open
        ? '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1 2.75A.75.75 0 0 1 1.75 2h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 2.75Zm0 5A.75.75 0 0 1 1.75 7h12.5a.75.75 0 0 1 0 1.5H1.75A.75.75 0 0 1 1 7.75ZM1.75 12h12.5a.75.75 0 0 1 0 1.5H1.75a.75.75 0 0 1 0-1.5Z"/></svg>';
    }
    setMenuIcon(false);

    function setOpen(open) {
      header.classList.toggle('nav-open', open);
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      setMenuIcon(open);
    }

    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!header.classList.contains('nav-open'));
    });

    navLinks.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false); });
    });

    document.addEventListener('click', function (e) {
      if (header.classList.contains('nav-open') && !header.contains(e.target)) {
        setOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) {
        setOpen(false);
      }
    });

    bar.appendChild(menuBtn);
    siteNav.insertBefore(bar, navLinks);
  })();

  function isMobileDevice() {
    if (navigator.userAgentData && typeof navigator.userAgentData.mobile === 'boolean') {
      return navigator.userAgentData.mobile;
    }
    var ua = (navigator.userAgent || '').toLowerCase();
    return /android|iphone|ipad|ipod|mobile|harmonyos/.test(ua);
  }

  function detectOs() {
    if (isMobileDevice()) return 'mobile';
    var p = ((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent || '').toLowerCase();
    if (p.indexOf('mac') !== -1 || p.indexOf('darwin') !== -1) return 'mac';
    if (p.indexOf('linux') !== -1 || p.indexOf('x11') !== -1) return 'linux';
    return 'win';
  }

  var detectedOs = detectOs();
  var isMobile = detectedOs === 'mobile';
  var currentOs = isMobile ? 'win' : detectedOs;
  try {
    var savedOs = localStorage.getItem('plyfs_os');
    if (savedOs === 'win' || savedOs === 'linux' || savedOs === 'mac') {
      currentOs = savedOs;
    }
  } catch (e) {}

  var dlAssets = {
    win: {
      url: 'https://github.com/plyfs/plyfs/releases/download/v' + PLYFS_VER + '/plyfs-setup-' + PLYFS_VER + '-x64.exe',
      en: 'Download v0.5.0-r1 for Windows (.exe)',
      zh: '下载 Windows v0.5.0-r1 安装包 (.exe)'
    },
    linux: {
      url: 'https://github.com/plyfs/plyfs/releases/download/v' + PLYFS_VER + '/plyfs-linux-mit-' + PLYFS_VER + '-x86_64-static.tar.gz',
      en: 'Download v0.5.0-r1 for Linux x86_64 (.tar.gz)',
      zh: '下载 Linux x86_64 v0.5.0-r1 (.tar.gz)'
    },
    mac: {
      url: 'https://github.com/plyfs/plyfs/releases/download/v' + PLYFS_VER + '/plyfs-macos-mit-' + PLYFS_VER + '-universal.tar.gz',
      en: 'Download v0.5.0-r1 for macOS Universal (.tar.gz)',
      zh: '下载 macOS Universal v0.5.0-r1 (.tar.gz)'
    },
    mobile: {
      url: 'https://github.com/plyfs/plyfs/releases/tag/v' + PLYFS_VER,
      en: 'View v0.5.0-r1 Desktop Releases (Win / Linux / macOS)',
      zh: '查看 v0.5.0-r1 全平台安装包（Win / Linux / macOS）'
    }
  };

  function isZhActive() {
    return document.documentElement.classList.contains('zh') || document.body.classList.contains('zh');
  }

  function osLabel(os) {
    if (os === 'py') return 'Python 3.9+';
    if (os === 'mac') return 'macOS';
    if (os === 'linux') return 'Linux';
    return 'Windows';
  }

  function detectPrismLang(text, paneOs) {
    var txt = text || '';
    if (txt.indexOf('cmake_minimum_required') !== -1 || txt.indexOf('find_package(') !== -1) {
      return 'language-cmake';
    }
    if (txt.indexOf('#include') !== -1) {
      return (txt.indexOf('class ') !== -1 || txt.indexOf('namespace') !== -1) ? 'language-cpp' : 'language-c';
    }
    if (txt.indexOf('import plyfs') !== -1 || /^\s*def\s+/m.test(txt)) {
      return 'language-python';
    }
    if (paneOs === 'py') {
      return 'language-python';
    }
    if (/^\s*(curl|brew|sudo|apt|dnf|apk|cmake|pip|python|export|mkdir)\b/m.test(txt)) {
      return 'language-bash';
    }
    if (/^\s*(irm|scoop|Get-Content)\b/m.test(txt) || txt.indexOf('M:\\') !== -1 || txt.indexOf('C:\\') !== -1 || txt.indexOf('plyfs.exe') !== -1) {
      return 'language-powershell';
    }
    if (paneOs === 'win') {
      return 'language-powershell';
    }
    return 'language-bash';
  }

  function highlightCmdEl(el, cmd) {
    if (!el) return;
    el.textContent = cmd;
    if (window.Prism) {
      el.className = detectPrismLang(cmd, '');
      window.Prism.highlightElement(el);
    }
  }

  function updateDirectDl() {
    var isZh = isZhActive();
    var info = dlAssets[detectedOs] || dlAssets.win;
    document.querySelectorAll('[data-direct-dl]').forEach(function (el) {
      el.setAttribute('href', info.url);
      var enEl = el.querySelector('[data-en]');
      var zhEl = el.querySelector('[data-zh]');
      if (enEl) enEl.textContent = info.en;
      if (zhEl) zhEl.textContent = info.zh;
      if (!enEl && !zhEl) el.textContent = isZh ? info.zh : info.en;
    });
  }

  function updateOsBadge() {
    var isZh = isZhActive();
    document.querySelectorAll('[data-os-status]').forEach(function (el) {
      if (isMobile) {
        el.textContent = isZh
          ? ('移动端浏览 · 当前查看：' + osLabel(currentOs))
          : ('Mobile view · Viewing: ' + osLabel(currentOs));
      } else if (currentOs === 'py') {
        el.textContent = isZh
          ? ('跨平台 Python 3.9+（本机为 ' + osLabel(detectedOs) + '）')
          : ('Cross-platform Python 3.9+ (Detected: ' + osLabel(detectedOs) + ')');
      } else if (currentOs === detectedOs) {
        el.textContent = isZh
          ? ('已自动识别：' + osLabel(detectedOs))
          : ('Auto-detected: ' + osLabel(detectedOs));
      } else {
        el.textContent = isZh
          ? ('当前查看：' + osLabel(currentOs) + '（本机为 ' + osLabel(detectedOs) + '）')
          : ('Viewing: ' + osLabel(currentOs) + ' (Detected: ' + osLabel(detectedOs) + ')');
      }
    });
  }

  function applyOs(os, save) {
    currentOs = os;
    if (save && (os === 'win' || os === 'linux' || os === 'mac')) {
      try { localStorage.setItem('plyfs_os', os); } catch (e) {}
    }
    document.querySelectorAll('[data-os-target]').forEach(function (btn) {
      var active = btn.getAttribute('data-os-target') === os;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('[data-os-pane]').forEach(function (pane) {
      pane.classList.toggle('active', pane.getAttribute('data-os-pane') === os);
    });
    var installCmd = document.getElementById('installCmd');
    var hinted = document.querySelector('#installTabs .tab[data-os-hint="' + os + '"]');
    if (hinted && installCmd) {
      document.querySelectorAll('#installTabs .tab').forEach(function (t) {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      hinted.classList.add('active');
      hinted.setAttribute('aria-selected', 'true');
      highlightCmdEl(installCmd, hinted.getAttribute('data-cmd') || '');
    }
    updateOsBadge();
    updateDirectDl();
  }

  document.querySelectorAll('[data-os-target]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyOs(btn.getAttribute('data-os-target'), true);
    });
  });

  // Generic tabs (SDK tabs on windows-fuse/index.html, etc.)
  document.querySelectorAll('[data-tab-target]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var group = btn.getAttribute('data-tab-group') || 'default';
      var target = btn.getAttribute('data-tab-target');
      document.querySelectorAll('[data-tab-target]').forEach(function (b) {
        if ((b.getAttribute('data-tab-group') || 'default') === group) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        }
      });
      document.querySelectorAll('[data-tab-pane]').forEach(function (pane) {
        if ((pane.getAttribute('data-tab-group') || 'default') === group) {
          pane.classList.toggle('active', pane.getAttribute('data-tab-pane') === target);
        }
      });
    });
  });

  // index.html [data-cmd] install command bar
  var installCmdEl = document.getElementById('installCmd');
  if (installCmdEl) {
    document.querySelectorAll('.tab[data-cmd]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.tab[data-cmd]').forEach(function (t) {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        highlightCmdEl(installCmdEl, btn.getAttribute('data-cmd') || '');
      });
    });
  }

  function updateCopyLabels() {
    var isZh = isZhActive();
    document.querySelectorAll('[data-copy], #copyBtn, #heroCopyBtn').forEach(function (btn) {
      if (btn.getAttribute('data-copying') === '1') return;
      btn.textContent = isZh ? '复制' : 'Copy';
    });
  }

  function applyLang(isZh) {
    document.documentElement.classList.toggle('zh', isZh);
    document.body.classList.toggle('zh', isZh);
    document.documentElement.lang = isZh ? 'zh-CN' : 'en';
    var nextTitle = document.documentElement.getAttribute(isZh ? 'data-title-zh' : 'data-title-en');
    if (nextTitle) {
      document.title = nextTitle;
    }
    if (langBtn) {
      langBtn.textContent = isZh ? 'English' : '中文';
    }
    if (mobileLangBtn) {
      mobileLangBtn.textContent = isZh ? 'EN' : '中文';
    }
    try { localStorage.setItem('plyfs_lang', isZh ? 'zh' : 'en'); } catch (e) {}
    updateOsBadge();
    updateDirectDl();
    updateCopyLabels();
    try {
      window.dispatchEvent(new CustomEvent('plyfs:langchange', { detail: { isZh: isZh } }));
    } catch (e) {}
  }

  var initZh = false;
  try {
    var q = new URLSearchParams(window.location.search).get('lang');
    var saved = localStorage.getItem('plyfs_lang');
    if (q === 'zh' || q === 'zh-CN') initZh = true;
    else if (q === 'en') initZh = false;
    else if (saved === 'zh') initZh = true;
    else if (saved === 'en') initZh = false;
    else initZh = (navigator.language || '').toLowerCase().indexOf('zh') === 0;
  } catch (e) {}

  applyOs(currentOs, false);
  applyLang(initZh);

  if (langBtn) {
    langBtn.addEventListener('click', function () {
      applyLang(!isZhActive());
    });
  }

  // Copy button handler (language-aware, reads textContent cleanly past Prism spans)
  function bindCopy(btn, getText) {
    btn.addEventListener('click', function () {
      var text = (getText() || '').trim();
      if (!text) return;
      var isZh = isZhActive();
      function flashOk() {
        btn.setAttribute('data-copying', '1');
        btn.textContent = isZh ? '已复制' : 'Copied!';
        setTimeout(function () {
          btn.removeAttribute('data-copying');
          btn.textContent = isZhActive() ? '复制' : 'Copy';
        }, 1400);
      }
      function fallbackCopy() {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var copied = false;
        try { copied = document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        if (copied) {
          flashOk();
        } else {
          btn.textContent = isZh ? '复制失败，请手动选择' : 'Copy failed; select text';
          setTimeout(updateCopyLabels, 2000);
        }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(flashOk, fallbackCopy);
      } else {
        fallbackCopy();
      }
    });
  }

  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    bindCopy(btn, function () {
      var box = btn.closest('.cmd-box, .loop-box');
      if (!box) return '';
      var isZh = isZhActive();
      var pre = box.querySelector(isZh ? 'pre[data-zh]' : 'pre[data-en]') || box.querySelector('pre') || box.querySelector('code');
      return pre ? pre.textContent : '';
    });
  });

  var copyInstallBtn = document.getElementById('copyBtn');
  if (copyInstallBtn && installCmdEl) {
    bindCopy(copyInstallBtn, function () { return installCmdEl.textContent; });
  }

  // Homepage Hero quick-install switcher + copy
  var heroCmdEl = document.getElementById('heroInstallCmd');
  var heroCopyBtn = document.getElementById('heroCopyBtn');
  if (heroCmdEl) {
    var hiTabs = document.querySelectorAll('.hi-tab[data-hi-cmd]');
    function selectHeroTab(btn) {
      if (!btn) return;
      hiTabs.forEach(function (t) {
        var active = t === btn;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      heroCmdEl.textContent = btn.getAttribute('data-hi-cmd') || '';
    }
    hiTabs.forEach(function (btn) {
      btn.addEventListener('click', function () { selectHeroTab(btn); });
    });
    if (detectedOs === 'linux' || detectedOs === 'mac') {
      selectHeroTab(document.querySelector('.hi-tab[data-hi-os="posix"]'));
    }
    if (heroCopyBtn) {
      bindCopy(heroCopyBtn, function () { return heroCmdEl.textContent; });
    }
  }

  // Auto-open <details> drawer when navigating to its #hash anchor
  function openDrawerForHash(hash) {
    if (!hash || hash.length < 2) return;
    var target = document.getElementById(hash.slice(1));
    if (target && target.tagName === 'DETAILS') {
      target.open = true;
    }
  }
  openDrawerForHash(window.location.hash);
  window.addEventListener('hashchange', function () {
    openDrawerForHash(window.location.hash);
  });
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener('click', function () {
      openDrawerForHash(link.getAttribute('href'));
    });
  });

  // Infer Prism language classes automatically for all code blocks without explicit language-*
  document.querySelectorAll('pre > code').forEach(function (codeEl) {
    if (/(^|\s)language-/.test(codeEl.className)) return;
    var pane = codeEl.closest('[data-os-pane]');
    var paneOs = pane ? pane.getAttribute('data-os-pane') : '';
    codeEl.classList.add(detectPrismLang(codeEl.textContent || '', paneOs));
  });

  if (installCmdEl) {
    installCmdEl.className = detectPrismLang(installCmdEl.textContent || '', '');
  }

  if (window.Prism && typeof window.Prism.highlightAll === 'function') {
    window.Prism.highlightAll();
  }
})();
