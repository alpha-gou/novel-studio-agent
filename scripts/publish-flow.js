#!/usr/bin/env node
/**
 * Novel Studio - 发布流程脚本
 * 
 * 将 draft/ 下的内容发布到 published/vol_N/
 * 
 * Usage:
 *   node scripts/publish-flow.js <项目目录>
 * 
 * 流程:
 * 1. 检查工作流状态
 * 2. 将 draft/ 下的章节文件复制到 published/vol_N/
 * 3. 更新 STATUS.json（publishedChapters, totalPublishedChapters）
 * 4. 将 draft/ 下所有文件归档到 draft/history/时间戳/
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

/**
 * 读取 STATUS.json
 */
function readStatus(projectDir) {
  const statusPath = path.join(projectDir, 'STATUS.json');
  if (!fs.existsSync(statusPath)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(statusPath, 'utf-8'));
}

/**
 * 写入 STATUS.json
 */
function writeStatus(projectDir, status) {
  const statusPath = path.join(projectDir, 'STATUS.json');
  status.updatedAt = new Date().toISOString().split('T')[0];
  fs.writeFileSync(statusPath, JSON.stringify(status, null, 2), 'utf-8');
}

/**
 * 统计已发布章节数（支持分卷目录结构）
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
 * 获取当前分卷的章节起始号
 */
function getVolumeStartChapter(projectDir, volume) {
  const publishedDir = path.join(projectDir, 'published');
  if (!fs.existsSync(publishedDir)) {
    return 1;
  }
  
  let prevChapters = 0;
  const volDirs = fs.readdirSync(publishedDir, { withFileTypes: true })
    .filter(e => e.isDirectory() && e.name.startsWith('vol_'))
    .sort((a, b) => {
      const numA = parseInt(a.name.replace('vol_', ''));
      const numB = parseInt(b.name.replace('vol_', ''));
      return numA - numB;
    });
  
  for (const volDir of volDirs) {
    const volNum = parseInt(volDir.name.replace('vol_', ''));
    if (volNum >= volume) break;
    
    const volPath = path.join(publishedDir, volDir.name);
    const files = fs.readdirSync(volPath).filter(f => f.endsWith('.md') && !f.startsWith('.'));
    prevChapters += files.length;
  }
  
  return prevChapters + 1;
}

/**
 * 执行发布流程
 */
function executePublish(projectDir) {
  const draftDir = path.join(projectDir, 'draft');
  const publishedDir = path.join(projectDir, 'published');
  const historyDir = path.join(projectDir, 'draft', 'history');
  
  // 读取 STATUS.json
  const status = readStatus(projectDir);
  if (!status) {
    return { success: false, message: '❌ STATUS.json 不存在' };
  }
  
  const currentVolume = status.volume || 1;
  const volDirName = `vol_${currentVolume}`;
  const volDirPath = path.join(publishedDir, volDirName);
  
  // 确保目录存在
  if (!fs.existsSync(draftDir)) {
    return { success: false, message: '❌ draft/ 目录不存在' };
  }
  if (!fs.existsSync(publishedDir)) {
    fs.mkdirSync(publishedDir, { recursive: true });
  }
  if (!fs.existsSync(volDirPath)) {
    fs.mkdirSync(volDirPath, { recursive: true });
  }
  if (!fs.existsSync(historyDir)) {
    fs.mkdirSync(historyDir, { recursive: true });
  }
  
  // 创建本次发布的历史目录
  const now = new Date();
  const timestamp = now.toISOString()
    .replace(/T/, '_')
    .replace(/:/g, '-')
    .replace(/\..+/, '');
  const currentHistoryDir = path.join(historyDir, timestamp);
  fs.mkdirSync(currentHistoryDir, { recursive: true });
  
  const result = {
    chapters: [],
    archivedFiles: [],
    volume: currentVolume
  };
  
  // 获取已发布章节，确定起始编号
  const existingChapters = fs.readdirSync(volDirPath)
    .filter(f => f.match(/^\d+\.md$/))
    .map(f => parseInt(f.replace('.md', '')));
  let nextChapterNum = existingChapters.length > 0 
    ? Math.max(...existingChapters) + 1 
    : 1;
  
  // 1. 找出并复制章节文件到 published/vol_N/
  const files = fs.readdirSync(draftDir);
  const chapterFiles = [];
  
  for (const file of files) {
    const srcPath = path.join(draftDir, file);
    const stat = fs.statSync(srcPath);
    if (stat.isDirectory()) continue;
    
    // 判断是否为章节文件：数字.md 格式
    if (file.match(/^\d+\.md$/)) {
      chapterFiles.push({ file, srcPath, num: parseInt(file.replace('.md', '')) });
    }
  }
  
  // 按章节号排序
  chapterFiles.sort((a, b) => a.num - b.num);
  
  // 复制章节文件
  for (const { file, srcPath, num } of chapterFiles) {
    const destName = `${nextChapterNum}.md`;
    const destPath = path.join(volDirPath, destName);
    fs.copyFileSync(srcPath, destPath);
    result.chapters.push({ original: file, published: `${volDirName}/${destName}` });
    nextChapterNum++;
  }
  
  // 2. 将 draft/ 下所有文件（非目录）移动到历史目录
  try {
    execSync(`find "${draftDir}" -maxdepth 1 -type f -exec mv {} "${currentHistoryDir}/" \\;`, {
      stdio: 'pipe'
    });
    
    const archivedFiles = fs.readdirSync(currentHistoryDir).filter(f => {
      const stat = fs.statSync(path.join(currentHistoryDir, f));
      return stat.isFile();
    });
    result.archivedFiles = archivedFiles;
  } catch (err) {
    // Node.js fallback
    const allFiles = fs.readdirSync(draftDir);
    for (const file of allFiles) {
      const srcPath = path.join(draftDir, file);
      const stat = fs.statSync(srcPath);
      if (stat.isFile()) {
        const destPath = path.join(currentHistoryDir, file);
        fs.renameSync(srcPath, destPath);
        result.archivedFiles.push(file);
      }
    }
  }
  
  // 3. 更新 STATUS.json
  const counts = countPublishedChapters(publishedDir, currentVolume);
  status.publishedChapters = counts.currentVol;
  status.totalPublishedChapters = counts.total;
  status.workflowState = 'published';
  writeStatus(projectDir, status);
  
  // 生成报告
  let message = `✅ 发布流程完成\\n\\n`;
  message += `📁 发布时间: ${timestamp}\\n`;
  message += `📚 当前分卷: 第${currentVolume}卷\\n\\n`;
  
  if (result.chapters.length > 0) {
    message += `已发布章节:\\n`;
    for (const ch of result.chapters) {
      message += `  ✓ published/${ch.published} (原: ${ch.original})\\n`;
    }
    message += `\\n`;
    message += `📊 统计:\\n`;
    message += `  - 本卷: ${counts.currentVol}章\\n`;
    message += `  - 全书: ${counts.total}章\\n`;
  } else {
    message += `⚠️ 未发现待发布的章节文件\\n`;
  }
  
  if (result.archivedFiles.length > 0) {
    message += `\\n已归档文件:\\n`;
    for (const f of result.archivedFiles) {
      message += `  ✓ draft/history/${timestamp}/${f}\\n`;
    }
  }
  
  message += `\\n下一步:\\n`;
  message += `  - 执行夜间同步更新各管理员数据\\n`;
  message += `  - 继续写作，说出写作指令\\n`;
  
  return { success: true, message, result };
}

/**
 * 主函数
 */
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
📖 Publish Flow - 发布流程工具

用法:
  node scripts/publish-flow.js <项目目录>

流程:
  1. 检查工作流状态
  2. 将 draft/ 下的章节文件复制到 published/vol_N/
  3. 更新 STATUS.json（publishedChapters, totalPublishedChapters）
  4. 将 draft/ 下所有文件归档到 draft/history/时间戳/

分卷说明:
  - published/ 目录下按 vol_1/, vol_2/ 等分卷存储
  - 当前分卷号由 STATUS.json 的 volume 字段决定
  - 发布时自动写入对应分卷目录
`);
    process.exit(0);
  }
  
  const projectDir = args[0];
  
  if (!fs.existsSync(projectDir)) {
    console.log(JSON.stringify({ success: false, message: `❌ 项目目录不存在: ${projectDir}` }));
    process.exit(1);
  }
  
  const result = executePublish(projectDir);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.success ? 0 : 1);
}

module.exports = {
  executePublish,
  countPublishedChapters,
  getVolumeStartChapter
};

if (require.main === module) {
  main().catch(err => {
    console.log(JSON.stringify({ success: false, message: `❌ 执行错误: ${err}` }));
    process.exit(1);
  });
}
