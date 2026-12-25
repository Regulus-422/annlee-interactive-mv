# 超附身 · HYPER POSSEESSED

**ANNLEE 2.0　/　交互式 MV　/　K01 冷启动**

Annlee 在白色实验室醒来。墙上的屏幕里，她总比自己早动半拍。想要逃出去，玩家必须让她的每一次格挡、闪避和反击都听从外部指令。

[**下载与项目档案**](https://github.com/Regulus-422/annlee-interactive-mv/releases/tag/v0.1.0)　·　[四间房的故事与节拍设计](DESIGN.md)　·　[单文件试玩](index.html)

## 开始体验

从发布页下载 `index.html`，保存到电脑后用支持 WebGL 2 的浏览器打开。音乐、字体和程序都在文件内，无需联网。也可以通过仓库上方的 **Code → Download ZIP** 下载工程，解压后打开根目录的 `index.html`。

- **开始游戏**　按 E 从椅上起身。WASD 移动，拖动鼠标环顾，E 调查。到主控台拉出接头，音乐开始。
- **直接对战**　按 R 进入 32 秒的对战。圆环合拢时按 ← 或 → 闪避，点按空格格挡，长按空格连续出拳，P 暂停。13 次判定命中 8 次后，走到门口按 E。
- **自动放映**　观看完整对战，按节拍键随时接管。**大招试映** 从第 20 秒开始。

画面含快速运镜和节拍闪光。建议横屏体验。

## 项目档案

| 分类 | 内容 |
| --- | --- |
| [01 · 可玩工程](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/01-WebGL-K01.zip) | K01 源码、离线网页、生成脚本与自动检查 |
| [02 · 游戏设计](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/02-Game-Design.zip) | 四间房叙事、节拍设计、前期美术手册 |
| [03 · 字体](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/03-Fonts.zip) | 可安装字体、网页字体、样张与试字页 |
| [04 · 封面与字标](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/04-Covers.zip) | 封面、字标、徽章、可编辑源文件 |
| [05 · 美术评审](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/05-Art-Review.zip) | 整站 HTML、评审快照、历史与本地后台 |
| [06 · 角色与场景](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/06-Concept-Art.zip) | 50 张三联设定板、其他角色、场景关键帧和对战画面 |
| [07 · 配乐与预演](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/07-Music-and-Camera.zip) | 四首原型配乐、四场景运镜预演 |
| [08 · Godot 原型](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/08-Godot-K01.zip) | 原生实验室工程、镜头原型与测试 |
| [09 · 角色制作存档](https://github.com/Regulus-422/annlee-interactive-mv/releases/download/v0.1.0/09-Annlee-Model-Archive.zip) | 历史角色分件、绑定、动作和对照试玩 |

**版本范围**　当前可探索和对战的是 K01 白色实验室。K02–K04 处于剧情、配乐、谱面与镜头预演阶段。当前 WebGL 2 版本在运行时生成 Annlee、工作人员、场景、骨架和动画。早期模型与 Godot 路线单独存档。下载后的评审改动保存在本机。

## 从源码构建

Python 3.9+ 可生成网页。运行完整检查另需 Node.js 18+，均使用标准库。

```sh
python3 build.py
python3 check.py
```

`src/` 包含程序化角色、实验室、运镜、判定和谱面数据。`assets/` 包含运行字体、配乐与手册。`tests/` 复核出手距离、按键时序、遮挡、走位和镜头连续性。生成的走位缓存不需要手动维护。

## 创作说明

作品从艺术项目 *No Ghost Just a Shell* 中的 Annlee 形象出发，追问算法、记忆与身体之间的关系。历史素材与参考出处见前期手册。仓库公开供查看与体验，未附统一开源许可。
