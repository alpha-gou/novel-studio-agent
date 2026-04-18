#!/usr/bin/env node
/**
 * Novel Studio - Project Initialization Script
 * @author alpha-gou
 * @version 3.1.0
 * 
 * Usage: 
 *   node scripts/init-project.js <project-name> [options]
 * 
 * Options:
 *   --dir <path>     Target directory (default: ./project/<project-name>)
 * 
 * Behavior:
 *   - If project doesn't exist: Copy entire templates directory
 *   - If project exists: Re-initialize (preserve published/, draft/, references/)
 */

const fs = require('fs');
const path = require('path');

/**
 * Get the workspace directory
 */
function getWorkspaceDir() {
  return process.env.SKILL_DIR || path.resolve(__dirname, '..');
}

/**
 * Get the skills directory
 */
function getSkillsDir() {
  return path.join(getWorkspaceDir(), 'skills');
}

/**
 * Get the templates directory
 */
function getTemplatesDir() {
  return path.join(getWorkspaceDir(), 'templates');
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
 * @param {string} src - Source directory
 * @param {string} dest - Destination directory
 * @param {string[]} excludeDirs - Directory names to skip at root level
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
      // Skip excluded directories at root level only
      if (excludeDirs.includes(entry.name)) continue;
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

/**
 * Update STATUS.json with project name
 */
function updateStatusJson(targetDir, projectName) {
  const statusPath = path.join(targetDir, 'STATUS.json');
  if (fs.existsSync(statusPath)) {
    try {
      let content = fs.readFileSync(statusPath, 'utf-8');
      // Remove JSON comments for parsing
      const cleanContent = content.replace(/\/\/.*$/gm, '');
      const json = JSON.parse(cleanContent);
      json.projectName = projectName;
      json.createdAt = new Date().toISOString().split('T')[0];
      json.updatedAt = new Date().toISOString().split('T')[0];
      fs.writeFileSync(statusPath, JSON.stringify(json, null, 2), 'utf-8');
    } catch (err) {
      console.error('⚠️ STATUS.json 更新失败:', err.message);
    }
  }
}

/**
 * Create new project (copy entire templates directory)
 */
function createNewProject(targetDir, projectName) {
  const templatesDir = getTemplatesDir();
  
  // Copy entire templates directory to target
  copyDirRecursive(templatesDir, targetDir);
  
  // Create published/vol_1/ if not exists
  const vol1Dir = path.join(targetDir, 'published', 'vol_1');
  if (!fs.existsSync(vol1Dir)) {
    fs.mkdirSync(vol1Dir, { recursive: true });
  }
  
  // Update STATUS.json
  updateStatusJson(targetDir, projectName);
  
  // Copy templates from skills to project data/templates
  copySkillTemplates(targetDir);
}

/**
 * Copy templates from skill directories to project data/templates/
 */
function copySkillTemplates(targetDir) {
  const skillsDir = getSkillsDir();
  const destTemplatesDir = path.join(targetDir, 'data', 'templates');
  
  // Map: skill dir -> target subfolder
  const skillTemplateMap = {
    'character-manager': 'characters',
    'setting-manager': 'settings',
    'memory-manager': 'memory',
    'scene-manager': 'scenes'
  };
  
  for (const [skillDir, targetSubfolder] of Object.entries(skillTemplateMap)) {
    const srcDir = path.join(skillsDir, skillDir, 'templates');
    const destDir = path.join(destTemplatesDir, targetSubfolder);
    
    if (fs.existsSync(srcDir)) {
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      const files = fs.readdirSync(srcDir);
      for (const file of files) {
        if (file.endsWith('.md')) {
          fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
        }
      }
    }
  }
}

/**
 * Re-initialize existing project (preserve published/, draft/, references/)
 */
function reinitProject(targetDir, projectName) {
  const templatesDir = getTemplatesDir();
  
  // Directories to preserve
  const preserveDirs = ['published', 'draft', 'references'];
  
  // Create temp backup directory
  const backupBase = path.join(targetDir, '.reinit_backup_' + Date.now());
  fs.mkdirSync(backupBase, { recursive: true });
  
  try {
    // Backup directories to preserve
    const backups = {};
    for (const dirName of preserveDirs) {
      const srcPath = path.join(targetDir, dirName);
      if (fs.existsSync(srcPath)) {
        const backupPath = path.join(backupBase, dirName);
        copyDirRecursive(srcPath, backupPath);
        backups[dirName] = backupPath;
      }
    }
    
    // Remove all contents except backup
    const entries = fs.readdirSync(targetDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.reinit_backup_')) continue;
      const entryPath = path.join(targetDir, entry.name);
      fs.rmSync(entryPath, { recursive: true });
    }
    
    // Copy templates (excluding preserve dirs to avoid redundant copy)
    copyDirRecursive(templatesDir, targetDir, preserveDirs);
    
    // Restore preserved directories
    for (const [dirName, backupPath] of Object.entries(backups)) {
      const destPath = path.join(targetDir, dirName);
      copyDirRecursive(backupPath, destPath);
    }
    
    // Update STATUS.json
    updateStatusJson(targetDir, projectName);
    
    // Copy templates from skills to project data/templates
    copySkillTemplates(targetDir);
    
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
 * Count files in directory (non-recursive)
 */
function countFiles(dir) {
  if (!fs.existsSync(dir)) return 0;
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isFile() && e.name !== '.DS_Store')
    .length;
}

/**
 * Count all files recursively
 */
function countFilesRecursive(dir) {
  if (!fs.existsSync(dir)) return 0;
  let count = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.DS_Store') continue;
    if (entry.isDirectory()) {
      count += countFilesRecursive(path.join(dir, entry.name));
    } else {
      count++;
    }
  }
  return count;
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
 */
async function createProject(args, options) {
  const projectName = args[0];
  
  const validation = validateProjectName(projectName);
  if (!validation.valid) {
    return { success: false, message: `❌ ${validation.error}` };
  }

  const targetDir = options.dir || path.join(getWorkspaceDir(), 'project', projectName);
  const projectExists = fs.existsSync(targetDir);
  
  try {
    let preservedContent = [];
    
    if (projectExists) {
      // Project exists: re-initialize
      const preserveDirs = ['published', 'draft', 'references'];
      for (const dirName of preserveDirs) {
        const dirPath = path.join(targetDir, dirName);
        if (fs.existsSync(dirPath)) {
          const fileCount = countFilesRecursive(dirPath);
          if (fileCount > 0) {
            preservedContent.push(`${dirName}/ (${fileCount} 个文件)`);
          }
        }
      }
      
      reinitProject(targetDir, projectName);
    } else {
      // Project doesn't exist: create new
      createNewProject(targetDir, projectName);
    }

    // Generate report
    let message = projectExists ? `✅ 项目重新初始化成功!\n\n` : `✅ 项目创建成功!\n\n`;
    message += `📚 书名: ${projectName}\n`;
    message += `📁 目录: ${targetDir}\n`;
    message += `📝 类型: 待定（将由初始化工程师分析）\n\n`;
    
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
    message += `4. 执行 "同步角色" "同步设定" "同步记忆" "同步场景"\n`;
    message += `   → 各管理员逐章同步数据（可并行）\n`;
    message += `5. 发布至少15章后，执行 "蒸馏文风"\n`;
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
📖 Novel Studio - 项目初始化工具 v3.1.0

用法:
  node init-project.js <项目名称> [选项]

选项:
  --dir <路径>     目标目录 (默认: ./project/<项目名称>)

行为:
  - 如果项目不存在: 从 templates 创建新项目
  - 如果项目已存在: 重新初始化（保留 published/、draft/、references/）

示例:
  # 创建新项目
  node init-project.js 我的小说梦

  # 在指定目录创建
  node init-project.js 我的小说梦 --dir /path/to/project

目录结构:
  project/{项目名}/
  ├── published/vol_1/        # 已发布章节
  ├── references/             # 参考资料
  ├── data/                   # 数据库
  │   ├── characters/         # 角色数据库
  │   ├── settings/           # 设定数据库
  │   ├── memory/             # 剧情数据库
  │   ├── outline/            # 大纲
  │   └── templates/          # 模板文件
  ├── draft/                  # 草稿
  └── STATUS.json             # 项目状态

变更 (v3.1.0):
  - 模板从SKILL目录读取，不再存在 templates/data/templates/
  - init-project.js 自动从 skills/*/templates/ 复制到项目 data/templates/
  - 与各管理员的SKILL文件保持一致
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
  copySkillTemplates,
};

if (require.main === module) {
  main().catch(err => {
    console.error('❌ 执行错误:', err);
    process.exit(1);
  });
}
