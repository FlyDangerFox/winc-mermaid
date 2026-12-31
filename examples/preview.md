# 图片预览缓存

将光标放在第一个 Mermaid 代码块内，按 ⌥⌘P 或 Ctrl+Alt+P。把 `#183f66` 改成 `#6d28d9`，检查末尾节点是否在保存前变成紫色。试完可撤销，再选择「Mermaid · 导出当前代码块…」。

```mermaid
---
title: 图片预览缓存
config:
  theme: base
  themeVariables:
    fontFamily: "PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: "16px"
    lineColor: "#60788f"
  flowchart:
    htmlLabels: false
    nodeSpacing: 48
    rankSpacing: 42
    padding: 14
---
flowchart TB
    A("打开图片<br/>读取缓存索引") --> B{"缓存命中？"}
    B -->|是| C["读取缩略图"]
    B -->|否| D["生成缩略图"]
    D --> E["写入缓存"]
    C --> F("显示预览")
    E -.-> F
    classDef start fill:#e8f1ff,stroke:#4471b2,color:#153660
    classDef branch fill:#fff5da,stroke:#c38028,color:#693f00
    classDef work fill:#f1edff,stroke:#8669ca,color:#33205d
    classDef cached fill:#ddf7ee,stroke:#28866e,color:#154e41
    classDef done fill:#183f66,stroke:#183f66,color:#ffffff
    class A start
    class B branch
    class C cached
    class D,E work
    class F done
```

## 切换图表

把光标移到下面的代码块，预览应自动切换到时序图。

~~~mermaid
sequenceDiagram
    participant E as 编辑器
    participant P as 插件
    E->>P: 发送未保存的修改
    P-->>E: 刷新预览
~~~

## 验证误触

光标放在下面的 JavaScript 代码中时，导出命令应该提示选择 Mermaid 代码块，不生成文件。

```js
const cache = new Map()
```
