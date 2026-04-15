#!/usr/bin/env node
/**
 * Novel Studio - Project Initialization Script
 * @author alpha-gou
 * 
 * Usage: 
 *   node scripts/init-project.js <project-name> [options]
 * 
 * Options:
 *   --dir <path>     Target directory (default: ./<project-name>)
 * 
 * Behavior:
 *   - If project doesn't exist: Create new project from templates
 *   - If project exists: Re-initialize (preserve published/ and references/)
 */

const fs = require('fs');
const path = require('path');

/**
 * Get the skill directory
 */
function getSkillDir() {
  return process.env.SKILL_DIR || path.resolve(__dirname, '..');
}

/**
 * Get the templates directory
 */
function getTemplatesDir() {
  return path.join(getSkillDir(), 'templates');
}

/**
 * Parse command line arguments
 */
function parseArgs(args) {
  const positional = [];
  const options = {};

  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      if (i + 1 < args.length && !args[i + 1].startsWith('--')) {
        options[key] = args[i + 1];
        i += 2;
      } else {
        options[key] = 'true';
        i++;
      }
    } else {
      positional.push(arg);
      i++;
    }
  }

  return { positional, options };
}

/**
 * Validate project name
 */
function validateProjectName(name) {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: '项目名称不能为空' };
  }
  
  const invalidChars = /[<>:"/\\|?*\x00-\x1f]/;
  if (invalidChars.test(name)) {
    return { valid: false, error: '项目名称包含无效字符' };
  }
  
  const reserved = ['con', 'prn', 'aux', 'nul', 'com1', 'com2', 'lpt1', 'lpt2'];
  if (reserved.includes(name.toLowerCase())) {
    return { valid: false, error: '项目名称使用了系统保留字' };
  }
  
  return { valid: true };
}

/**
 * Copy directory recursively
 */
function copyDirRecursive(src, dest, excludeDirs = []) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    // Skip .DS_Store files
    if (entry.name === '.DS_Store') continue;
    
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    
    if (entry.isDirectory()) {
      // Skip excluded directories
      if (excludeDirs.includes(entry.name)) continue;
      copyDirRecursive(srcPath, destPath, excludeDirs);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Backup directory to temp location
 */
function backupDir(src, backupBase) {
  const backupPath = path.join(backupBase, path.basename(src));
  if (fs.existsSync(src)) {
    if (fs.existsSync(backupPath)) {
      fs.rmSync(backupPath, { recursive: true });
    }
    fs.mkdirSync(backupBase, { recursive: true });
    copyDirRecursive(src, backupPath);
  }
  return backupPath;
}

/**
 * Restore directory from backup
 */
function restoreDir(backupPath, destPath) {
  if (fs.existsSync(backupPath)) {
    if (fs.existsSync(destPath)) {
      fs.rmSync(destPath, { recursive: true });
    }
    copyDirRecursive(backupPath, destPath);
  }
}

/**
 * Update project files with project name
 */
function updateProjectFiles(targetDir, options) {
  // Update STATUS.json
  const statusPath = path.join(targetDir, 'STATUS.json');
  if (fs.existsSync(statusPath)) {
    let content = fs.readFileSync(statusPath, 'utf-8');
    // Remove JSON comments for parsing
    const cleanContent = content.replace(/\/\/.*$/gm, '');
    const json = JSON.parse(cleanContent);
    json.projectName = options.projectName;
    json.createdAt = new Date().toISOString().split('T')[0];
    json.initialized = false;
    
    fs.writeFileSync(statusPath, JSON.stringify(json, null, 2), 'utf-8');
  }
}

/**
 * Create new project (copy entire templates directory)
 */
function createNewProject(targetDir, options) {
  const templatesDir = getTemplatesDir();
  const dataTemplatesDir = path.join(templatesDir, 'data');
  
  // Copy entire templates directory to target
  copyDirRecursive(templatesDir, targetDir);
  
  // Create log directory for sync reports
  const logDir = path.join(targetDir, 'log');
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
  
  // Create published/vol_1/ directory for first volume
  const vol1Dir = path.join(targetDir, 'published', 'vol_1');
  if (!fs.existsSync(vol1Dir)) {
    fs.mkdirSync(vol1Dir, { recursive: true });
  }
  
  // Create data directory structure
  const dataDir = path.join(targetDir, 'data');
  
  // Create templates directory in project data (copy from templates/data/templates/)
  const projectTemplatesDir = path.join(dataDir, 'templates');
  const srcTemplatesDir = path.join(dataTemplatesDir, 'templates');
  if (fs.existsSync(srcTemplatesDir)) {
    copyDirRecursive(srcTemplatesDir, projectTemplatesDir);
  }
  
  // Create characters directory with index
  const charactersDir = path.join(dataDir, 'characters');
  const charactersProfilesDir = path.join(charactersDir, 'profiles');
  fs.mkdirSync(charactersProfilesDir, { recursive: true });
  const srcCharactersIndex = path.join(dataTemplatesDir, 'characters', 'index.json');
  if (fs.existsSync(srcCharactersIndex)) {
    fs.copyFileSync(srcCharactersIndex, path.join(charactersDir, 'index.json'));
  }
  
  // Create settings directory with index and subdirectories
  const settingsDir = path.join(dataDir, 'settings');
  const settingsSubdirs = ['势力', '技能', '物品', '地点', '规则', '系统'];
  for (const sub of settingsSubdirs) {
    fs.mkdirSync(path.join(settingsDir, sub), { recursive: true });
  }
  const srcSettingsIndex = path.join(dataTemplatesDir, 'settings', 'index.json');
  if (fs.existsSync(srcSettingsIndex)) {
    fs.copyFileSync(srcSettingsIndex, path.join(settingsDir, 'index.json'));
  }
  
  // Create memory directory with index and subdirectories
  const memoryDir = path.join(dataDir, 'memory');
  const memorySubdirs = ['chapters', 'storylines/active', 'storylines/archived'];
  for (const sub of memorySubdirs) {
    fs.mkdirSync(path.join(memoryDir, sub), { recursive: true });
  }
  // Create vol_1 under chapters
  fs.mkdirSync(path.join(memoryDir, 'chapters', 'vol_1'), { recursive: true });
  const srcMemoryIndex = path.join(dataTemplatesDir, 'memory', 'index.json');
  if (fs.existsSync(srcMemoryIndex)) {
    fs.copyFileSync(srcMemoryIndex, path.join(memoryDir, 'index.json'));
  }
  
  // Update project files with project name
  updateProjectFiles(targetDir, options);
}

/**
 * Re-initialize existing project (preserve published/ and references/)
 */
function reinitProject(targetDir, options) {
  const templatesDir = getTemplatesDir();
  const dataTemplatesDir = path.join(templatesDir, 'data');
  
  // Create temp backup directory
  const backupBase = path.join(targetDir, '.reinit_backup_' + Date.now());
  fs.mkdirSync(backupBase, { recursive: true });
  
  try {
    // Backup published/ and references/ only
    const publishedBackup = backupDir(path.join(targetDir, 'published'), backupBase);
    const referencesBackup = backupDir(path.join(targetDir, 'references'), backupBase);
    
    // Remove all contents except backup
    const entries = fs.readdirSync(targetDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.reinit_backup_')) continue;
      const entryPath = path.join(targetDir, entry.name);
      fs.rmSync(entryPath, { recursive: true });
    }
    
    // Copy templates (excluding published/ and references/)
    copyDirRecursive(templatesDir, targetDir, ['published', 'references']);
    
    // Create log directory if not exists
    const logDir = path.join(targetDir, 'log');
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    
    // Restore published/ and references/
    restoreDir(publishedBackup, path.join(targetDir, 'published'));
    restoreDir(referencesBackup, path.join(targetDir, 'references'));
    
    // Create data directory structure (fresh)
    const dataDir = path.join(targetDir, 'data');
    
    // Create templates directory in project data (copy from templates/data/templates/)
    const projectTemplatesDir = path.join(dataDir, 'templates');
    const srcTemplatesDir = path.join(dataTemplatesDir, 'templates');
    if (fs.existsSync(srcTemplatesDir)) {
      copyDirRecursive(srcTemplatesDir, projectTemplatesDir);
    }
    
    // Create characters directory with index
    const charactersDir = path.join(dataDir, 'characters');
    const charactersProfilesDir = path.join(charactersDir, 'profiles');
    fs.mkdirSync(charactersProfilesDir, { recursive: true });
    const srcCharactersIndex = path.join(dataTemplatesDir, 'characters', 'index.json');
    if (fs.existsSync(srcCharactersIndex)) {
      fs.copyFileSync(srcCharactersIndex, path.join(charactersDir, 'index.json'));
    }
    
    // Create settings directory with index and subdirectories
    const settingsDir = path.join(dataDir, 'settings');
    const settingsSubdirs = ['势力', '技能', '物品', '地点', '规则', '系统'];
    for (const sub of settingsSubdirs) {
      fs.mkdirSync(path.join(settingsDir, sub), { recursive: true });
    }
    const srcSettingsIndex = path.join(dataTemplatesDir, 'settings', 'index.json');
    if (fs.existsSync(srcSettingsIndex)) {
      fs.copyFileSync(srcSettingsIndex, path.join(settingsDir, 'index.json'));
    }
    
    // Create memory directory with index and subdirectories
    const memoryDir = path.join(dataDir, 'memory');
    const memorySubdirs = ['chapters', 'storylines/active', 'storylines/archived'];
    for (const sub of memorySubdirs) {
      fs.mkdirSync(path.join(memoryDir, sub), { recursive: true });
    }
    // Create vol_1 under chapters
    fs.mkdirSync(path.join(memoryDir, 'chapters', 'vol_1'), { recursive: true });
    const srcMemoryIndex = path.join(dataTemplatesDir, 'memory', 'index.json');
    if (fs.existsSync(srcMemoryIndex)) {
      fs.copyFileSync(srcMemoryIndex, path.join(memoryDir, 'index.json'));
    }
    
    // Update project files
    updateProjectFiles(targetDir, options);
    
    // Cleanup backup
    fs.rmSync(backupBase, { recursive: true });
    
    return { success: true };
  } catch (err) {
    // Cleanup backup on error
    if (fs.existsSync(backupBase)) {
      fs.rmSync(backupBase, { recursive: true });
    }
    throw err;
  }
}

/**
 * List directory contents for reporting
 */
function listDirContents(dir, prefix = '') {
  const result = [];
  if (!fs.existsSync(dir)) return result;
  
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.DS_Store') continue;
    if (entry.isDirectory()) {
      result.push(`${prefix}📁 ${entry.name}/`);
    } else {
      result.push(`${prefix}📄 ${entry.name}`);
    }
  }
  return result;
}

/**
 * Main command: Create or re-initialize project
 * 
 * Auto-detects whether to create new or re-initialize:
 * - Project doesn't exist → Create new
 * - Project exists → Re-initialize (preserve published/, references/, and data/)
 */
async function createProject(args, options) {
  const projectName = args[0];
  
  const validation = validateProjectName(projectName);
  if (!validation.valid) {
    return { success: false, message: `❌ ${validation.error}` };
  }

  const targetDir = options.dir || path.join(getSkillDir(), 'project', projectName);
  const projectExists = fs.existsSync(targetDir);
  
  try {
    let preservedContent = [];
    
    if (projectExists) {
      // Project exists: auto re-initialize
      const publishedDir = path.join(targetDir, 'published');
      const referencesDir = path.join(targetDir, 'references');
      const dataDir = path.join(targetDir, 'data');
      
      if (fs.existsSync(publishedDir)) {
        const publishedFiles = fs.readdirSync(publishedDir).filter(f => f !== '.DS_Store');
        if (publishedFiles.length > 0) {
          preservedContent.push(`published/ (${publishedFiles.length} 个文件)`);
        }
      }
      if (fs.existsSync(referencesDir)) {
        const refFiles = fs.readdirSync(referencesDir).filter(f => f !== '.DS_Store');
        if (refFiles.length > 0) {
          preservedContent.push(`references/ (${refFiles.length} 个文件)`);
        }
      }

      
      reinitProject(targetDir, { projectName });
    } else {
      // Project doesn't exist: create new
      createNewProject(targetDir, { projectName });
    }

    // Generate report
    let message = projectExists ? `✅ 项目重新初始化成功!\n\n` : `✅ 项目创建成功!\n\n`;
    message += `📚 书名: ${projectName}\n`;
    message += `📁 目录: ${targetDir}\n`;
    message += `📝 类型: 待定（将由设定管理员总结）\n\n`;
    
    if (projectExists && preservedContent.length > 0) {
      message += `已保留内容:\n`;
      for (const item of preservedContent) {
        message += `  ✓ ${item}\n`;
      }
      message += `\n`;
    }
    
    message += `项目结构:\n`;
    const contents = listDirContents(targetDir);
    for (const item of contents) {
      message += `  ${item}\n`;
    }
    
    message += `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    message += `\n📖 【初始化流程】（按顺序执行）\n\n`;
    message += `1. 将设定资料放入 references/ 目录\n`;
    message += `2. 将已发布章节放入 published/vol_1/ 目录\n`;
    message += `3. 执行 "初始化数据"\n`;
    message += `   → 初始化工程师分析题材，生成专属字段\n`;
    message += `4. 执行 "同步历史"\n`;
    message += `   → 数据管理员逐章同步角色、设定、剧情\n`;
    message += `5. 发布至少3章后，执行 "蒸馏文风"\n`;
    message += `   → 作家蒸馏器提炼作者风格\n`;
    message += `\n⚠️ 所有初始化完成后，才能使用写作流程\n`;
    message += `\n💡 提示：\n`;
    message += `  - 随时可以说 "记个点子：XXX" 记录灵感\n`;
    message += `  - 可以说 "整理碎片" 整理灵感碎片\n`;

    return {
      success: true,
      message,
      data: { projectName, targetDir, isReinit: projectExists },
    };
  } catch (err) {
    return { success: false, message: `❌ 操作失败: ${err}` };
  }
}

/**
 * Help command
 */
async function showHelp() {
  const help = `
📖 Novel Studio - 项目初始化工具

用法:
  node init-project.js <项目名称> [选项]

选项:
  --dir <路径>     目标目录 (默认: ./project/<项目名称>)

行为:
  - 如果项目不存在: 从 templates 创建新项目
  - 如果项目已存在: 自动重新初始化（保留 published/ 和 references/）

示例:
  # 创建新项目（默认在 project 目录下）
  node init-project.js 我的小说梦

  # 在指定目录创建
  node init-project.js 我的小说梦 --dir /path/to/project

  # 对已存在的项目重新初始化（自动触发）
  node init-project.js 我的小说梦

  # 对已存在的项目重新初始化（自动触发）
  node init-project.js 我的小说梦

重新初始化说明:
  - 保留 published/ 目录下的所有已发布章节
  - 保留 references/ 目录下的所有参考资料
  - data/ 目录将被重置，需要重新执行「初始化数据」和「同步历史」
`;
  return { success: true, message: help };
}

// CLI entry point
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    const result = await showHelp();
    console.log(result.message);
    process.exit(0);
  }

  const { positional, options } = parseArgs(args);
  const result = await createProject(positional, options);
  console.log(result.message);
  process.exit(result.success ? 0 : 1);
}

// Export
module.exports = {
  createProject,
  createNewProject,
  reinitProject,
  copyDirRecursive,
};

if (require.main === module) {
  main().catch(err => {
    console.error('❌ 执行错误:', err);
    process.exit(1);
  });
}
