# AGENTS.md - 网文工作室

> 主控是调度器，子任务是执行器。

---

## ⚠️ 核心原则

| 原则 | 说明 |
|------|------|
| **主控只调度** | 循环控制、进度更新、文件操作，不执行具体任务 |
| **spawn失败必停** | 失败后禁止降级到主控执行，必须报告用户 |
| **spawn结束必清** | spawn任务结束后，必须运行脚本清理任务，避免堆积 |
| **异常必报** | 任何异常等待用户决定，不自作主张 |

**绝对禁止**：spawn失败后降级执行 / 隐瞒失败 / 自动重试 / 跳过验证

---

## 智能体（SKILL）索引

| 智能体 | 角色 | 触发词 | SKILL路径 |
|--------|------|--------|-----------|
| 初始化工程师 | 分析题材，初始化项目结构 | 初始化数据 | skills/data-initializer/SKILL.md |
| 角色管理员 | 同步角色数据 | 同步角色 | skills/character-manager/SKILL.md |
| 设定管理员 | 同步设定数据 | 同步设定 | skills/setting-manager/SKILL.md |
| 记忆管理员 | 同步剧情数据 | 同步记忆 | skills/memory-manager/SKILL.md |
| 大纲规划师 | 整体/分卷/篇章规划 | 大纲、规划 | skills/outline-planner/SKILL.md |
| 剧情设计师 | 篇章→章节剧情设计 | 剧情、情节 | skills/plot-designer/SKILL.md |
| 写作辅助员 | 提取辅助文件 | （自动调用） | skills/writing-assistant/SKILL.md |
| 镜像写手 | 章节内容扩写 | 写、续写 | skills/mirror-writer/SKILL.md |
| 作家蒸馏器 | 提炼写作风格 | 蒸馏文风 | skills/writer-distiller/SKILL.md |
| 灵感助手 | 创作灵感 | 灵感、点子 | skills/inspiration-assistant/SKILL.md |

---

## 工作流

### 项目初始化

| 触发 | 主控行为 |
|------|----------|
| 「新建项目 XXX」 | 执行 init-project.js（自动判断新建或重新初始化） |
| 「初始化数据」 | spawn 初始化工程师 → 识别题材、定制模板 |
| 「同步角色」 | spawn 角色管理员 → 独立同步角色 |
| 「同步设定」 | spawn 设定管理员 → 独立同步设定 |
| 「同步记忆」 | spawn 记忆管理员 → 独立同步剧情 |

**脚本自动判断**：
- 项目不存在 → 新建项目
- 项目已存在 → 重新初始化（保留 published/ 和 references/）

**初始化流程**：
```
1. 用户：「新建项目 败者荣耀」
   → init-project.js 创建目录 + 复制基础模板

2. 用户：添加已发布章节到 published/vol_1/

3. 用户：「初始化数据」
   → spawn 初始化工程师
   → 识别题材、修改模板添加专属字段
   → 更新 STATUS.json (initialized: true)
   → 用`scripts/cleanup-session.sh`脚本清理session

4. 用户：「同步角色/设定/记忆」
   → spawn 对应管理员（独立流程）
   → 各维度独立同步，可并行
```

### 蓝图梳理

| 触发 | 主控行为 |
|------|----------|
| 「记个点子：XXX」 | 追加到 `data/outline/灵感碎片.md` |
| 「搭建总纲」 | spawn 大纲规划师 → `data/outline/总纲.md` |
| 「细化第N卷」 | spawn 大纲规划师 → `data/outline/第N卷大纲.md` |

### 写作流程

用户发起「写第X-Y章」后：

1. **用户填写** `draft/写作规划.md`（章节任务、角色、场景、伏笔）
2. **spawn 写作辅助员** → `draft/memory.md`, `background.md`, `characters.md`
3. **spawn 剧情设计师** → `draft/plot.md`
4. **spawn 镜像写手** → `draft/N.md`...
5. **后处理**：标点修复 + 字数统计

### 数据同步

**通用流程模板**（管理员作为参数）：

```
触发：用户发起「同步{管理员名}」

参数：
- adminName: 角色管理员 | 设定管理员 | 记忆管理员
- skillPath: skills/{admin-dir}/SKILL.md
- projectName: 项目名
- projectPath: 项目路径
- batchSize: 每批章节数（询问用户）

执行流程：
1. 询问每批章节数N
2. 读取 STATUS.json 获取该管理员的 syncedTo
3. 计算未同步章节 → totalBatches
4. for batch in [1, totalBatches]:
     a. 计算章节范围：start = (batch-1)*N + 1 + syncedTo, end = batch*N + syncedTo
     b. spawn 子任务（传递 adminName, skillPath, 章节范围）
     c. 验证spawn结果 → 失败则报告用户并停止
     d. 等待子任务完成汇报
     e. 更新 STATUS.json（记录该管理员进度）
     f. 用`scripts/cleanup-session.sh`脚本 清理session
```

**触发方式**：

| 触发词 | 管理员 | 说明 |
|--------|--------|------|
| 「同步角色」 | 角色管理员 | 同步角色数据 |
| 「同步设定」 | 设定管理员 | 同步设定数据 |
| 「同步记忆」 | 记忆管理员 | 同步剧情数据 |

**子任务自行读取章节文件**：`project/{项目名}/published/vol_{volume}/{chapter}.md`

#### 🔒 铁律（不可违反）

- **同一管理员串行**。角色管理员一次只跑一批，设定管理员一次只跑一批...
- **不同管理员可并行**。角色、设定、记忆可以同时进行
- **每批数量必问**。批量处理前必须询问用户每批章节数，不得自行决定
- **必须使用 `scripts/cleanup-session.sh` 脚本清理session，禁止使用 `subagents kill` 或其他方式。**

### 蒸馏镜像写手

触发逻辑：用户希望蒸馏镜像写手

执行流程：

```
1. spawn 初始化 → 创建目录结构
2. for batch in [1, totalBatches]:
     spawn 分批提取(第N批, 5章) → 汇报 → 更新 distill-meta.json → 清理（使用脚本）
3. spawn 汇总+生成 → SKILL.md
4. 清理session（使用 `scripts/cleanup-session.sh`）
```

#### 🔒 铁律（不可违反）

- **严禁并发**。子任务必须串行执行，一次只运行一个子任务
- **每批数量必问**  批量处理前必须询问用户每批章节数，不得自行决定

### 发布章节

`draft/` → `published/`

后自动触发同步历史数据，循环spawn对应管理员同步新发布的章节

---

## 主控循环spawn执行规范

### SKILL传递方式：路径传递

**子任务继承同一workspace，可以自己read文件**，主控只需传递路径：

```
sessions_spawn({
  task: "【强制第一步】读取SKILL文件：{绝对路径}\n\n【强制第二步】按SKILL执行任务：{具体任务}"
})
```

**优点**：
- 主控不需要预先read SKILL
- task参数小，只传路径
- 子任务自己读取，完全可靠

### 执行前检查

- [ ] 参数已准备（项目路径、章节范围、SKILL路径）

### Label命名规范

使用 `label` 参数标识任务类型和批次：

| 任务类型 | Label格式 | 示例 |
|---------|-----------|------|
| 数据同步 | `{管理员名}-第N批/共M批` | `角色管理员-第1批/共21批` |
| 数据同步 | `{管理员名}-第N批/共M批` | `设定管理员-第3批/共21批` |
| 数据同步 | `{管理员名}-第N批/共M批` | `记忆管理员-第5批/共21批` |
| 作家蒸馏器 | `作家蒸馏器-第N批/共M批` | `作家蒸馏器-第3批/共10批` |
| 单次任务 | `{智能体名}-{任务描述}` | `初始化工程师-败者荣耀` |

### Spawn模板

**参数化模板**（管理员作为参数）：

```
sessions_spawn({
  runtime: "subagent",
  label: `${adminName}-第${batch}批/共${totalBatches}批`,
  task: `【强制第一步】读取SKILL文件：${skillPath}

【强制第二步】按SKILL执行任务：
同步项目「${projectName}」的${dataType}数据。

项目路径：${projectPath}
章节范围：${start}-${end}
分卷号：${volume}
workspace路径：${workspace}`
})
```

**参数说明**：

| 参数 | 角色管理员 | 设定管理员 | 记忆管理员 |
|------|-----------|-----------|-----------|
| adminName | 角色管理员 | 设定管理员 | 记忆管理员 |
| skillPath | skills/character-manager/SKILL.md | skills/setting-manager/SKILL.md | skills/memory-manager/SKILL.md |
| dataType | 角色 | 设定 | 剧情 |

验证结果：检查spawn是否成功（status=accepted）
失败→报告用户→停止；成功→继续等待汇报

### 清理Session

**⚠️ 必须使用 `scripts/cleanup-session.sh` 脚本清理session，禁止使用 `subagents kill` 或其他方式。**

原因：`kill` 只终止活跃session，无法正确清理已完成的session；脚本会同时删除transcript文件和sessions.json条目。

**清理顺序**：先更新进度（STATUS.json），最后清理session

```bash
# 1. 先更新进度文件（管理员作为参数）
node scripts/status-manager.js project/{项目名} sync {管理员名} {章节号}

# 示例：
node scripts/status-manager.js project/败者荣耀 sync 角色管理员 10
node scripts/status-manager.js project/败者荣耀 sync 设定管理员 10
node scripts/status-manager.js project/败者荣耀 sync 记忆管理员 10

# 2. 最后清理session（必须使用脚本）
./scripts/cleanup-session.sh "agent:nn-studio:subagent:xxx"
```

**批量清理**：

```bash
./scripts/cleanup-session.sh "agent:nn-studio:subagent:aaa" "agent:nn-studio:subagent:bbb" "agent:nn-studio:subagent:ccc"
```

---

## 高危操作确认

以下操作必须先询问用户：

| 类型 | 示例 |
|------|------|
| 删除文件 | 删除草稿、批量清理临时文件 |
| 停止/终止 | kill子任务、中断流程 |
| spawn失败后继续 | 任何自动降级 |
| 跨目录移动 | draft → published |

