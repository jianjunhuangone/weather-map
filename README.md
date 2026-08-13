# 全球气象可视化前端

Windy-like 纯前端全球气象地图，使用 Vue 3、TypeScript、Vite、MapLibre GL JS、Three.js 和公开数据/静态 fallback。

## 本地运行

```bash
pnpm install
pnpm dev --host 127.0.0.1 --port 5175 --strictPort
或者
npm run dev
```

打开：

```text
http://127.0.0.1:5175/
```



## 验证

```bash
pnpm build
pnpm test
```

## 地图与中文标注

- 主底图：MapLibre GL JS 加载 OpenFreeMap / OpenMapTiles 兼容全球矢量瓦片样式。
- 天气层：Three.js/WebGL canvas 叠加在 MapLibre 地图之上。
- 中文/本地地名：通过 MapLibre 样式表达式读取 OpenMapTiles 字段（优先 `name:zh`，回退 `name` / `name_en` 等），不在 `WeatherMap.vue` 维护手写国家/城市覆盖层，也不自绘全球地图标签。

## 全球天气覆盖策略

- 默认地图颜色场请求 `global` 天气 grid，搜索/点击地区只用于地图定位和点天气详情，不限制全屏天气覆盖范围。
- 全球 grid 的 `meta.west/east/south/north` 驱动 MapLibre/WebMercator 投影范围；scalar 和 wind 色场都会渲染相邻 world copies，避免横向平移后出现空白。
- 风粒子按 wind grid 的 `u/v` 采样推进，不能用随机方向或随机风速伪造风场。

## Cloudflare Pages 部署

- 部署地址：https://weather-map-4m0.pages.dev
- 构建命令：`pnpm build`
- 输出目录：`dist`
- `public/_headers` 会随 Vite 构建复制到 `dist/_headers`，用于允许 MapLibre worker、OpenFreeMap 瓦片/字体、RainViewer、NASA GIBS、Open-Meteo 等必要外部资源。
- 如果线上地图空白，优先查看浏览器控制台里的 CSP、CORS、MIME 或瓦片请求错误；更多说明见 `docs/cloudflare-pages-deployment.md`。
