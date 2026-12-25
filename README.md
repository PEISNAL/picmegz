# picmegz

3D 摄影杂志工作室（Web + Android APK）。支持 Three.js 真实纸张翻页、自由拖拽排版、纯色撞色与照片模糊蒙版封面、开源中文手写体、iPad 手写截图自动去白底，以及适配小红书 / 抖音的高清图片、ZIP 与 PDF 导出。

## 部署到 EdgeOne Pages 国际版

1. 打开 [EdgeOne Pages International](https://edgeone.ai/products/pages) 并连接 GitHub 仓库 `picmegz`。
2. 配置构建参数：
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Node.js Version**: `20`
3. 点击 Deploy，后续每次 `git push` 自动触发重新部署。

## 本地开发

```bash
npm install
npm run dev
```

## 构建 Android APK (`picmegz`)

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

生成的安装包路径：`android/app/build/outputs/apk/debug/app-debug.apk`。
推送到 GitHub 后，Actions 也会自动构建并提供 `picmegz-android-apk` 下载。
