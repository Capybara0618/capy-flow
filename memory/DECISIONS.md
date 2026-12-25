# 网站决策索引

这里记录会影响多个模块的结论。具体选项和验收细节以链接中的设计记录为准。

| 范围 | 已确定 | 实施时核对 |
| --- | --- | --- |
| [首发范围](../phase-01/10-首发范围与功能定稿.md) | 中文，访客免注册。首页通往写作、实验室、碎片、听歌房和我 | 走通文档里的五条访客与作者路径 |
| [品牌与导航](../phase-02/02-品牌标识.md) | 黄金椰猪、黄色随身听、深浅两套外观 | [探索菜单](../phase-02/08-全屏探索菜单.md)兼顾键盘与触屏，去掉装饰性右上箭头 |
| [阅读](../phase-03/02-正文阅读.md) | 四类正文，阅读位置记忆与列表筛选恢复 | 代码横滑、长文目录、评论失败后保留输入 |
| [互动作品](../phase-03/07-水豚邮局.md) | 首件作品为水豚邮局，在线明信片保留 90 天 | 原型不寄信，正式实现需验证撤回、过期、失败和滥用处理 |
| [听歌房](../phase-03/09-听歌房.md) | 关联网易云，访客主动开启声音 | 实测播放权限、跨页续播与外链降级 |
| [作者工作台](../phase-03/11-作者登录与工作台.md) | 仅作者登录，电脑写长文、手机发碎片 | 草稿与线上版本分离，检查冲突恢复和[定时发布](../phase-03/13-草稿与发布.md) |
| [首页动效](../phase-04/01-黄点与播放器.md) | 黄点与播放器联动已确认，水豚单独审阅 | [交互记录](../phase-04/02-水豚互动.md)中的旧版演示只供对照 |
| [水豚头型](CHARACTER.md) | [头部 17](../character/previews/17-head-review.webp)已确认，正面选 B，斜前和侧面沿用 02 | [坐姿 18](../character/previews/18-seated-front-triptych.webp)正面已确认，沿用 04 的斜前与侧面。[六视图](../character/index.html)全部确认，斜后 08、背面 05 中格、俯视 09 |
| [听歌坐姿](../character/README.md) | [正侧面 19](../character/previews/19-listening-side.webp)、[正面 20](../character/previews/20-listening-front.webp)和[斜前 21](../character/previews/21-listening-front-angle.webp)已确认，21 优先用于首页和三维模型的主视角参考 | [斜后 22](../character/previews/22-listening-rear-angle.webp)与[背面 23](../character/previews/23-listening-back.webp)及[俯视 25](../character/previews/25-listening-overhead.webp)通过。[听歌六视图](../character/listening.html)用于造型，24 仅参考按键排列，尺寸待正交校准 |
| [正交比例](../character/orthographic.md) | 头梁至坐面 100，机身宽 × 深 × 高为 78 × 28 × 38。按 20 定宽、19 定深，25 仅参考遮挡 | 26–29 号正交四视图已整体验收通过，进入 Blender 第七版素模，遮挡和按键间距在模型中核实 |

**尚未决定**　技术栈、内容存储与备份、播放能力、托管、域名、年度成本和性能预算放在第五阶段。设计评审通过不代表功能已经实现。
