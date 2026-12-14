# 北京看房记录

GitHub Pages 展示：https://zhaoliang-github.github.io/beijing-home-viewing/

这是看房内容唯一维护的 Git 仓库。

公开站点：https://beijing-home-viewing-1205.zhaoliang-zl.chatgpt.site/

综合排序：https://beijing-home-viewing-1205.zhaoliang-zl.chatgpt.site/ranking

这个目录保存完整静态页面、结构化数据、地铁与小区示意地图、实际户型图和可下载的 Excel。无需 API 密钥、账号或构建步骤。可在本目录执行 `python3 -m http.server 8080`，然后访问 `http://localhost:8080/`；排序页为 `ranking.html`。

## 数据口径

当前确认清单涉及 290 个小区、累计通过条件的 618 套房源。每小区按单价保留前 10 套，页面和 Excel 实际展示 611 套，附 625 张户型图引用。前10名外的房源仍保留合格档案，不改为不合格。实时快照时间及文件 SHA-256 见 `snapshot-manifest.json`。

筛选要求：挂牌总价不超过 400 万，两居、两居加书房或三居，已核本套实际户型图，已核小区入口到最近地铁站步行不超过 2 公里。沙河高教园、沙河、巩华城、朱辛庄四站放宽至 2.5 公里。地铁到西二旗按早高峰约 50 分钟估算，含换乘；不等同于从家到公司的完整通勤时间。

内部历史Excel综合分为总价30%、位置30%、面积25%、户型15%；网页推荐采用下文最新居住品质标准。原始数据保留来源链接及核验时间；挂牌和可售状态可能变化。主队列含 13,782 条地图排查记录，另保留 6,875 条预筛附录（下载目录 CSV），共 20,657 条目录审计记录，记录条数不等同独立物理小区数量。12,630 个步行初筛 ID 已执行首次新房和二手房检索，不代表各小区全部在售房源均已完成核验。待核记录在地图中单独标记，不混入确认房源。

## 文件

- `index.html`：地图、搜索、房源详情、户型收藏。
- `ranking.html`：独立综合排序页。
- `current-houses.json`：已确认展示数据及评分。
- `community-coverage.json`：全量小区排查状态。
- `metro-network.json`：地铁示意线路。
- `assets/plans/`：本套户型图；文件名由内容散列生成。
- `downloads/` 保存确认房源、综合排序及全量排查表。为满足托管服务的单文件限制，确认表按小区行分卷内嵌户型图。`当前确认房源.xlsx` 是第一卷，后续卷名为 `当前确认房源-图册02.xlsx` 等。每卷均保留完整房源清单和图链接，表头注明本卷嵌图范围。离线查看链接时请保留同级的 `assets/plans/` 目录。
- `notes/`：用户关注小区的专项核对说明。

收藏由看房站点统一保存，地图、推荐、收藏页共用；站点所有者管理收藏，GitHub Pages只读同步。

## 更新

从已完成入口、价格、实际户型图和去重核验的静态导出同步：

```sh
python3 scripts/sync_snapshot.py --source-dist /path/to/validated/dist
```

脚本只复制站点所需文件，清除导出表格中的本机路径，保留 Excel 公式、已计算值和嵌入图片，生成可复核的文件清单。更新后检查数据、下载链接和页面，再提交本仓库的更新并推送。推送 main 后，GitHub Actions 自动发布 GitHub Pages；现有 Sites 地址由资料接续同步更新，两个展示页使用同一份快照。


每次同步并发布后检查仓库、导出与线上站点一致：

```sh
python3 scripts/verify_alignment.py --source-dist /path/to/validated/dist
```

默认逐文件核对全部本地快照，并在线核对页面数据、结构化数据及应用脚本/样式。加 `--full` 会额外下载并核对全部图片和表格；一般仅首次发布或资产有变化时使用，避免每批重复下载大表。脚本返回不一致时应先修复再报告同步完成。


## 页面入口与推荐标准

网站导航仅保留[地图](https://zhaoliang-github.github.io/beijing-home-viewing/)、[推荐](https://zhaoliang-github.github.io/beijing-home-viewing/ranking.html)、[收藏](https://zhaoliang-github.github.io/beijing-home-viewing/favorites.html)，Excel档案保留在数据目录，页面不再提供下载入口。收藏由看房站点统一保存，GitHub展示页只读同步。

推荐采用居住品质60%、总价20%、位置15%、建筑面积5%。八项品质为南北通透、全明（含厨卫）、客厅朝南、主卧朝南、次卧朝南比例、主体标准长方形且无斜墙、空间高效利用、南向面宽大且进深浅。先按已核户型适配程度分组，再以已核依据比较；明显异形、无效角落或南向展开不足的靠后，面积大不能补偿这些结构短板。2026年12月14日已覆盖当前展示的559套、573张户型图引用，所有房源均保留八项核验结论及本套图片绑定；本轮补齐181套的194张图，并复看同期新增2套及已有多图房源。311套八项可明确判断，248套仍有图示不明项，尚未看图为0套。图示不明保留原因，既不加已核品质分，也不显示最终匹配分；已看图不表示八项全部满足。当前暂无核心品质全部核实符合的房源。后续新增房源的实际覆盖率以页面及current-houses.json中的qualityRanking为准。测试命令：`node scripts/test_layout_quality.cjs`。


收藏与房源数据以[看房站点](https://beijing-home-viewing-1205.zhaoliang-zl.chatgpt.site/)为唯一来源。本仓库及 GitHub Pages 仅供公开展示：打开页面时直接读取站点最新数据和收藏；收藏仅在站点由所有者管理，不使用 GitHub 浏览器的本地收藏。站点收藏每30秒自动刷新，切回页面时也会同步。
