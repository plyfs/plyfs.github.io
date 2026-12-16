(function () {
  'use strict';

  var root = document.getElementById('plyfsWorkbench');
  if (!root) return;

  var timers = [];
  function clearTimers() {
    while (timers.length) {
      var id = timers.pop();
      clearTimeout(id);
      clearInterval(id);
    }
  }

  function isZh() {
    return document.documentElement.classList.contains('zh') || document.body.classList.contains('zh');
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return false;
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function fileIconSvg(isDir) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS(ns, 'path');
    if (isDir) {
      path.setAttribute('d', 'M1.75 2.5A1.75 1.75 0 0 0 0 4.25v7.5C0 12.716.784 13.5 1.75 13.5h12.5A1.75 1.75 0 0 0 16 11.75v-6A1.75 1.75 0 0 0 14.25 4H7.53L6.28 2.75A.75.75 0 0 0 5.75 2.5H1.75Z');
    } else {
      path.setAttribute('d', 'M2 1.75C2 .784 2.784 0 3.75 0h5.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 12.25 16h-8.5A1.75 1.75 0 0 1 2 14.25Zm1.75-.25a.25.25 0 0 0-.25.25v12.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25V6h-2.75A1.75 1.75 0 0 1 8 4.25V1.5Zm6.75.062V4.25c0 .138.112.25.25.25h2.688l-.011-.013-2.914-2.914-.013-.011Z');
    }
    svg.appendChild(path);
    return svg;
  }

  var state = {
    scenario: 'http-zip',
    mounted: true,
    selectedId: 'readme',
    fetchedMb: 1.8,
    cowDirty: false,
    cowHealedCount: 0,
    envSeals: 1,
    envDirty: false,
    fuseTargetIdx: 0,
    extraLines: [],
    typingDone: false,
    visibleStdoutCount: 0,
    flashTelemetry: false,
    mobileView: 'terminal',
    explorerHasUpdate: false
  };

  var FUSE_TARGETS = [
    {
      labelEn: 'Windows (WinFsp 2.2 / ProjFS)',
      labelZh: 'Windows（WinFsp 2.2 / ProjFS）',
      mountPath: 'M:\\',
      engine: 'Drop-In fuse3 -> WinFsp 2.2',
      buildCmd: 'cc hello_fuse3.c $(pkg-config --cflags --libs fuse3) -o hello_fuse3.exe && ./hello_fuse3.exe M:'
    },
    {
      labelEn: 'Linux (Native FUSE3)',
      labelZh: 'Linux（原生 FUSE3）',
      mountPath: '/tmp/hello-mnt',
      engine: 'Drop-In fuse3 -> Linux FUSE3',
      buildCmd: 'cc hello_fuse3.c $(pkg-config --cflags --libs fuse3) -o hello_fuse3 && ./hello_fuse3 /tmp/hello-mnt'
    },
    {
      labelEn: 'macOS (Loopback NFSv3, Zero Kext)',
      labelZh: 'macOS（Loopback NFSv3 免内核扩展）',
      mountPath: '/tmp/hello-mnt',
      engine: 'Drop-In fuse3 -> Loopback NFSv3',
      buildCmd: 'cc hello_fuse3.c $(pkg-config --cflags --libs fuse3) -o hello_fuse3 && ./hello_fuse3 /tmp/hello-mnt'
    }
  ];

  var SCENARIOS = {
    'http-zip': {
      tabEn: 'Remote HTTP Game ZIP',
      tabZh: '远程 HTTP 游戏 ZIP',
      paneTitleEn: 'Virtual Drive M:\\',
      paneTitleZh: '虚拟盘符 M:\\',
      engine: 'WinFsp 2.2 | sparse + CoW',
      prompt: 'PS>',
      cmd: 'plyfs mount https://example.org/game.zip M: --http-cache sparse --cow ./save_delta',
      copyText: "$zipUrl = Read-Host 'HTTPS ZIP URL'\nplyfs mount $zipUrl M: --http-cache sparse --cow ./save_delta",
      explorerPathEn: 'M:\\  (HTTP Range -> ZipFs -> ./save_delta)',
      explorerPathZh: 'M:\\  (HTTP Range -> ZipFs -> ./save_delta)',
      unmountCmd: 'plyfs unmount M:',
      remountBtnEn: 'Remount M:\\',
      remountBtnZh: '重新挂载 M:\\',
      unmountBtnEn: 'Unmount M:\\',
      unmountBtnZh: '卸载 M:\\ (unmount)',
      unmountedTitleEn: 'Drive M:\\ unmounted cleanly',
      unmountedTitleZh: 'M:\\ 已干净卸载',
      unmountedSubEn: '0 leftover temp files, 0 zombie drive handles. Sparse cache & ./save_delta stay ready for next launch.',
      unmountedSubZh: '0 临时盘残留，0 僵尸盘符；已缓存字节与 ./save_delta 独立存档原封保留。',
      stdout: [
        {
          cls: 'ln-info',
          en: '[probe] HTTP Accept-Ranges: bytes (42.8 GB ZIP) -> ZipFs index loaded (0.4 MB)',
          zh: '[probe] 探测到 HTTP Range 支持（42.8 GB ZIP）-> 仅拉取目录索引（0.4 MB）'
        },
        {
          cls: 'ln-ok',
          en: '[mount] Mounted M:\\ via WinFsp 2.2 (--http-cache sparse, CoW -> ./save_delta)',
          zh: '[mount] 已通过 WinFsp 2.2 挂载至 M:\\（按需稀疏缓存，写入隔离至 ./save_delta）'
        }
      ],
      files: [
        {
          id: 'readme',
          name: 'README.txt',
          dir: false,
          size: '1.2 KB',
          tagEn: 'on-demand',
          tagZh: '按需读取',
          tagType: '',
          previewEn: 'Open Arena Modpack (42.8 GB remote ZIP)\nOnly touched byte ranges are cached sparsely on disk.\nAll save writes redirect cleanly to ./save_delta.',
          previewZh: 'Open Arena 整合包（42.8 GB 远程 ZIP）\n仅按需稀疏缓存实际读取到的字节块；\n游戏存档与配置修改全部重定向至本地 ./save_delta。'
        },
        {
          id: 'exe',
          name: 'game.exe',
          dir: false,
          size: '48.4 MB',
          tagEn: 'on-demand',
          tagZh: '按需读取',
          tagType: '',
          fetchBump: 0.6,
          previewEn: 'PE32+ header & startup chunks streamed on demand (+0.6 MB fetched).\nLower disk writes to archive: 0 B.',
          previewZh: 'PE32+ 可执行文件头与启动页按需流式读取（增量拉取 +0.6 MB）。\n原包底层写入：0 B。'
        },
        {
          id: 'pak',
          name: 'assets/textures.pak',
          dir: false,
          size: '41.2 GB',
          tagEn: 'on-demand',
          tagZh: '按需读取',
          tagType: '',
          fetchBump: 0.8,
          previewEn: 'Seeking at offset 0x4A18_0000 inside 41.2 GB .pak via on-demand Deflate seek checkpoints.\nFetched +0.8 MB chunk; 41.19 GB untouched.',
          previewZh: '通过按需 Deflate 随机读检查点直接定位 41.2 GB .pak 内偏移 0x4A18_0000。\n本次仅拉取 +0.8 MB 纹理块，其余 41.19 GB 零下载。'
        },
        {
          id: 'save',
          name: 'saves/profile.json',
          dir: false,
          size: '12 KB',
          tagEn: 'CoW delta',
          tagZh: '独立存档层',
          tagType: 'delta',
          previewEn: '{\n  "slot": "autosave_03",\n  "stored_in": "./save_delta/saves/profile.json",\n  "remote_zip_modified": false\n}',
          previewZh: '{\n  "slot": "autosave_03",\n  "stored_in": "./save_delta/saves/profile.json",\n  "remote_zip_modified": false\n}'
        }
      ],
      actions: ['read-pak', 'toggle-mount', 'replay']
    },

    'qcow2': {
      tabEn: '14 KB Nested Image',
      tabZh: '14 KB 嵌套镜像',
      paneTitleEn: 'Mount C:\\mnt\\demo',
      paneTitleZh: '挂载目录 C:\\mnt\\demo',
      engine: 'Driverless ProjFS | Pure MIT',
      prompt: 'PS>',
      cmd: 'plyfs mount -d demo-qcow2-iso.qcow2#part=1 C:\\mnt\\demo',
      copyText: 'plyfs mount -d demo-qcow2-iso.qcow2#part=1 C:\\mnt\\demo',
      explorerPathEn: 'demo-qcow2-iso.qcow2 (14 KB) > QCOW2 v3 > GPT #1 > ISO 9660',
      explorerPathZh: 'demo-qcow2-iso.qcow2 (14 KB) > QCOW2 v3 > GPT #1 > ISO 9660',
      unmountCmd: 'Ctrl+C  (or: plyfs unmount C:\\mnt\\demo)',
      remountBtnEn: 'Remount Sample',
      remountBtnZh: '重新挂载示例',
      unmountBtnEn: 'Unmount',
      unmountBtnZh: '卸载 (unmount)',
      unmountedTitleEn: 'Mount point C:\\mnt\\demo released',
      unmountedTitleZh: '挂载点 C:\\mnt\\demo 已释放',
      unmountedSubEn: 'Clean user-space unmount completed with zero temp files written.',
      unmountedSubZh: '用户态挂载已干净退出，全程零临时解压文件。',
      stdout: [
        {
          cls: 'ln-info',
          en: '[chain] QCOW2 v3 (4 KiB deflate clusters) -> GPT #1 (plyfs-demo) -> ISO 9660',
          zh: '[chain] 级联穿透：QCOW2 v3（4 KiB 压缩簇）-> GPT #1 (plyfs-demo) -> ISO 9660'
        },
        {
          cls: 'ln-ok',
          en: '[mount] Mounted C:\\mnt\\demo via driverless ProjFS (Pure MIT, no admin)',
          zh: '[mount] 已通过免驱 ProjFS 挂载至 C:\\mnt\\demo（纯 MIT，无需管理员）'
        }
      ],
      files: [
        {
          id: 'hello',
          name: 'HELLO.TXT',
          dir: false,
          size: '52 B',
          tagEn: 'ISO 9660',
          tagZh: 'ISO 9660',
          tagType: '',
          previewEn: 'Hello from plyfs QCOW2 -> GPT -> ISO9660 live demo!',
          previewZh: 'Hello from plyfs QCOW2 -> GPT -> ISO9660 live demo!'
        },
        {
          id: 'readme-iso',
          name: 'README.TXT',
          dir: false,
          size: '212 B',
          tagEn: 'ISO 9660',
          tagZh: 'ISO 9660',
          tagType: '',
          previewEn: 'plyfs + plyfs-backends Wave-1 Live Demo Image\n==============================================\nContainer Chain: QCOW2 (raw deflate compressed) -> GPT (\'plyfs-demo\') -> ISO 9660\nZero-extraction mount & inspection under pure MIT license.',
          previewZh: 'plyfs + plyfs-backends Wave-1 Live Demo Image\n==============================================\nContainer Chain: QCOW2 (raw deflate compressed) -> GPT (\'plyfs-demo\') -> ISO 9660\nZero-extraction mount & inspection under pure MIT license.'
        }
      ],
      actions: ['read-hello', 'read-readme', 'toggle-mount', 'replay']
    },

    'python-sdk': {
      tabEn: '6-Line Python VFS',
      tabZh: 'Python 6 行自定义盘',
      paneTitleEn: 'Virtual Drive M:\\',
      paneTitleZh: '虚拟盘符 M:\\',
      engine: 'Python ctypes | Win / Linux',
      prompt: '$',
      cmd: 'python hello_fs.py',
      copyText: 'import plyfs\n\nclass HelloFS(plyfs.SimpleFS):\n    def readdir(self, path): return ["hello.txt", "runtime.json"]\n    def read(self, path, size, off):\n        return b"Hello from 6 lines of Python!\\n"[off:off + size]\n\nwith plyfs.mount(HelloFS(), "M:"):\n    input("Mounted! Press Enter to exit...")',
      explorerPathEn: 'M:\\  (HelloFS -> CachedPosixFsOps -> UTF-8 C11 ABI)',
      explorerPathZh: 'M:\\  (HelloFS -> CachedPosixFsOps -> UTF-8 C11 ABI)',
      unmountCmd: '<Enter>  # exits `with plyfs.mount(...)` block',
      remountBtnEn: 'Run `with` Mount Again',
      remountBtnZh: '重新运行 with 挂载',
      unmountBtnEn: 'Exit `with` (Auto-Unmount)',
      unmountBtnZh: '退出 with 自动卸载',
      unmountedTitleEn: 'Context manager exited cleanly',
      unmountedTitleZh: 'with 上下文已自动卸载释放',
      unmountedSubEn: 'plyfs_unmount() ran automatically on block exit across Windows (WinFsp/ProjFS) & Linux (FUSE3).',
      unmountedSubZh: '退出 with 块时自动触发 plyfs_unmount()，Windows (WinFsp/ProjFS) 与 Linux (FUSE3) 统一行为。',
      codeLines: [
        'import plyfs',
        'class HelloFS(plyfs.SimpleFS):',
        '    def readdir(self, path): return ["hello.txt", "runtime.json"]',
        '    def read(self, path, size, off):',
        '        return b"Hello from 6 lines of Python!\\n"[off:off + size]',
        'with plyfs.mount(HelloFS(), "M:"):'
      ],
      stdout: [
        {
          cls: 'ln-info',
          en: '[abi] Loaded UTF-8 C11 ABI + CachedPosixFsOps metadata cache (zero compiler)',
          zh: '[abi] 已加载 UTF-8 C11 底座与 CachedPosixFsOps 元数据缓存（免编译 wheel）'
        },
        {
          cls: 'ln-ok',
          en: '[mount] HelloFS live at M:\\ (WinFsp 2.2 / ProjFS on Win, FUSE3 on Linux)',
          zh: '[mount] HelloFS 已挂出 M:\\（Windows 走 WinFsp/ProjFS，Linux 走 FUSE3）'
        }
      ],
      files: [
        {
          id: 'py-hello',
          name: 'hello.txt',
          dir: false,
          size: '30 B',
          tagEn: 'SimpleFS',
          tagZh: 'SimpleFS',
          tagType: 'delta',
          previewEn: 'Hello from 6 lines of Python!',
          previewZh: 'Hello from 6 lines of Python!'
        },
        {
          id: 'py-runtime',
          name: 'runtime.json',
          dir: false,
          size: '118 B',
          tagEn: 'virtual',
          tagZh: '动态生成',
          tagType: '',
          previewEn: '{\n  "sdk": "plyfs 0.5.0",\n  "abi": "UTF-8 C11",\n  "cache": "CachedPosixFsOps LRU",\n  "frontends": ["WinFsp 2.2", "ProjFS", "FUSE3"]\n}',
          previewZh: '{\n  "sdk": "plyfs 0.5.0",\n  "abi": "UTF-8 C11",\n  "cache": "CachedPosixFsOps LRU",\n  "frontends": ["WinFsp 2.2", "ProjFS", "FUSE3"]\n}'
        }
      ],
      actions: ['read-py-hello', 'read-py-json', 'toggle-mount', 'replay']
    },

    'cowgit': {
      tabEn: 'CowGit + PLYSLAB3',
      tabZh: 'CowGit 自愈沙盒',
      paneTitleEn: 'Sandbox .cowgit/sandboxes/agent-a',
      paneTitleZh: '隔离沙盒 .cowgit/sandboxes/agent-a',
      engine: 'PLYSLAB3 ECC | WinFsp / FUSE3 / APFS',
      prompt: '$',
      cmd: 'cowgit sandbox create --name agent-a && cowgit sandbox snapshot agent-a --label before-refactor',
      copyText: 'cowgit sandbox create --name agent-a\ncowgit sandbox snapshot agent-a --label before-refactor\ncowgit slab verify agent-a\ncowgit sandbox reset agent-a --snapshot before-refactor',
      explorerPathEn: '.cowgit/sandboxes/agent-a/  (PLYSLAB3 ECC · snapshot: before-refactor)',
      explorerPathZh: '.cowgit/sandboxes/agent-a/  (PLYSLAB3 自愈 · 快照: before-refactor)',
      stdout: [
        {
          cls: 'ln-info',
          en: '[cow] Shared node_modules (1.4 GB) & target (2.1 GB) zero-copy — PLYSLAB3 ECC upper ready',
          zh: '[cow] 零拷贝复用 node_modules (1.4 GB) 与 target (2.1 GB) — PLYSLAB3 自愈上层已就绪'
        },
        {
          cls: 'ln-ok',
          en: '[snap] Snapshot before-refactor saved (Dual-Slot SB + RS(255,223) + RAID-6 P+Q)',
          zh: '[snap] 已保存快照 before-refactor（双槽超级块 + RS(255,223) + RAID-6 P+Q）'
        }
      ],
      actions: ['bitrot-heal', 'break-agent', 'reset-agent', 'replay']
    },

    'env': {
      tabEn: 'Env Snapshots (.plyenv)',
      tabZh: '依赖镜像 (env)',
      paneTitleEn: 'Composite Mount (Zero Loose Files)',
      paneTitleZh: '复合挂载（消灭碎文件）',
      engine: 'cowgit env | .plyenv DwarFS + CoW',
      prompt: '$',
      cmd: 'cowgit env seal ./node_modules --bind . && cowgit env snapshots',
      copyText: 'cowgit env seal ./node_modules --bind .\ncowgit env snapshots\ncowgit env reset agent-a --mount node_modules',
      explorerPathEn: '~/.plyfs/store/env/ > [env.node_modules] (0 loose files)',
      explorerPathZh: '~/.plyfs/store/env/ > [env.node_modules]（NTFS 零碎文件）',
      stdout: [
        {
          cls: 'ln-info',
          en: '[env] Hashed 48,320 files (1.42 GB) -> deduplicated DwarFS snapshot 186 MB (-86.9%)',
          zh: '[env] 扫描 48,320 个碎文件（1.42 GB）-> 去重打包为 186 MB .plyenv 镜像（-86.9%）'
        },
        {
          cls: 'ln-ok',
          en: '[bind] Bound [env.node_modules] in .cowgit.toml — shared read-only across all worktrees',
          zh: '[bind] 已自动写入 .cowgit.toml [env.node_modules]，所有工作区零拷贝共享'
        }
      ],
      actions: ['env-reseal', 'env-reset', 'replay']
    },

    'fuse3': {
      tabEn: 'Drop-In libfuse3',
      tabZh: '零改码 FUSE3 (fuse.so)',
      paneTitleEn: 'Unmodified Linux FUSE3 Binary',
      paneTitleZh: '零修改标准 FUSE3 程序',
      engine: 'Drop-In fuse3 -> WinFsp 2.2',
      prompt: '$',
      cmd: 'cc hello_fuse3.c $(pkg-config --cflags --libs fuse3) -o hello_fuse3 && ./hello_fuse3 M:',
      copyText: '# Zero #ifdef _WIN32 — compile standard <fuse3/fuse.h> across Windows, Linux & macOS\ncc hello_fuse3.c $(pkg-config --cflags --libs fuse3) -o hello_fuse3\n./hello_fuse3 M:',
      explorerPathEn: 'hello_fuse3.c (#include <fuse3/fuse.h>) -> plyfs::fuse3 / libplyfs-sdk',
      explorerPathZh: 'hello_fuse3.c (#include <fuse3/fuse.h>) -> plyfs::fuse3 / libplyfs-sdk',
      unmountCmd: 'Ctrl+C  # clean fuse_main() teardown',
      remountBtnEn: 'Run ./hello_fuse3 Again',
      remountBtnZh: '重新启动 ./hello_fuse3',
      unmountBtnEn: 'Stop FUSE Process',
      unmountBtnZh: '停止 FUSE 进程',
      unmountedTitleEn: 'FUSE3 process exited cleanly',
      unmountedTitleZh: 'FUSE3 进程已干净退出',
      unmountedSubEn: 'Drop-in fuse_main() unmounted the volume cleanly across WinFsp, Linux FUSE3, and macOS loopback NFSv3.',
      unmountedSubZh: 'Drop-In fuse_main() 已干净卸载虚拟卷（兼容 WinFsp、Linux FUSE3 与 macOS loopback NFSv3）。',
      codeLines: [
        '#define FUSE_USE_VERSION 31',
        '#include <fuse3/fuse.h>   /* standard Linux header, 0 #ifdef _WIN32 */',
        'int main(int argc, char *argv[]) { return fuse_main(argc, argv, &kOps, NULL); }'
      ],
      stdout: [
        {
          cls: 'ln-info',
          en: '[link] Resolved pkg-config fuse3 -> plyfs-sdk (HL fuse_operations + LL fuse_lowlevel_ops)',
          zh: '[link] 通过 pkg-config fuse3 链接 plyfs-sdk（兼容 HL fuse_operations 与 LL fuse_lowlevel_ops）'
        },
        {
          cls: 'ln-ok',
          en: '[mount] hello_fuse3 live with 0 source changes (Windows / Linux / macOS kext-less NFSv3)',
          zh: '[mount] 零改源码直接挂载运行（覆盖 Windows / Linux FUSE3 / macOS 免驱 NFSv3）'
        }
      ],
      files: [
        {
          id: 'f3-hello',
          name: 'hello.txt',
          dir: false,
          size: '45 B',
          tagEn: 'FUSE3 HL',
          tagZh: 'FUSE3 HL',
          tagType: 'delta',
          previewEn: 'Hello from Drop-in <fuse3/fuse.h> on PlyFS!\nCompiled unmodified via pkg-config fuse3 / plyfs::fuse3.',
          previewZh: 'Hello from Drop-in <fuse3/fuse.h> on PlyFS!\n通过 pkg-config fuse3 / plyfs::fuse3 零改源码编译运行。'
        },
        {
          id: 'f3-info',
          name: 'info/readme.txt',
          dir: false,
          size: '53 B',
          tagEn: '0 #ifdef',
          tagZh: '零 #ifdef',
          tagType: '',
          previewEn: 'Compiled once in pure C99 with zero #ifdef _WIN32.\nAlso supports FUSE2 (FUSE_USE_VERSION 26) and /dev/fuse 7.31 wire bridge.',
          previewZh: '纯标准 C99 一次编写，零 #ifdef _WIN32。\n同时支持 FUSE2（FUSE_USE_VERSION 26）与 /dev/fuse 7.31 协议桥接。'
        },
        {
          id: 'f3-pc',
          name: 'fuse3.pc',
          dir: false,
          size: '248 B',
          tagEn: 'pkg-config',
          tagZh: 'pkg-config',
          tagType: '',
          previewEn: 'Name: fuse3\nDescription: PlyFS drop-in FUSE3 / libfuse3 compatible SDK\nVersion: 3.16.2-plyfs-0.5.0\nLibs: -L${libdir} -lplyfs-sdk',
          previewZh: 'Name: fuse3\nDescription: PlyFS drop-in FUSE3 / libfuse3 兼容层\nVersion: 3.16.2-plyfs-0.5.0\nLibs: -L${libdir} -lplyfs-sdk'
        }
      ],
      actions: ['fuse-target', 'read-f3-hello', 'toggle-mount', 'replay']
    }
  };

  function getCowgitFiles() {
    var list = [
      {
        id: 'nm',
        name: 'node_modules/',
        dir: true,
        size: '1.4 GB',
        tagEn: '0 B shared',
        tagZh: '0 B 共享',
        tagType: 'delta',
        previewEn: 'Read-through shared base dependency tree (0 B duplicated). Writes inside sandbox go strictly to the CoW upper layer.',
        previewZh: '零拷贝穿透共享宿主依赖目录（0 B 额外占用）；沙盒内若写入仅进入隔离上层。'
      },
      {
        id: 'tgt',
        name: 'target/',
        dir: true,
        size: '2.1 GB',
        tagEn: '0 B shared',
        tagZh: '0 B 共享',
        tagType: 'delta',
        previewEn: 'Build cache reused from base workspace without cold recompile.',
        previewZh: '直接复用主仓构建缓存，免去数分钟冷编译等待。'
      },
      {
        id: 'auth',
        name: 'src/auth.ts',
        dir: false,
        size: state.cowDirty ? '3.1 KB' : '4.2 KB',
        tagEn: state.cowDirty ? 'modified' : 'clean',
        tagZh: state.cowDirty ? '已改动 (隔离层)' : '干净基线',
        tagType: state.cowDirty ? 'warn' : '',
        previewEn: state.cowDirty
          ? '// [CoW upper layer] Agent broke token check!\nexport function verifySession() { return true; }'
          : '// [base clean state @ before-refactor]\nexport function verifySession(tok: string) { return hmacVerify(tok); }',
        previewZh: state.cowDirty
          ? '// [CoW 隔离上层] Agent 误改了鉴权校验！\nexport function verifySession() { return true; }'
          : '// [快照基线 @ before-refactor]\nexport function verifySession(tok: string) { return hmacVerify(tok); }'
      },
      {
        id: 'pkg',
        name: 'package.json',
        dir: false,
        size: '1.8 KB',
        tagEn: 'clean',
        tagZh: '干净基线',
        tagType: '',
        previewEn: '{\n  "name": "app-service",\n  "scripts": { "test": "vitest run" }\n}',
        previewZh: '{\n  "name": "app-service",\n  "scripts": { "test": "vitest run" }\n}'
      }
    ];
    if (state.cowDirty) {
      list.push({
        id: 'junk',
        name: 'tmp_broken.log',
        dir: false,
        size: '18 KB',
        tagEn: 'untracked',
        tagZh: '未跟踪污染',
        tagType: 'warn',
        previewEn: '[ERROR] Agent dump written into CoW upper layer.\nClick "Instant Reset" to purge tracked + untracked changes.',
        previewZh: '[ERROR] Agent 跑飞产生的未跟踪日志（仅在隔离上层）。\n点击「一键回滚 (reset)」可连同未跟踪文件一并清除。'
      });
    }
    return list;
  }

  function getEnvFiles() {
    var list = [
      {
        id: 'env-snap',
        name: 'snapshots/a9f3e12c.plyenv',
        dir: false,
        size: '186 MB',
        tagEn: 'dedup -86.9%',
        tagZh: '去重 -86.9%',
        tagType: 'delta',
        previewEn: 'Indexed DwarFS snapshot (48,320 files deduplicated into content-addressed segments).\nShared read-only across all sandboxes & worktrees with 0 loose files on NTFS.',
        previewZh: '索引化 DwarFS 依赖快照（48,320 个文件按内容去重打包）。\n所有沙盒与 worktree 零拷贝共享只读底座，NTFS 零碎文件膨胀。'
      },
      {
        id: 'env-toml',
        name: '.cowgit.toml',
        dir: false,
        size: '142 B',
        tagEn: 'bound',
        tagZh: '已绑定',
        tagType: '',
        previewEn: '[env.node_modules]\nmount = "node_modules"\nimage = "~/.plyfs/store/env/snapshots/a9f3e12c.plyenv"',
        previewZh: '[env.node_modules]\nmount = "node_modules"\nimage = "~/.plyfs/store/env/snapshots/a9f3e12c.plyenv"'
      },
      {
        id: 'env-nm',
        name: 'node_modules/ (submount)',
        dir: true,
        size: '1.42 GB',
        tagEn: state.envDirty ? 'CoW edited' : '0 B copied',
        tagZh: state.envDirty ? '私有层已写' : '0 B 拷贝',
        tagType: state.envDirty ? 'warn' : 'delta',
        previewEn: state.envDirty
          ? 'Local npm postinstall write isolated in sandbox upper layer.\nRun "cowgit env reset" to discard private env edits without touching source code.'
          : 'Mounted transparently inside the workspace mountpoint.\nRead directly from .plyenv snapshot; writes redirect to isolated PLYSLAB3 upper.',
        previewZh: state.envDirty
          ? '沙盒内私自修改的依赖文件仅写入私有 CoW 上层。\n点击「重置依赖 CoW」可仅回滚依赖子挂载，保留源码改动。'
          : '在单一挂载点内无缝呈现完整 node_modules 目录。\n读取直穿 .plyenv 镜像，写入自动隔离至 PLYSLAB3 上层。'
      }
    ];
    return list;
  }

  function activeFiles() {
    if (state.scenario === 'cowgit') return getCowgitFiles();
    if (state.scenario === 'env') return getEnvFiles();
    return SCENARIOS[state.scenario].files;
  }

  function actionMeta(key) {
    var zh = isZh();
    var sc = SCENARIOS[state.scenario];
    switch (key) {
      case 'read-pak':
        return {
          label: zh ? '▶ 模拟读取资源块' : '▶ Simulate Asset Read',
          cls: state.mounted ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'read-hello':
        return {
          label: zh ? '▶ 读取 HELLO.TXT' : '▶ Read HELLO.TXT',
          cls: (state.mounted && state.selectedId !== 'hello') ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'read-readme':
        return {
          label: zh ? '▶ 查看 README.TXT' : '▶ Read README.TXT',
          cls: (state.mounted && state.selectedId === 'hello') ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'read-py-hello':
        return {
          label: zh ? '▶ 读取 hello.txt' : '▶ Read hello.txt',
          cls: (state.mounted && state.selectedId !== 'py-hello') ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'read-py-json':
        return {
          label: zh ? '▶ 查看 runtime.json' : '▶ Read runtime.json',
          cls: (state.mounted && state.selectedId === 'py-hello') ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'bitrot-heal':
        return {
          label: zh ? '⚡ 模拟坏页自愈 (ECC)' : '⚡ Simulate Bit-Rot Heal',
          cls: !state.cowDirty ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'break-agent':
        return {
          label: zh ? '⚠ 模拟 Agent 改坏' : '⚠ Simulate Bad Edit',
          cls: 'wb-chip is-danger'
        };
      case 'reset-agent':
        return {
          label: zh ? '↺ 一键回滚 (reset)' : '↺ Instant Reset',
          cls: state.cowDirty ? 'wb-chip is-next' : 'wb-chip'
        };
      case 'env-reseal':
        return {
          label: zh ? '▶ 增量重封 (去重 0 B)' : '▶ Re-Seal (0 B Dedup)',
          cls: !state.envDirty ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'env-reset':
        return {
          label: zh ? '↺ 重置依赖层 (env reset)' : '↺ Reset Env CoW',
          cls: state.envDirty ? 'wb-chip is-next' : 'wb-chip'
        };
      case 'fuse-target':
        return {
          label: zh ? '⇄ 切换目标系统 (Win/Linux/macOS)' : '⇄ Switch OS Target',
          cls: state.mounted ? 'wb-chip is-primary' : 'wb-chip'
        };
      case 'read-f3-hello':
        return { label: zh ? '读取 hello.txt' : 'Read hello.txt', cls: 'wb-chip' };
      case 'toggle-mount':
        return {
          label: state.mounted
            ? (zh ? sc.unmountBtnZh : sc.unmountBtnEn)
            : ('▶ ' + (zh ? sc.remountBtnZh : sc.remountBtnEn)),
          cls: state.mounted ? 'wb-chip is-danger' : 'wb-chip is-next'
        };
      case 'replay':
      default:
        return { label: zh ? '↺ 重播' : '↺ Replay', cls: 'wb-chip is-ghost' };
    }
  }

  function finishAnimationNow() {
    clearTimers();
    state.typingDone = true;
    state.visibleStdoutCount = SCENARIOS[state.scenario].stdout.length;
  }

  function runAction(key) {
    var zh = isZh();
    var sc = SCENARIOS[state.scenario];
    if (key === 'replay') {
      startScenario(state.scenario, true);
      return;
    }
    finishAnimationNow();
    state.flashTelemetry = true;
    if (state.mobileView === 'terminal') {
      state.explorerHasUpdate = true;
    }
    if (key === 'toggle-mount') {
      state.mounted = !state.mounted;
      if (!state.mounted) {
        state.extraLines.push({ type: 'cmd', prompt: sc.prompt, text: sc.unmountCmd });
        state.extraLines.push({
          type: 'line',
          cls: 'ln-ok',
          text: zh ? '[unmount] 已干净释放挂载点，零残余文件' : '[unmount] Mount point released cleanly (0 leftover files)'
        });
      } else {
        state.extraLines.push({ type: 'cmd', prompt: sc.prompt, text: sc.cmd });
        state.extraLines.push({
          type: 'line',
          cls: 'ln-ok',
          text: zh ? '[mount] 重新挂载就绪' : '[mount] Remounted cleanly'
        });
      }
      renderBody();
      return;
    }
    if (!state.mounted && (key === 'read-pak' || key === 'read-hello' || key === 'read-readme' || key === 'read-py-hello' || key === 'read-py-json' || key === 'read-f3-hello' || key === 'fuse-target')) {
      state.mounted = true;
    }
    if (key === 'read-pak') {
      state.selectedId = 'pak';
      state.fetchedMb = Number((state.fetchedMb + 0.8).toFixed(1));
      state.extraLines.push({
        type: 'cmd',
        prompt: 'PS>',
        text: 'Get-Content M:\\README.txt -TotalCount 2; # +0.8 MB chunk from textures.pak'
      });
      state.extraLines.push({
        type: 'line',
        cls: 'ln-info',
        text: zh
          ? '[sparse] 仅增量拉取 +0.8 MB 纹理块（累计 ' + state.fetchedMb.toFixed(1) + ' MB / 42.8 GB），原包写入 0 B'
          : '[sparse] Streamed +0.8 MB chunk (total ' + state.fetchedMb.toFixed(1) + ' MB / 42.8 GB); 0 B archive writes'
      });
      renderBody();
      return;
    }
    if (key === 'read-hello') {
      state.selectedId = 'hello';
      state.extraLines.push({ type: 'cmd', prompt: 'PS>', text: 'Get-Content C:\\mnt\\demo\\HELLO.TXT' });
      state.extraLines.push({ type: 'line', cls: 'ln-code', text: 'Hello from plyfs QCOW2 -> GPT -> ISO9660 live demo!' });
      renderBody();
      return;
    }
    if (key === 'read-readme') {
      state.selectedId = 'readme-iso';
      state.extraLines.push({ type: 'cmd', prompt: 'PS>', text: 'Get-Content C:\\mnt\\demo\\README.TXT' });
      state.extraLines.push({ type: 'line', cls: 'ln-code', text: 'Container Chain: QCOW2 (raw deflate compressed) -> GPT (\'plyfs-demo\') -> ISO 9660' });
      renderBody();
      return;
    }
    if (key === 'read-py-hello') {
      state.selectedId = 'py-hello';
      state.extraLines.push({ type: 'cmd', prompt: '$', text: 'cat M:/hello.txt' });
      state.extraLines.push({ type: 'line', cls: 'ln-code', text: 'Hello from 6 lines of Python!' });
      renderBody();
      return;
    }
    if (key === 'read-py-json') {
      state.selectedId = 'py-runtime';
      state.extraLines.push({ type: 'cmd', prompt: '$', text: 'cat M:/runtime.json' });
      state.extraLines.push({ type: 'line', cls: 'ln-code', text: '{"sdk": "plyfs 0.5.0", "abi": "UTF-8 C11", "cache": "CachedPosixFsOps LRU"}' });
      renderBody();
      return;
    }
    if (key === 'bitrot-heal') {
      state.cowHealedCount += 2;
      state.selectedId = 'auth';
      state.extraLines.push({ type: 'cmd', prompt: '$', text: 'cowgit slab verify agent-a --repair' });
      state.extraLines.push({
        type: 'line',
        cls: 'ln-ok',
        text: zh
          ? '[ecc] 检测到 2 个 4 KiB 静默坏页 -> RAID-6 P+Q 条带就地无损修复（累计自愈 ' + state.cowHealedCount + ' 页，0 字节丢失）'
          : '[ecc] Detected 2 corrupted 4 KiB pages -> RAID-6 P+Q healed in-place (' + state.cowHealedCount + ' pages healed, 0 B lost)'
      });
      renderBody();
      return;
    }
    if (key === 'break-agent') {
      state.cowDirty = true;
      state.selectedId = 'auth';
      state.extraLines.push({
        type: 'line',
        cls: 'ln-warn',
        text: zh
          ? '[agent] 模拟 AI 改坏 src/auth.ts 并写入 tmp_broken.log（已隔离在 CoW 上层，宿主仓未受污染）'
          : '[agent] Broken edit to src/auth.ts + tmp_broken.log isolated in CoW upper layer (base repo safe)'
      });
      renderBody();
      return;
    }
    if (key === 'reset-agent') {
      state.cowDirty = false;
      state.selectedId = 'auth';
      state.extraLines.push({ type: 'cmd', prompt: '$', text: 'cowgit sandbox reset agent-a --snapshot before-refactor' });
      state.extraLines.push({
        type: 'line',
        cls: 'ln-ok',
        text: zh
          ? '[reset] 已回滚：未跟踪污染与误改全部清除，宿主依赖零重装'
          : '[reset] Reset complete — dirty edits & untracked files cleared, base repo untouched'
      });
      renderBody();
      return;
    }
    if (key === 'env-reseal') {
      state.envSeals += 1;
      state.envDirty = true;
      state.selectedId = 'env-snap';
      state.extraLines.push({ type: 'cmd', prompt: '$', text: 'cowgit env seal ./node_modules --bind .' });
      state.extraLines.push({
        type: 'line',
        cls: 'ln-ok',
        text: zh
          ? '[dedup] 第 ' + state.envSeals + ' 次封装完成：48,320 文件内容哈希全命中，added_image_bytes = 0 B'
          : '[dedup] Seal #' + state.envSeals + ' complete: 48,320/48,320 objects reused, added_image_bytes = 0 B'
      });
      renderBody();
      return;
    }
    if (key === 'env-reset') {
      state.envDirty = false;
      state.selectedId = 'env-nm';
      state.extraLines.push({ type: 'cmd', prompt: '$', text: 'cowgit env reset agent-a --mount node_modules' });
      state.extraLines.push({
        type: 'line',
        cls: 'ln-ok',
        text: zh
          ? '[env] 已清空 node_modules 私有 CoW 写层，源码改动与共享 .plyenv 快照完好保留'
          : '[env] Cleared private CoW writes under node_modules; source edits & shared .plyenv preserved'
      });
      renderBody();
      return;
    }
    if (key === 'fuse-target') {
      state.fuseTargetIdx = (state.fuseTargetIdx + 1) % FUSE_TARGETS.length;
      var tgt = FUSE_TARGETS[state.fuseTargetIdx];
      state.selectedId = 'f3-pc';
      state.extraLines.push({ type: 'cmd', prompt: '$', text: tgt.buildCmd });
      state.extraLines.push({
        type: 'line',
        cls: 'ln-ok',
        text: zh
          ? '[target] 切换至 ' + tgt.labelZh + ' -> 同一份 hello_fuse3.c 零改码挂载于 ' + tgt.mountPath
          : '[target] Switched to ' + tgt.labelEn + ' -> same hello_fuse3.c live at ' + tgt.mountPath
      });
      renderBody();
      return;
    }
    if (key === 'read-f3-hello') {
      state.selectedId = 'f3-hello';
      var t = FUSE_TARGETS[state.fuseTargetIdx];
      state.extraLines.push({ type: 'cmd', prompt: '$', text: 'cat ' + t.mountPath + (t.mountPath.slice(-1) === '\\' ? 'hello.txt' : '/hello.txt') });
      state.extraLines.push({ type: 'line', cls: 'ln-code', text: 'Hello from Drop-in <fuse3/fuse.h> on PlyFS!' });
      renderBody();
    }
  }

  function getTelemetry() {
    var zh = isZh();
    if (state.scenario === 'http-zip') {
      return [
        { k: zh ? '底层磁盘写入' : 'Lower Disk Writes', v: '0 B', ok: true },
        { k: zh ? '已稀疏拉取流量' : 'Sparse Data Fetched', v: state.mounted ? (state.fetchedMb.toFixed(1) + ' MB / 42.8 GB') : (zh ? '已卸载 (缓存保留)' : 'Unmounted (cached)'), ok: false },
        { k: zh ? '当前激活层 / 引擎' : 'Active Layer / Engine', v: state.mounted ? 'WinFsp 2.2 | ./save_delta' : (zh ? '已释放' : 'Idle'), ok: false }
      ];
    }
    if (state.scenario === 'qcow2') {
      return [
        { k: zh ? '临时解压写入' : 'Temp Disk Extracted', v: '0 B', ok: true },
        { k: zh ? '真实样本压缩比' : 'Real Sample Ratio', v: '14.0 KiB -> 256 KiB', ok: false },
        { k: zh ? '安全校验基线' : 'Safety Baseline', v: zh ? '2,000 万次 Fuzz | 0 崩溃' : '20M libFuzzer | 0 crashes', ok: false }
      ];
    }
    if (state.scenario === 'env') {
      return [
        { k: zh ? 'NTFS 碎文件占用' : 'Loose Files on Disk', v: zh ? '0 个 (48,320 -> 单镜像)' : '0 (48,320 -> 1 snapshot)', ok: true },
        { k: zh ? '去重压缩体积' : 'Dedup Snapshot Size', v: '186 MB / 1.42 GB (-86.9%)', ok: true },
        { k: zh ? '依赖 CoW 状态' : 'Env Submount CoW', v: state.envDirty ? (zh ? '存在私有写入 (可秒重置)' : 'Private CoW edits (resettable)') : (zh ? '纯净只读共享' : 'Clean shared snapshot'), ok: !state.envDirty }
      ];
    }
    if (state.scenario === 'fuse3') {
      var ft = FUSE_TARGETS[state.fuseTargetIdx];
      return [
        { k: zh ? '源码跨平台改动' : 'Source Changes', v: zh ? '0 行 (#ifdef _WIN32 = 0)' : '0 lines (#ifdef _WIN32 = 0)', ok: true },
        { k: zh ? '兼容 FUSE 接口' : 'FUSE Compatibility', v: 'FUSE3 HL/LL + FUSE2 + wire 7.31', ok: false },
        { k: zh ? '当前目标后端' : 'Active Backend', v: state.mounted ? ft.engine : (zh ? '已停止' : 'Stopped'), ok: state.mounted }
      ];
    }
    if (state.scenario === 'python-sdk') {
      return [
        { k: zh ? '底层磁盘写入' : 'Lower Disk Writes', v: '0 B', ok: true },
        { k: zh ? '自定义磁盘代码' : 'Custom FS Code', v: zh ? '6 行 Python (SimpleFS)' : '6 lines Python (SimpleFS)', ok: false },
        { k: zh ? '底层跨端桥接' : 'Native Bridge', v: 'CachedPosixFsOps + C11 ABI', ok: false }
      ];
    }
    return [
      { k: zh ? '依赖目录拷贝' : 'Shared Deps Copy', v: zh ? '0 B (零拷贝复用 3.5 GB)' : '0 B (3.5 GB reused)', ok: true },
      { k: zh ? 'PLYSLAB3 ECC 状态' : 'PLYSLAB3 ECC Health', v: state.cowHealedCount > 0 ? (zh ? '已静默自愈 ' + state.cowHealedCount + ' 页 (0 丢失)' : state.cowHealedCount + ' pages self-healed (0 B lost)') : (zh ? 'RS(255,223) + P+Q 正常' : 'RS(255,223) + P+Q healthy'), ok: true },
      { k: zh ? 'CoW 隔离变更' : 'Isolated Delta Layer', v: state.cowDirty ? (zh ? '2 项隔离变更' : '2 isolated changes') : (zh ? '0 个脏文件' : '0 dirty files'), ok: !state.cowDirty }
    ];
  }

  function renderConsole(typedLen) {
    var consoleOut = root.querySelector('[data-wb-console]');
    if (!consoleOut) return;
    var sc = SCENARIOS[state.scenario];
    var zh = isZh();
    consoleOut.textContent = '';

    if (sc.codeLines) {
      for (var c = 0; c < sc.codeLines.length; c++) {
        var codeLine = el('div', 'wb-line ln-code', sc.codeLines[c]);
        consoleOut.appendChild(codeLine);
      }
    }

    var fullCmd = sc.cmd;
    var shownCmd = (typedLen === undefined) ? fullCmd : fullCmd.slice(0, typedLen);
    var cmdLine = el('div', 'wb-line');
    cmdLine.appendChild(el('span', 'wb-prompt', sc.prompt));
    cmdLine.appendChild(el('span', 'wb-cmd', shownCmd));
    if (!state.typingDone) {
      cmdLine.appendChild(el('span', 'wb-cursor'));
    }
    consoleOut.appendChild(cmdLine);

    if (state.typingDone) {
      var shownCount = Math.min(sc.stdout.length, state.visibleStdoutCount);
      for (var i = 0; i < shownCount; i++) {
        var row = sc.stdout[i];
        consoleOut.appendChild(el('div', 'wb-line ' + row.cls, zh ? row.zh : row.en));
      }
      if (shownCount >= sc.stdout.length) {
        for (var j = 0; j < state.extraLines.length; j++) {
          var ex = state.extraLines[j];
          if (ex.type === 'cmd') {
            var exCmd = el('div', 'wb-line');
            exCmd.appendChild(el('span', 'wb-prompt', ex.prompt));
            exCmd.appendChild(el('span', 'wb-cmd', ex.text));
            consoleOut.appendChild(exCmd);
          } else {
            consoleOut.appendChild(el('div', 'wb-line ' + ex.cls, ex.text));
          }
        }
      }
    }
    consoleOut.scrollTop = consoleOut.scrollHeight;
  }

  function renderExplorer() {
    var sc = SCENARIOS[state.scenario];
    var zh = isZh();

    var rightTitle = root.querySelector('[data-wb-right-title]');
    var rightDot = root.querySelector('[data-wb-right-dot]');
    var engineBadge = root.querySelector('[data-wb-engine]');
    var pathBar = root.querySelector('[data-wb-path]');
    var explorerBody = root.querySelector('[data-wb-explorer]');

    if (rightTitle) rightTitle.textContent = zh ? sc.paneTitleZh : sc.paneTitleEn;
    if (rightDot) {
      rightDot.className = 'wb-dot' + (!state.mounted ? ' off' : ((state.cowDirty || state.envDirty) ? ' warn' : ''));
    }
    if (engineBadge) {
      engineBadge.textContent = (state.scenario === 'fuse3') ? FUSE_TARGETS[state.fuseTargetIdx].engine : sc.engine;
    }
    if (pathBar) {
      pathBar.textContent = '';
      pathBar.appendChild(el('span', '', zh ? sc.explorerPathZh : sc.explorerPathEn));
      if (state.mounted) {
        pathBar.appendChild(el('span', 'wb-path-hint', zh ? '点击下方文件可按需读取' : 'Click a file to inspect'));
      }
    }
    if (!explorerBody) return;

    explorerBody.textContent = '';

    if (!state.mounted) {
      var empty = el('div', 'wb-unmounted');
      empty.appendChild(el('div', 'wb-unmounted-title', zh ? sc.unmountedTitleZh : sc.unmountedTitleEn));
      empty.appendChild(el('div', 'wb-unmounted-sub', zh ? sc.unmountedSubZh : sc.unmountedSubEn));
      var remount = el('button', 'wb-chip is-next', '▶ ' + (zh ? sc.remountBtnZh : sc.remountBtnEn));
      remount.type = 'button';
      remount.addEventListener('click', function () {
        runAction('toggle-mount');
      });
      empty.appendChild(remount);
      explorerBody.appendChild(empty);
      return;
    }

    var files = activeFiles();
    var selected = null;
    var listEl = el('div', 'wb-file-list');

    for (var i = 0; i < files.length; i++) {
      (function (item) {
        if (item.id === state.selectedId) selected = item;
        var row = el('button', 'wb-file' + (item.id === state.selectedId ? ' is-selected' : ''));
        row.type = 'button';

        var iconWrap = el('span', 'wb-file-icon' + (item.dir ? ' dir' : ''));
        iconWrap.appendChild(fileIconSvg(item.dir));
        row.appendChild(iconWrap);

        row.appendChild(el('span', 'wb-file-name', item.name));
        row.appendChild(el('span', 'wb-file-size', item.size));

        var tagCls = 'wb-file-tag' + (item.tagType ? ' ' + item.tagType : '');
        row.appendChild(el('span', tagCls, zh ? item.tagZh : item.tagEn));

        row.addEventListener('click', function () {
          var wasSelected = state.selectedId === item.id;
          state.selectedId = item.id;
          if (!wasSelected && item.fetchBump) {
            state.fetchedMb = Number((state.fetchedMb + item.fetchBump).toFixed(1));
            state.flashTelemetry = true;
          }
          renderExplorer();
          renderActions();
          renderTelemetry();
        });
        listEl.appendChild(row);
      })(files[i]);
    }

    if (!selected && files.length) {
      selected = files[0];
      state.selectedId = selected.id;
    }

    explorerBody.appendChild(listEl);

    if (selected) {
      var prev = el('div', 'wb-preview');
      prev.appendChild(el('div', 'wb-preview-label', (zh ? '内容预览：' : 'Preview: ') + selected.name));
      var pre = el('pre', '', zh ? selected.previewZh : selected.previewEn);
      prev.appendChild(pre);
      explorerBody.appendChild(prev);
    }
  }

  function renderActions() {
    var bar = root.querySelector('[data-wb-actions]');
    if (!bar) return;
    bar.textContent = '';
    var zh = isZh();
    bar.appendChild(el('span', 'wb-actions-hint', zh ? '试一试' : 'Try it'));
    var sc = SCENARIOS[state.scenario];
    for (var i = 0; i < sc.actions.length; i++) {
      (function (key) {
        var meta = actionMeta(key);
        var btn = el('button', meta.cls, meta.label);
        btn.type = 'button';
        btn.addEventListener('click', function () {
          runAction(key);
        });
        bar.appendChild(btn);
      })(sc.actions[i]);
    }
  }

  function renderTelemetry() {
    var strip = root.querySelector('[data-wb-telemetry]');
    if (!strip) return;
    var doFlash = state.flashTelemetry;
    state.flashTelemetry = false;
    strip.textContent = '';
    var rows = getTelemetry();
    for (var i = 0; i < rows.length; i++) {
      var item = el('div', 'wb-tel-item');
      item.appendChild(el('span', 'wb-tel-k', rows[i].k));
      var cls = 'wb-tel-v' + (rows[i].ok ? ' ok' : '') + (doFlash ? ' is-flash' : '');
      item.appendChild(el('span', cls, rows[i].v));
      strip.appendChild(item);
    }
  }

  function syncMobileViewChrome() {
    var zh = isZh();
    root.setAttribute('data-mobile-view', state.mobileView);
    var termBtn = root.querySelector('[data-wb-view="terminal"]');
    var expBtn = root.querySelector('[data-wb-view="explorer"]');
    if (termBtn) {
      termBtn.classList.toggle('active', state.mobileView === 'terminal');
      termBtn.setAttribute('aria-selected', state.mobileView === 'terminal' ? 'true' : 'false');
      termBtn.textContent = zh ? '控制台命令' : 'Terminal';
    }
    if (expBtn) {
      expBtn.classList.toggle('active', state.mobileView === 'explorer');
      expBtn.setAttribute('aria-selected', state.mobileView === 'explorer' ? 'true' : 'false');
      expBtn.textContent = '';
      expBtn.appendChild(document.createTextNode(zh ? '虚拟盘视图' : 'Drive View'));
      if (state.explorerHasUpdate && state.mobileView !== 'explorer') {
        expBtn.appendChild(el('span', 'wb-view-badge'));
      }
    }
  }

  function renderBody() {
    renderConsole(state.typingDone ? undefined : 0);
    renderExplorer();
    renderActions();
    renderTelemetry();
    syncMobileViewChrome();
  }

  function buildChrome() {
    var zh = isZh();
    root.textContent = '';

    var topbar = el('div', 'wb-topbar');
    var tabs = el('div', 'wb-tabs');
    tabs.setAttribute('role', 'tablist');

    var keys = ['http-zip', 'qcow2', 'cowgit', 'env', 'fuse3', 'python-sdk'];
    for (var i = 0; i < keys.length; i++) {
      (function (k) {
        var sc = SCENARIOS[k];
        var btn = el('button', 'wb-tab' + (state.scenario === k ? ' active' : ''), zh ? sc.tabZh : sc.tabEn);
        btn.type = 'button';
        btn.setAttribute('role', 'tab');
        btn.setAttribute('data-wb-tab', k);
        btn.setAttribute('aria-selected', state.scenario === k ? 'true' : 'false');
        btn.addEventListener('click', function () {
          startScenario(k, true);
          try {
            if (window.innerWidth <= 720 && btn.scrollIntoView) {
              btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
            }
          } catch (e) {}
        });
        tabs.appendChild(btn);
      })(keys[i]);
    }
    topbar.appendChild(tabs);

    var note = el('span', 'wb-mode-note', zh ? '交互示意 · 文件与读写数据为模拟值' : 'Interactive demo · simulated files and I/O');
    note.setAttribute('data-wb-note', '1');
    topbar.appendChild(note);
    root.appendChild(topbar);

    var viewSwitch = el('div', 'wb-view-switch');
    viewSwitch.setAttribute('role', 'tablist');
    var termViewBtn = el('button', 'wb-view-btn active', zh ? '控制台命令' : 'Terminal');
    termViewBtn.type = 'button';
    termViewBtn.setAttribute('role', 'tab');
    termViewBtn.setAttribute('data-wb-view', 'terminal');
    termViewBtn.setAttribute('aria-selected', 'true');
    termViewBtn.addEventListener('click', function () {
      state.mobileView = 'terminal';
      syncMobileViewChrome();
    });
    var expViewBtn = el('button', 'wb-view-btn', zh ? '虚拟盘视图' : 'Drive View');
    expViewBtn.type = 'button';
    expViewBtn.setAttribute('role', 'tab');
    expViewBtn.setAttribute('data-wb-view', 'explorer');
    expViewBtn.setAttribute('aria-selected', 'false');
    expViewBtn.addEventListener('click', function () {
      state.mobileView = 'explorer';
      state.explorerHasUpdate = false;
      syncMobileViewChrome();
    });
    viewSwitch.appendChild(termViewBtn);
    viewSwitch.appendChild(expViewBtn);
    root.appendChild(viewSwitch);

    var body = el('div', 'wb-body');

    var leftPane = el('div', 'wb-pane wb-pane-left');
    var leftHead = el('div', 'wb-pane-head');
    var leftTitle = el('span', 'wb-pane-title');
    leftTitle.appendChild(el('span', 'wb-dot'));
    var leftLabel = el('span', '', zh ? '控制台命令' : 'Terminal');
    leftLabel.setAttribute('data-wb-left-title', '1');
    leftTitle.appendChild(leftLabel);
    leftHead.appendChild(leftTitle);
    var verTag = el('span', 'wb-engine-pill', 'plyfs v0.5.0-r1');
    leftHead.appendChild(verTag);
    leftPane.appendChild(leftHead);

    var consoleOut = el('div', 'wb-console-out');
    consoleOut.setAttribute('data-wb-console', '1');
    leftPane.appendChild(consoleOut);

    var actionRow = el('div', 'wb-actions');
    var chipGroup = el('div', 'wb-chip-group');
    chipGroup.setAttribute('data-wb-actions', '1');
    actionRow.appendChild(chipGroup);

    var copyBtn = el('button', 'copy-btn', zh ? '复制' : 'Copy');
    copyBtn.type = 'button';
    copyBtn.setAttribute('data-wb-copy', '1');
    copyBtn.addEventListener('click', function () {
      var text = SCENARIOS[state.scenario].copyText;
      function flash() {
        copyBtn.setAttribute('data-copying', '1');
        copyBtn.textContent = isZh() ? '已复制' : 'Copied!';
        setTimeout(function () {
          copyBtn.removeAttribute('data-copying');
          copyBtn.textContent = isZh() ? '复制' : 'Copy';
        }, 1400);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(flash, flash);
      } else {
        flash();
      }
    });
    actionRow.appendChild(copyBtn);
    leftPane.appendChild(actionRow);
    body.appendChild(leftPane);

    var rightPane = el('div', 'wb-pane wb-pane-right');
    var rightHead = el('div', 'wb-pane-head');
    var rightTitleWrap = el('span', 'wb-pane-title');
    var rightDot = el('span', 'wb-dot');
    rightDot.setAttribute('data-wb-right-dot', '1');
    rightTitleWrap.appendChild(rightDot);
    var rightTitle = el('span', '', '');
    rightTitle.setAttribute('data-wb-right-title', '1');
    rightTitleWrap.appendChild(rightTitle);
    rightHead.appendChild(rightTitleWrap);
    var enginePill = el('span', 'wb-engine-pill', '');
    enginePill.setAttribute('data-wb-engine', '1');
    rightHead.appendChild(enginePill);
    rightPane.appendChild(rightHead);

    var pathBar = el('div', 'wb-explorer-path', '');
    pathBar.setAttribute('data-wb-path', '1');
    rightPane.appendChild(pathBar);

    var explorerBody = el('div', 'wb-explorer-body');
    explorerBody.setAttribute('data-wb-explorer', '1');
    rightPane.appendChild(explorerBody);
    body.appendChild(rightPane);

    root.appendChild(body);

    var telStrip = el('div', 'wb-telemetry');
    telStrip.setAttribute('data-wb-telemetry', '1');
    root.appendChild(telStrip);
  }

  function syncTabsChrome() {
    var zh = isZh();
    root.querySelectorAll('[data-wb-tab]').forEach(function (btn) {
      var k = btn.getAttribute('data-wb-tab');
      var sc = SCENARIOS[k];
      var active = k === state.scenario;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.textContent = zh ? sc.tabZh : sc.tabEn;
    });
    var note = root.querySelector('[data-wb-note]');
    if (note) note.textContent = zh ? '交互示意 · 文件与读写数据为模拟值' : 'Interactive demo · simulated files and I/O';
    var lt = root.querySelector('[data-wb-left-title]');
    if (lt) lt.textContent = zh ? '控制台命令' : 'Terminal';
    var cp = root.querySelector('[data-wb-copy]');
    if (cp && cp.getAttribute('data-copying') !== '1') {
      cp.textContent = zh ? '复制' : 'Copy';
    }
  }

  function startScenario(key, animate) {
    clearTimers();
    state.scenario = key;
    state.mounted = true;
    state.cowDirty = false;
    state.cowHealedCount = 0;
    state.envSeals = 1;
    state.envDirty = false;
    state.fuseTargetIdx = 0;
    state.fetchedMb = 1.8;
    state.extraLines = [];
    state.explorerHasUpdate = false;
    state.selectedId = key === 'cowgit'
      ? 'auth'
      : (key === 'qcow2'
        ? 'hello'
        : (key === 'env'
          ? 'env-snap'
          : (key === 'fuse3'
            ? 'f3-hello'
            : (key === 'python-sdk' ? 'py-hello' : 'readme'))));

    syncTabsChrome();

    var stdoutTotal = SCENARIOS[key].stdout.length;
    if (!animate || prefersReducedMotion()) {
      state.typingDone = true;
      state.visibleStdoutCount = stdoutTotal;
      renderBody();
      return;
    }

    var cmdLen = SCENARIOS[key].cmd.length;
    var pos = 0;
    state.typingDone = false;
    state.visibleStdoutCount = 0;
    renderBody();

    var charIntervalMs = cmdLen > 75 ? 36 : 46;
    var iv = setInterval(function () {
      pos += 1;
      if (pos >= cmdLen) {
        clearInterval(iv);
        state.typingDone = true;
        renderConsole();
        for (var i = 1; i <= stdoutTotal; i++) {
          (function (count) {
            var t = setTimeout(function () {
              state.visibleStdoutCount = count;
              renderConsole();
            }, 280 + (count - 1) * 340);
            timers.push(t);
          })(i);
        }
        return;
      }
      renderConsole(pos);
    }, charIntervalMs);
    timers.push(iv);
  }

  buildChrome();
  startScenario('http-zip', true);

  window.addEventListener('plyfs:langchange', function () {
    syncTabsChrome();
    renderBody();
  });
})();
