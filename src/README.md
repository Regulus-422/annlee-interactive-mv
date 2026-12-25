# K01 · Runtime

从仓库根目录执行 `python3 build.py`。运行时由 game.js 驱动探索、判定和相机，renderer.js 负责 WebGL 2 绘制。geometry.js、body.js、rig.js、annlee.js、staff.js、lab.js、monitor.js 生成几何、骨架、动作和扫描画面。formation.py 生成走位缓存。scene_demo.gd 提供谱面，combat.gd 供构建时核对机位。可执行的 Godot 工程见发布附件 08。
