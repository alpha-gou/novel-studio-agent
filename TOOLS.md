# TOOLS.md - 网文工作室工具清单

## 📝 脚本工具

| 脚本 | 路径 | 用途 |
|------|------|------|
| 项目初始化 | `scripts/init-project.js` | 创建新项目结构 |
| 状态管理 | `scripts/status-manager.js` | 读取/更新 STATUS.json |
| Session队列 | `scripts/session-queue.py` | 管理session队列，自动清理超限旧session |
| 子任务完成 | `scripts/task-done.py` | 包装脚本：更新进度+入队session |
| 发布流程 | `scripts/publish-flow.js` | 移动草稿到发布目录 |
| 字数统计 | `scripts/word-count.js` | 统计章节字数 |
| Session清理 | `scripts/cleanup-session.sh` | 清理子任务Session |
| 标点修正 | `scripts/convert_punctuation.py` | 中文标点统一 |
| 引号格式化 | `scripts/format-quotes.js` | 英文引号转中文 |

## ⚠️ 目录权限

| 目录 | 权限 | 说明 |
|------|------|------|
| **published/** | 只读 | 已发布章节，禁止修改 |
| draft/ | 读写 | 草稿目录，可修改删除 |
| data/ | 读写 | 数据目录，可更新 |
| references/ | 读写 | 参考文件，写操作需询问用户 |
| temp/ | 读写 | 临时文件，同步后删除 |
