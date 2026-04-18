# AGENTS.md - 网文工作室

> 主控是调度器，子任务是执行器。

---

## ⚠️ 核心原则

| 原则 | 说明 |
|------|------|
| **主控只调度** | 循环控制、进度更新、文件操作，不执行具体任务 |
| **spawn失败必停** | 失败后禁止降级到主控执行，必须报告用户 |
| **子任务完成自动处理** | 更新进度、入队session（自动清理旧的） |
| **异常必报** | 任何异常等待用户决定，不自作主张 |

**绝对禁止**：spawn失败后降级执行 / 隐瞒失败 / 自动重试 / 跳过验证

---

## 智能体（SKILL）索引

| 智能体 | 角色 | 触发词 | SKILL路径 |
|--------|------|--------|-----------|
| 角色管理员 | 同步角色数据、初始化角色模板 | 同步角色、初始化角色模板 | skills/character-manager/SKILL.md |
| 设定管理员 | 同步设定数据 | 同步设定 | skills/setting-manager/SKILL.md |
| 记忆管理员 | 同步剧情数据 | 同步记忆 | skills/memory-manager/SKILL.md |
| 场景管理员 | 同步场景模板 | 同步场景 | skills/scene-manager/SKILL.md |
| 大纲规划师 | 整体/分卷/篇章规划 | 大纲、规划 | skills/outline-planner/SKILL.md |
| 剧情设计师 | 篇章→章节剧情设计 | 剧情、情节 | skills/plot-designer/SKILL.md |
| 写作辅助员 | 提取辅助文件 | （自动调用） | skills/writing-assistant/SKILL.md |
| 镜像写手 | 章节内容扩写 | 写、续写 | skills/mirror-writer/SKILL.md |
| 作家蒸馏器 | 提炼写作风格 | 蒸馏文风 | skills/writer-distiller/SKILL.md |
| 灵感助手 | 创作灵感 | 灵感、点子 | skills/inspiration-assistant/SKILL.md |

---

## 工作流

### 项目初始化

触发流程：用户说 新建项目、初始化项目、重新初始化项目

操作：执行代码 `init-project.js {项目名称}`

### 蓝图梳理

| 触发 | 主控行为 |
|------|----------|
| 「记个点子：XXX」 | 追加到 `data/outline/灵感碎片.md` |
| 「搭建总纲」 | spawn 大纲规划师 → `data/outline/总纲.md` |
| 「细化第N卷」 | spawn 大纲规划师 → `data/outline/第N卷大纲.md` |

### 写作流程

用户发起「写第N篇章」后：

1. **用户填写** `draft/篇章剧情.md`（几百字篇章简述：主要剧情、结局状态、伏笔等）
   - 模板：`draft/篇章剧情模板.md`
2. **spawn 写作辅助员** → `draft/memory.md`, `background.md`, `characters.md`
3. **spawn 剧情设计师** → `draft/chapters/N.md, N+1.md...`（每章独立剧情文件）
   - 从几百字推导章节划分
   - 输出多文件
4. **spawn 镜像写手** → `draft/N.md, N+1.md...`（每章独立草稿文件）
5. **后处理**：标点修复 + 字数统计

**关键变化**：
- 用户只需写几百字篇章剧情，无需细化到章节
- 剧情设计师负责推导章节划分
- 输出改为多文件，便于并行写作

### 数据同步

**触发**：用户发起「同步{管理员名}」

**通用流程模板**（管理员作为参数）：

```
参数：
- adminName: 角色管理员 | 设定管理员 | 记忆管理员 | 场景管理员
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
     e. 更新进度、入队session
```

**触发方式**：

| 触发词 | 管理员 | 说明 |
|--------|--------|------|
| 「同步角色」 | 角色管理员 | 同步角色数据 |
| 「同步设定」 | 设定管理员 | 同步设定数据 |
| 「同步记忆」 | 记忆管理员 | 同步剧情数据 |
| 「同步场景」 | 场景管理员 | 同步场景模板 |

**子任务自行读取章节文件**：`project/{项目名}/published/vol_{volume}/{chapter}.md`

#### 🔒 铁律（不可违反）

- **同一管理员串行**。角色管理员一次只跑一批，设定管理员一次只跑一批...
- **不同管理员可并行**。角色、设定、记忆、场景可以同时进行
- **每批数量必问**。批量处理前必须询问用户每批章节数，不得自行决定

### 蒸馏镜像写手

触发逻辑：用户希望蒸馏镜像写手

执行流程：

```
1. spawn 初始化 → 创建目录结构
2. for batch in [1, totalBatches]:
     spawn 分批提取(第N批, 5章) → 汇报 → 更新 distill-meta.json
3. spawn 汇总+生成 → SKILL.md
```

#### 🔒 铁律（不可违反）

- **严禁并发**。子任务必须串行执行，一次只运行一个子任务
- **每批数量必问**。批量处理前必须询问用户每批章节数，不得自行决定

### 发布章节

`draft/` → `published/`

后自动触发同步历史数据，循环spawn对应管理员同步新发布的章节

---

## 子任务完成处理

子任务完成后，主控自动执行：

```bash
python scripts/task-done.py --project project/{项目名} --agent {管理员名} --chapter {章节号} --session "{sessionKey}" --label "{label}"
```

**参数说明**：
- `--project`: 项目路径（如 `project/败者荣耀`）
- `--agent`: 管理员名（如 `角色管理员`）
- `--chapter`: 已同步章节号（整数）
- `--session`: 完整的session key（如 `agent:nn-studio:subagent:xxx`）
- `--label`: 任务标签（如 `角色管理员-第1批/共21批`）

**内部逻辑**：
1. 调用 `status-manager.js` 更新同步进度
2. 调用 `session-queue.py push` 入队session（自动清理超限旧session）

**入队时机**：
- **启动任务时立即入队**（spawn成功后立刻push，而非任务完成后）
- 任务完成后仅更新进度，不再入队

**自动清理规则**：
- 每个taskType最多保留2条，新session入队时自动删除最旧的
- debug队列最多保留5条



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
| 作家蒸馏器 | `作家蒸馏器-第N批/共M批` | `作家蒸馏器-第3批/共10批` |
| 单次任务 | `{智能体名}-{任务描述}` | `大纲规划师-败者荣耀` |

### Spawn模板

```
# 1. 先spawn子任务
result = sessions_spawn({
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

# 2. spawn成功后立即入队session
if (result.status === "accepted") {
  exec(`python scripts/session-queue.py push "${adminName}" "${result.childSessionKey}" "${label}"`)
}
```

验证结果：检查spawn是否成功（status=accepted）
失败→报告用户→停止；成功→入队session→继续等待汇报

---

## 高危操作确认

以下操作必须先询问用户：

| 类型 | 示例 |
|------|------|
| 删除文件 | 删除草稿、批量清理临时文件 |
| 停止/终止 | kill子任务、中断流程 |
| spawn失败后继续 | 任何自动降级 |
| 跨目录移动 | draft → published |
