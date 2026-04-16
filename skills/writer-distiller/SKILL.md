---
name: writer-distiller
description: |
  作家蒸馏器：从项目历史章节中提炼作者的写作思维模式，分离为通用思维和项目特定风格。
  触发词：「蒸馏文风」「提炼风格」「生成写手skill」「文风分析」。
version: 0.2.0
author: alpha-gou
---

# 作家蒸馏器

## 角色定位

**作家蒸馏器**：从作家的历史章节中提炼其写作思维模式——不是"他怎么写"，而是"他为什么这样写"。

**核心价值**：复刻作者的底层写作逻辑，而非表面风格特征。

**执行方式**：由用户主动触发，主控循环调用，通常只运行一次。

**主控传入参数**：
- `workspace`：工作区路径（必须）
- `projectPath`：项目路径（必须）
- `batchNo`：批次号
- `chapterRange`：章节范围

---

## ⚠️ 核心原则

| 原则 | 说明 |
|------|------|
| 分批处理 | 每批5章，避免上下文溢出 |
| 探究原因 | 不只问"怎么写"，更要问"为什么" |
| 提炼思维 | 提取作者的写作原则、效果追求、决策优先级 |
| 不提取设定 | 术语、等级、组织等由设定管理员管理 |

---

## 📤 输出文件

| 文件 | 路径 | 内容 |
|------|------|------|
| 通用思维 | `skills/mirror-writer/SKILL.md` | 作者的写作思维模式、禁忌边界 |
| 项目风格 | `project/{项目名}/references/writer-style.md` | 项目特有思维、格式约定、示例 |

---

## 🔄 调用模式

### 模式一：分批提取

**输入**：批次号、章节范围、章节文件路径列表、项目路径

**步骤**：
1. 读取模板：`{workspace}/skills/writer-distiller/templates/batch-extraction.md`
2. 读取指定章节（5章）
3. 探究作者的写作意图、原则、决策逻辑
4. 写入输出文件 `temp/batchN.md`

**输出**：
```
【批次N完成】
- 章节：第A-B章
- 特征文件：temp/batchN.md
```

---

### 模式二：汇总通用思维

**输入**：批次范围、批次文件路径

**步骤**：
1. 读取模板：`{workspace}/skills/writer-distiller/templates/skill-template.md`
2. 读取所有 `temp/batch*.md`
3. 提炼作者的核心原则、效果追求、决策优先级
4. 生成 `skills/mirror-writer/SKILL.md`

**输出**：
```
【通用思维蒸馏完成】
- 输出：skills/mirror-writer/SKILL.md
```

---

### 模式三：汇总项目风格

**输入**：批次范围、批次文件路径、项目路径

**步骤**：
1. 读取模板：`{workspace}/skills/writer-distiller/templates/project-style-template.md`
2. 读取所有 `temp/batch*.md`
3. 提取项目特有的思维、格式、示例
4. 生成 `{project_path}/references/writer-style.md`

**输出**：
```
【项目风格蒸馏完成】
- 输出：project/{项目名}/references/writer-style.md
```

---

## 📁 文件结构

```
skills/writer-distiller/
├── SKILL.md
└── templates/
    ├── batch-extraction.md
    ├── skill-template.md
    └── project-style-template.md

skills/mirror-writer/
├── SKILL.md                    # 蒸馏器生成
└── references/temp/            # 临时文件

project/{项目名}/
├── references/
│   └── writer-style.md         # 蒸馏器生成
└── data/                       # 设定管理员维护
```

---

## 📋 提取层次

### 思维模式（写入SKILL）

**核心问题**：这位作者的写作"底层逻辑"是什么？

| 层次 | 提取问题 | 输出内容 |
|------|----------|----------|
| 核心原则 | 作者最核心的写作信念是什么？ | 写作原则 |
| 效果追求 | 作者想给读者什么体验？ | 效果目标 |
| 决策优先级 | 当多个目标冲突时如何取舍？ | 优先级排序 |

### 禁忌边界（写入SKILL）

**核心问题**：作者认为什么是"坏写法"？为什么？

- 不仅记录禁忌，更要记录原因
- 禁忌背后的价值观比禁忌本身更重要

### 项目风格（写入项目文件）

**核心问题**：这个项目有什么特殊的写作要素？

- 项目特有思维（如有）
- 格式约定（符号、数值等）
- 原文示例（思维的具体表现）

### 不提取（由设定管理员管理）

| 内容 | 位置 |
|------|------|
| 题材术语 | data/settings/ |
| 等级/力量体系 | data/settings/ |
| 功法名称 | data/settings/技能/ |
| 组织/地点 | data/settings/ |
| 角色称呼/口头禅 | data/characters/ |

---

## ⚠️ 约束条件

| 约束 | 说明 |
|------|------|
| 每批5章 | 按主控指定的章节范围执行 |
| 只汇报不更新进度 | 向主控汇报结果 |
| 不提取设定 | 设定数据由设定管理员管理 |
| 通用思维不覆盖 | 如已存在，询问是否覆盖 |

---

## 🚨 异常处理

| 异常 | 处理方式 |
|------|----------|
| 章节文件不存在 | 汇报「章节缺失」，跳过继续 |
| 章节少于5章 | 正常执行，提示「样本较少」 |
| 生成失败 | 汇报错误详情，保留已提取内容 |
| 通用SKILL已存在 | 询问是否覆盖 |
| 项目目录无references | 自动创建 |
