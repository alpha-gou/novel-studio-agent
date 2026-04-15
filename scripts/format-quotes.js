#!/usr/bin/env node
/**
 * 格式化引号脚本
 * 将文档中的英文双引号转换为中文双引号
 * 
 * 用法：
 *   node scripts/format-quotes.js <文件或目录路径>
 * 
 * 示例：
 *   node scripts/format-quotes.js draft/draft.md
 *   node scripts/format-quotes.js draft/
 *   node scripts/format-quotes.js published/vol_1/
 */

const fs = require('fs');
const path = require('path');

/**
 * 将英文双引号转换为中文双引号
 * 规则：
 * 1. 左引号 " → "
 * 2. 右引号 " → "
 * 3. 成对出现，交替转换
 */
function convertQuotes(text) {
  let result = '';
  let inQuote = false;
  let i = 0;
  
  while (i < text.length) {
    const char = text[i];
    
    if (char === '"') {
      // 检查是否是转义的引号（前面有反斜杠）
      if (i > 0 && text[i - 1] === '\\') {
        result += char;
      } else {
        // 交替使用左右引号
        if (!inQuote) {
          result += '"';  // 左引号
          inQuote = true;
        } else {
          result += '"';  // 右引号
          inQuote = false;
        }
      }
    } else {
      result += char;
    }
    i++;
  }
  
  // 如果引号未闭合，在末尾添加右引号提示
  if (inQuote) {
    console.log('  ⚠️ 警告：检测到未闭合的引号');
  }
  
  return result;
}

/**
 * 处理单个文件
 */
function processFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const newContent = convertQuotes(content);
    
    // 检查是否有变化
    if (content !== newContent) {
      fs.writeFileSync(filePath, newContent, 'utf8');
      const quoteCount = (content.match(/"/g) || []).length;
      console.log(`  ✅ ${path.basename(filePath)}: 转换了 ${quoteCount} 处引号`);
      return true;
    } else {
      console.log(`  ⏭️ ${path.basename(filePath)}: 无需修改`);
      return false;
    }
  } catch (err) {
    console.log(`  ❌ ${path.basename(filePath)}: 处理失败 - ${err.message}`);
    return false;
  }
}

/**
 * 处理目录下所有 .md 文件
 */
function processDirectory(dirPath) {
  const files = fs.readdirSync(dirPath);
  let processed = 0;
  let modified = 0;
  
  for (const file of files) {
    const fullPath = path.join(dirPath, file);
    const stat = fs.statSync(fullPath);
    
    if (stat.isDirectory()) {
      // 递归处理子目录
      const result = processDirectory(fullPath);
      processed += result.processed;
      modified += result.modified;
    } else if (file.endsWith('.md')) {
      processed++;
      if (processFile(fullPath)) {
        modified++;
      }
    }
  }
  
  return { processed, modified };
}

/**
 * 主函数
 */
function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log(`
📖 格式化引号脚本

用法：
  node scripts/format-quotes.js <文件或目录路径>

示例：
  node scripts/format-quotes.js draft/draft.md
  node scripts/format-quotes.js draft/
  node scripts/format-quotes.js published/vol_1/

功能：
  - 将英文双引号 " 转换为中文双引号 "" 
  - 自动处理成对引号
  - 支持单个文件或目录批量处理
    `);
    process.exit(0);
  }
  
  const targetPath = args[0];
  const absolutePath = path.resolve(process.cwd(), targetPath);
  
  console.log(`\n📖 格式化引号`);
  console.log(`📍 目标: ${targetPath}\n`);
  
  if (!fs.existsSync(absolutePath)) {
    console.log(`❌ 路径不存在: ${targetPath}`);
    process.exit(1);
  }
  
  const stat = fs.statSync(absolutePath);
  
  if (stat.isDirectory()) {
    console.log('📁 处理目录...\n');
    const result = processDirectory(absolutePath);
    console.log(`\n📊 统计: 处理 ${result.processed} 个文件，修改 ${result.modified} 个文件`);
  } else {
    console.log('📄 处理文件...\n');
    processFile(absolutePath);
  }
  
  console.log('\n✅ 完成\n');
}

main();
