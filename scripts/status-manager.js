#!/usr/bin/env node
/**
 * Novel Studio - Status Manager Script
 * 
 * 管理 STATUS.json 中 agent 的状态
 * 
 * Usage:
 *   node scripts/status-manager.js <项目目录> <命令> [选项]
 * 
 * 命令:
 *   get <agent>           查询指定 agent 的状态
 *   set <agent> <字段> <值>  设置指定 agent 的状态字段
 *   init <agent>          将指定 agent 设为已初始化
 *   sync <agent> <章节>   更新指定 agent 的已同步章节
 *   list                  列出项目状态和所有 agent 状态
 *   check                 检查是否所有 agent 都已同步
 *   reset                 重置所有 agent 状态
 */

const fs = require('fs');
const path = require('path');

const AGENTS = ['初始化工程师', '角色管理员', '设定管理员', '记忆管理员', '场景管理员', '作家蒸馏器'];

/**
 * 读取 STATUS.json
 */
function readStatus(projectDir) {
  const statusPath = path.join(projectDir, 'STATUS.json');
  
  if (!fs.existsSync(statusPath)) {
    return { error: 'STATUS.json 不存在', path: statusPath };
  }
  
  try {
    const content = fs.readFileSync(statusPath, 'utf-8');
    return { data: JSON.parse(content), path: statusPath };
  } catch (err) {
    return { error: `读取失败: ${err.message}`, path: statusPath };
  }
}

/**
 * 写入 STATUS.json
 */
function writeStatus(projectDir, status) {
  const statusPath = path.join(projectDir, 'STATUS.json');
  status.updatedAt = new Date().toISOString().split('T')[0];
  fs.writeFileSync(statusPath, JSON.stringify(status, null, 2), 'utf-8');
  return statusPath;
}

/**
 * 统计已发布章节数（支持分卷目录结构）
 * @param {string} publishedDir - published目录路径
 * @param {number} currentVolume - 当前分卷号
 * @returns {object} - { total: 总数, currentVol: 当前分卷数 }
 */
function countPublishedChapters(publishedDir, currentVolume = 1) {
  if (!fs.existsSync(publishedDir)) {
    return { total: 0, currentVol: 0 };
  }
  
  let total = 0;
  let currentVol = 0;
  
  const volDirs = fs.readdirSync(publishedDir, { withFileTypes: true })
    .filter(e => e.isDirectory() && e.name.startsWith('vol_'));
  
  for (const volDir of volDirs) {
    const volPath = path.join(publishedDir, volDir.name);
    const files = fs.readdirSync(volPath).filter(f => f.endsWith('.md') && !f.startsWith('.'));
    total += files.length;
    
    const volNum = parseInt(volDir.name.replace('vol_', ''));
    if (volNum === currentVolume) {
      currentVol = files.length;
    }
  }
  
  return { total, currentVol };
}

/**
 * 获取 agents 对象
 */
function getAgentStatus(status, agentName) {
  if (!status.agents) {
    status.agents = {};
  }
  if (!status.agents[agentName]) {
    status.agents[agentName] = { syncedTo: 0 };
  }
  return status.agents[agentName];
}

/**
 * 查询 agent 状态
 */
function getStatus(projectDir, agentName) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  const agentData = getAgentStatus(status, agentName);
  
  return {
    success: true,
    agent: agentName,
    status: agentData,
    message: `【${agentName} 状态】\n${JSON.stringify(agentData, null, 2)}`
  };
}

/**
 * 设置 agent 状态字段
 */
function setStatus(projectDir, agentName, field, value) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  const agentData = getAgentStatus(status, agentName);
  
  let parsedValue = value;
  // 尝试解析布尔值
  if (value === 'true') parsedValue = true;
  else if (value === 'false') parsedValue = false;
  else {
    try {
      parsedValue = JSON.parse(value);
    } catch (e) {}
  }
  
  agentData[field] = parsedValue;
  writeStatus(projectDir, status);
  
  return {
    success: true,
    agent: agentName,
    field,
    value: parsedValue,
    message: `✅ 已更新 ${agentName}.${field} = ${JSON.stringify(parsedValue)}`
  };
}

/**
 * 设置项目初始化状态
 */
function setInitialized(projectDir, initialized, novelType = null) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  status.initialized = initialized;
  if (novelType) {
    status.novelType = novelType;
  }
  writeStatus(projectDir, status);
  
  return {
    success: true,
    initialized,
    novelType,
    message: `✅ 项目初始化状态已更新: initialized = ${initialized}${novelType ? `, novelType = ${novelType}` : ''}`
  };
}

/**
 * 初始化 agent（设为已初始化，syncedTo = 0）
 */
function initAgent(projectDir, agentName) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  const agentData = getAgentStatus(status, agentName);
  
  agentData.syncedTo = 0;
  writeStatus(projectDir, status);
  
  // 检查是否所有 agent 都已同步
  const allSynced = checkAllSynced(status);
  
  let message = `✅ ${agentName} 已初始化\n\n`;
  if (allSynced.allReady) {
    message += `🎉 所有 Agent 初始化完成！\n\n`;
    message += `现在可以使用：\n`;
    message += `  - 【写作流程】直接说出写作指令\n`;
    message += `  - 【编辑流程】用户主动触发\n`;
    message += `  - 【发布流程】用户主动触发\n`;
  } else {
    message += `尚未初始化的 Agent:\n`;
    for (const agent of allSynced.uninitAgents) {
      message += `  - ${agent}\n`;
    }
  }
  
  return { success: true, agent: agentName, message };
}

/**
 * 更新已同步章节
 */
function syncChapter(projectDir, agentName, chapters) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  const agentData = getAgentStatus(status, agentName);
  
  // 解析章节参数
  let maxChapter = 0;
  for (const ch of chapters.split(',')) {
    if (ch.includes('-')) {
      const [start, end] = ch.split('-').map(n => parseInt(n.trim()));
      if (end > maxChapter) maxChapter = end;
    } else {
      const num = parseInt(ch.trim());
      if (num > maxChapter) maxChapter = num;
    }
  }
  
  const oldSyncedTo = agentData.syncedTo || 0;
  agentData.syncedTo = maxChapter;
  writeStatus(projectDir, status);
  
  return {
    success: true,
    agent: agentName,
    syncedTo: maxChapter,
    previousSyncedTo: oldSyncedTo,
    message: `✅ ${agentName} 已同步至第 ${maxChapter} 章\n之前: 第 ${oldSyncedTo} 章`
  };
}

/**
 * 检查所有 agent 是否都已同步
 */
function checkAllSynced(status) {
  const uninitAgents = [];
  
  for (const agent of AGENTS) {
    const agentData = getAgentStatus(status, agent);
    if (agentData.syncedTo === undefined || agentData.syncedTo === 0) {
      uninitAgents.push(agent);
    }
  }
  
  return {
    allReady: uninitAgents.length === 0,
    uninitAgents
  };
}

/**
 * 列出所有 agent 状态
 */
function listStatus(projectDir) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  const currentVolume = status.volume || 1;
  
  // 统计已发布章节
  const publishedDir = path.join(projectDir, 'published');
  const counts = countPublishedChapters(publishedDir, currentVolume);
  
  let message = `📊 项目状态\n\n`;
  message += `项目名: ${status.projectName || '未知'}\n`;
  message += `类型: ${status.novelType || '待定'}\n`;
  message += `当前分卷: 第${currentVolume}卷\n`;
  message += `已发布章节: ${counts.total}章\n`;
  message += `初始化状态: ${status.initialized ? '✅ 已初始化' : '⬜ 未初始化'}\n`;
  message += `创建时间: ${status.createdAt || '未知'}\n\n`;
  
  message += `Agent 状态:\n`;
  message += `─────────────────────────────────\n`;
  
  for (const agent of AGENTS) {
    const agentData = getAgentStatus(status, agent);
    const syncedTo = agentData.syncedTo || 0;
    const initStatus = syncedTo > 0 ? '✅' : '⬜';
    message += `${initStatus} ${agent} (已同步: 第${syncedTo}章)\n`;
  }
  
  return { success: true, message };
}

/**
 * 检查初始化状态
 */
function checkStatus(projectDir) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  
  // 检查项目是否已初始化
  if (!status.initialized) {
    return {
      success: true,
      ready: false,
      message: `⚠️ 项目未初始化\n\n请按顺序执行：\n1. 将已发布章节放入 published/vol_1/ 目录\n2. 执行「初始化数据」— 初始化工程师识别题材、定制模板\n3. 执行「同步历史」— 数据管理员同步历史章节`
    };
  }
  
  const checkResult = checkAllSynced(status);
  
  if (checkResult.allReady) {
    return {
      success: true,
      ready: true,
      message: `✅ 项目已初始化，所有 Agent 已就绪\n\n可以开始使用【写作流程】`
    };
  } else {
    return {
      success: true,
      ready: false,
      uninitAgents: checkResult.uninitAgents,
      message: `⚠️ 项目已初始化，但部分 Agent 未同步\n\n未同步的 Agent:\n${checkResult.uninitAgents.map(a => `  - ${a}`).join('\n')}\n\n请执行「同步历史」完成数据同步。`
    };
  }
}

/**
 * 重置所有 agent 状态
 */
function resetStatus(projectDir) {
  const result = readStatus(projectDir);
  
  if (result.error) {
    return { success: false, message: `❌ ${result.error}` };
  }
  
  const status = result.data;
  
  for (const agent of AGENTS) {
    const agentData = getAgentStatus(status, agent);
    agentData.syncedTo = 0;
  }
  
  status.initialized = false;
  status.novelType = '';
  writeStatus(projectDir, status);
  
  return { success: true, message: `✅ 已重置所有 Agent 状态和初始化状态` };
}

/**
 * 帮助信息
 */
function showHelp() {
  const help = `
📖 Status Manager - Agent 状态管理工具

用法:
  node status-manager.js <项目目录> <命令> [参数]

命令:
  get <agent>              查询指定 agent 的状态
  set <agent> <字段> <值>  设置指定 agent 的状态字段
  init <agent>             将指定 agent 设为已初始化
  sync <agent> <章节>      更新指定 agent 的已同步章节
  list                     列出项目状态和所有 agent 状态
  check                    检查项目初始化状态
  reset                    重置所有 agent 状态

Agent 列表:
  初始化工程师
  角色管理员
  设定管理员
  记忆管理员
  作家蒸馏器
`;
  return { success: true, message: help };
}

/**
 * 主函数
 */
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    const result = showHelp();
    console.log(result.message);
    process.exit(0);
  }
  
  const projectDir = args[0];
  const command = args[1];
  
  if (!fs.existsSync(projectDir)) {
    console.log(JSON.stringify({ success: false, message: `❌ 项目目录不存在: ${projectDir}` }));
    process.exit(1);
  }
  
  let result;
  
  switch (command) {
    case 'get':
      result = getStatus(projectDir, args[2]);
      break;
    case 'set':
      result = setStatus(projectDir, args[2], args[3], args[4]);
      break;
    case 'init':
      result = initAgent(projectDir, args[2]);
      break;
    case 'sync':
      result = syncChapter(projectDir, args[2], args[3]);
      break;
    case 'list':
      result = listStatus(projectDir);
      break;
    case 'check':
      result = checkStatus(projectDir);
      break;
    case 'reset':
      result = resetStatus(projectDir);
      break;
    case 'set-initialized':
      result = setInitialized(projectDir, args[2] === 'true', args[3]);
      break;
    default:
      result = { success: false, message: `❌ 未知命令: ${command}` };
  }
  
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.success ? 0 : 1);
}

module.exports = {
  getStatus,
  setStatus,
  initAgent,
  syncChapter,
  listStatus,
  resetStatus,
  checkStatus,
  checkAllSynced,
  setInitialized,
  AGENTS
};

if (require.main === module) {
  main().catch(err => {
    console.log(JSON.stringify({ success: false, message: `❌ 执行错误: ${err}` }));
    process.exit(1);
  });
}
