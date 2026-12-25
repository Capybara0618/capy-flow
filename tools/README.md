# 原型工具

浏览样稿可直接打开仓库中的 HTML、SVG 和 PNG。此目录保留制作过程中的脚本，运行出图脚本会覆盖对应编号的画面，建议在单独的工作副本中试验。编号较早的试稿与当前定稿可能不同。

## 日常检查和角色预览

在仓库根目录用 Node.js 22 或更新版本运行 `node tools/check.cjs`。无需安装依赖，检查 Git 索引中的相对链接、页面静态引用和角色预览大小。请先暂存本次新增的文件。脚本检查工作区内容，不能代替在浏览器里验证交互。

[角色审阅页](../character/index.html)和[交接记录](../memory/CURRENT.md)使用已提交的 WebP 预览。浏览无需安装任何工具。只在新增或更新原图时重建。推荐在仓库根目录执行以下命令，依赖放在忽略目录中。

```sh
npm install --no-save --package-lock=false --prefix tools sharp@0.35.5
node tools/previews.cjs
```

脚本读取 character 中带编号的 PNG 及三张原始参考图，保留比例，长边至多 1440 像素。单张上限 300 KB。原图仍保存在原处。提交前核对本轮预览与对应原图，清点不再引用的旧预览。

## 水豚 Blender 母版

在仓库根目录执行。生成器使用 Blender 4.5.3 LTS 自带的 Python 与 NumPy。先备份手工修改过的母版，完整运行会重建 model 目录下的同名模型和各角度图片。

```sh
blender --background --factory-startup --python-exit-code 3 --python tools/capy-model.py -- final
npm install --no-save --package-lock=false three@0.180.0 playwright
node tools/verify-capy.mjs
node tools/capy-review.cjs
```

把 final 换成 quick 只生成低采样试图 test-hero.png，换成 assets-only 只重建模型。脚本检查身体网格连通性与非流形边，再用 Three.js 的 GLTFLoader 验证导出文件、颜色、五官与配件。最后一条命令用本机的 Microsoft Edge 在电脑和移动宽度下检查四个角度、四个局部视图、第五版与第六版素模的切换，并更新六张对照图。鼻口近景用两张原画的鼻孔位置对齐模型，换镜头后需复核取景。手动查看可用浏览器打开 [造型审阅](../model/index.html)。网页毛发和动作需另行验证。

## 检查搜索面板

在已安装 Microsoft Edge 和 Node.js 的环境中，从仓库根目录运行以下命令。

```sh
npm install --no-save --package-lock=false playwright
node tools/search-review.cjs
```

该脚本使用 Playwright 控制 Edge，在 1440、390 和 320 像素宽度检查本地搜索、键盘选项、模拟输入法选词、焦点恢复、主题切换及最近搜索。它会刷新 47 至 49 号截图。未安装资源圆体时预览会使用系统字体。

运行 `node tools/feedback-review.cjs` 可检查外观、键盘焦点与模拟评论的等待、失败、重试和审核状态，并更新 51 至 53 号截图。

运行 `node tools/writing-review.cjs` 可在五种视口核对写作列表与返回位置，并生成第三阶段的电脑、手机对照图。

运行 `node tools/reading-review.cjs` 可从列表进入技术文章，检查目录、代码横滑、阅读进度、重访和跨页返回，并更新第三阶段的 07 至 10 号图稿。

运行 `node tools/stories-review.cjs` 检查项目记录、生活随笔、乐评豚的阅读交互，并更新第三阶段的 13 至 15 号图稿。

运行 `node tools/comments-review.cjs` 检查篇间跳转、回复、空评论、等待审核、断网重试与重新加载，并更新第三阶段的 17 至 20 号图稿。

运行 `node tools/lab-review.cjs` 检查实验室的五种水豚、试写和重开、单件作品、目录与写作往返，更新第三阶段的 22 至 24 号图稿。

运行 `node tools/detail-review.cjs` 检查作品详情、试写保留、分镜放大、目录返回和项目记录，更新第三阶段的 26 至 28 号图稿。

运行 `node tools/mail-review.cjs` 检查邮局的离线寄信、拆信、回信与取信流程，以及提交失败、退信和撤回情景，更新第三阶段的 30 至 32 号图稿。

运行 `node tools/moments-review.cjs` 检查碎片时间线、月份切换、分享定位、看图返回与回复，更新第三阶段的 34 至 36 号图稿。

运行 `node tools/listening-review.cjs` 检查听歌房七处交互、场景切换、收藏分类和乐评往返，并更新第三阶段的 39 至 41 号图稿。

运行 `node tools/me-review.cjs` 检查个人页的标题换行、外观、无推荐状态、站内去向与返回，核对 GitHub 链接并更新第三阶段的 43 至 45 号图稿。

运行 `node tools/studio-review.cjs` 检查作者登录分支、手机快捷入口、试写与暂存、退出及两种外观，更新第三阶段的 47 至 49 号图稿。不会连接 GitHub。

运行 `node tools/editor-review.cjs` 检查文章双模式编辑、导入导出、插入图片与代码、电脑及手机预览，更新第三阶段的 51 至 53 号图稿。

运行 `node tools/publish-review.cjs` 检查草稿、历史版本、模拟同步、定时发布、更新、撤回与回收站，更新第三阶段的 55 至 57 号图稿。无外部发布操作。

运行 `node tools/compose-review.cjs` 检查手机快捷入口、选图排序、失败重试、配歌、首页预览和分享定位，更新第三阶段的 59 至 61 号图稿。不上传照片。

运行 `node tools/manage-review.cjs` 可在八种宽度检查作品预览、音乐收藏、评论审核、媒体库引用与恢复，以及工作台的配歌、最新评论和退出重置，更新第三阶段 63 至 65 号截图。

运行 `node tools/settings-review.cjs` 可在八种宽度检查访问统计、个人资料和首页选读，另从工作台核对文章发布与撤回、精选作品、独立音乐推荐和碎片配歌，更新第三阶段 67 至 69 号截图。

运行 `node tools/states-review.cjs` 可在八种宽度检查卡带页与碎片的通用状态，覆盖插画加载失败、减少动态效果、分享定位恢复和连续重试，更新第三阶段 71 至 73 号截图。

## 第四阶段动效

安装 Playwright 与 sharp 后运行以下脚本。前者检查黄点轨迹、暂停、收起、切歌、拖动吸边、缓冲、失败与仅站外模式，生成第四阶段 02 和 03 号截图。后者逐帧采样并生成 04 号四倍慢放动图与手机对照图。动图中省略了中间的播放时长。

```sh
npm install --no-save --package-lock=false playwright sharp
node tools/motion-review.cjs
node tools/motion-board.cjs
```

运行 `node tools/touch-review.cjs` 可检查水豚动作试样，生成 06、07 号截图与 08 号动图和手机对照图。需要可用的 WebGL 2。脚本用 Edge 模拟触屏，核对转身与页面滚动、部位识别、长按、连续点击、键盘、减少动态效果和静态回退。动图按指定时刻采样，不能据此判断设备上的实时帧率。

运行 `node tools/mascot-texture.cjs` 可重新打包日夜定稿和背部绒毛样本，生成离线纹理文件 `phase-04/05-plush.js`。嵌入的图像沿用原画的保留权利声明。

运行 `node tools/studio-board.cjs` 可生成 06 号夜间首页、09 号六视角对照、夜间环绕动图以及 10 号原图和网页截图对照。脚本取 1448 像素宽的首页初始帧，分别检查日夜各五处取样区域的 RGB 通道平均绝对误差。仅用于发现纹理丢失或位置错位，不能代表所有视角的相似度。脚本从实时 WebGL 场景采样，环绕仅用于对照。正常浏览时，水豚保持访客选定的视角。

## 出图工具

- `proof.py`、`marks.py`、`capy_v2.py`、`front.py` 和 `sections.py` 生成字形、站标及栏目图稿。
- `home-day.cjs`、`postcard.cjs`、`post-office.cjs` 和 `mobile-home.cjs` 分别保留不同阶段的首页排版。
- `menu-art.cjs` 生成全屏菜单。`player-sheet.cjs` 是随身听前稿，`deck-board.cjs` 是包含吸边和音量控制的版本。

原出图环境为 Windows、Python 3.12、fontTools 4.69.1、Node.js、Playwright 1.62.1 和 Edge。Python 需能通过 python 命令调用。脚本读取现有图片和矢量稿，部分依赖 Windows 系统字体。字体文件不随仓库分发。[字体来源与样张](../phase-02/01-视觉基准.md)中列了版本。需要复现时将有权使用的资源圆体 CN 和霞鹜 975 圆体 SC 放到本目录，文件名见 [proof.py](proof.py)。
