#!/usr/bin/env node
/**
 * Novel Studio - Word Count Tool
 * 网文风格字数统计
 * 
 * 统计规则：
 * 1. 中文字符：每个计 1 字
 * 2. 标点符号：每个计 1 字
 * 3. 数字：每个计 1 字
 * 4. 英文单词：按空格分割，每个单词计 1 字
 * 5. 空白字符：不计入
 * 
 * 用法：
 *   node word-count.js <文件路径>
 *   node word-count.js <项目目录> <章节号>
 *   node word-count.js <项目目录> --all
 *   node word-count.js <项目目录> --published
 *   node word-count.js <项目目录> --stats
 */

const fs = require('fs');
const path = require('path');

/**
 * 统计文字数量
 * 
 * @param {string} text - 文本内容
 * @returns {object} 统计结果
 */
function countWords(text) {
  let chineseChars = 0;    // 中文字符
  let punctuation = 0;     // 标点
  let digits = 0;          // 数字
  let englishWords = 0;    // 英文单词数
  let whitespace = 0;      // 空白（不计入总数）
  
  // 用于收集英文单词字符
  let currentWord = '';
  let inWord = false;
  
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const code = char.charCodeAt(0);
    
    // 中文字符范围
    const isChinese = (
      (code >= 0x4E00 && code <= 0x9FFF) ||      // CJK统一汉字
      (code >= 0x3400 && code <= 0x4DBF) ||      // CJK扩展A
      (code >= 0x3007 && code <= 0x3007) ||      // 〇
      (code >= 0xF900 && code <= 0xFAFF) ||      // CJK兼容汉字
      (code > 127 && !isPunctuation(code) && !isWhitespace(char))  // 其他非ASCII字符
    );
    
    const isEnglish = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    const isDigit = (code >= 48 && code <= 57);
    
    if (isChinese) {
      // 遇到中文，先结束当前英文单词
      if (inWord && currentWord.length > 0) {
        englishWords++;
        currentWord = '';
        inWord = false;
      }
      chineseChars++;
    } else if (isEnglish) {
      // 英文字母，累积到当前单词
      currentWord += char;
      inWord = true;
    } else if (isDigit) {
      // 数字，先结束当前英文单词
      if (inWord && currentWord.length > 0) {
        englishWords++;
        currentWord = '';
        inWord = false;
      }
      digits++;
    } else if (isPunctuation(code)) {
      // 标点，先结束当前英文单词
      if (inWord && currentWord.length > 0) {
        englishWords++;
        currentWord = '';
        inWord = false;
      }
      punctuation++;
    } else if (isWhitespace(char)) {
      // 空白，结束当前英文单词
      if (inWord && currentWord.length > 0) {
        englishWords++;
        currentWord = '';
        inWord = false;
      }
      whitespace++;
    } else {
      // 其他字符，结束英文单词，并计入标点
      if (inWord && currentWord.length > 0) {
        englishWords++;
        currentWord = '';
        inWord = false;
      }
      punctuation++;
    }
  }
  
  // 处理文本末尾可能的英文单词
  if (inWord && currentWord.length > 0) {
    englishWords++;
  }
  
  // 总字数 = 中文 + 标点 + 数字 + 英文单词
  const total = chineseChars + punctuation + digits + englishWords;
  
  return {
    total,
    chinese: chineseChars,
    punctuation,
    digits,
    englishWords,
    whitespace,
    // 原始字符数（包含所有）
    rawChars: text.length
  };
}

/**
 * 判断是否为标点符号
 */
function isPunctuation(code) {
  return (
    // 中文标点
    (code >= 0x3000 && code <= 0x303F) ||
    (code >= 0xFF00 && code <= 0xFFEF) ||
    // 英文标点
    (code >= 33 && code <= 47) ||
    (code >= 58 && code <= 64) ||
    (code >= 91 && code <= 96) ||
    (code >= 123 && code <= 126)
  );
}

/**
 * 判断是否为空白字符
 */
function isWhitespace(char) {
  return char === ' ' || char === '\t' || char === '\n' || char === '\r';
}

/**
 * 格式化数字
 */
function formatNumber(num) {
  return num.toLocaleString('zh-CN');
}

/**
 * 统计单个文件
 */
function countFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { error: `文件不存在: ${filePath}` };
  }
  
  const content = fs.readFileSync(filePath, 'utf-8');
  const stats = countWords(content);
  
  return {
    file: path.basename(filePath),
    path: filePath,
    ...stats
  };
}

/**
 * 统计项目章节
 */
function countProject(projectDir, options = {}) {
  const result = {
    project: projectDir,
    draft: [],
    total: 0,
    chinese: 0,
    punctuation: 0,
    digits: 0,
    englishWords: 0
  };
  
  // 确定要统计的目录
  const dirsToCount = [];
  if (options.published) {
    dirsToCount.push(path.join(projectDir, 'published'));
  } else if (options.draft) {
    dirsToCount.push(path.join(projectDir, 'draft'));
  } else if (options.all) {
    dirsToCount.push(path.join(projectDir, 'draft'));
    dirsToCount.push(path.join(projectDir, 'published'));
  }
  
  // 如果指定了章节号
  if (options.chapterNum) {
    const chapterFile = path.join(projectDir, 'draft', `${options.chapterNum}.md`);
    if (fs.existsSync(chapterFile)) {
      const stats = countFile(chapterFile);
      if (!stats.error) {
        result.draft.push(stats);
        result.total += stats.total;
        result.chinese += stats.chinese;
        result.punctuation += stats.punctuation;
        result.digits += stats.digits;
        result.englishWords += stats.englishWords;
      }
    } else {
      // 尝试 published 目录
      const pubFile = path.join(projectDir, 'published', `${options.chapterNum}.md`);
      if (fs.existsSync(pubFile)) {
        const stats = countFile(pubFile);
        if (!stats.error) {
          result.draft.push(stats);
          result.total += stats.total;
          result.chinese += stats.chinese;
          result.punctuation += stats.punctuation;
          result.digits += stats.digits;
          result.englishWords += stats.englishWords;
        }
      } else {
        result.error = `章节 ${options.chapterNum} 不存在`;
      }
    }
    return result;
  }
  
  // 遍历目录统计
  for (const dir of dirsToCount) {
    if (!fs.existsSync(dir)) continue;
    
    const files = fs.readdirSync(dir)
      .filter(f => f.endsWith('.md'))
      .sort((a, b) => {
        const numA = parseInt(a) || 999;
        const numB = parseInt(b) || 999;
        return numA - numB;
      });
    
    for (const file of files) {
      const stats = countFile(path.join(dir, file));
      if (!stats.error) {
        stats.dir = path.basename(dir);
        result.draft.push(stats);
        result.total += stats.total;
        result.chinese += stats.chinese;
        result.punctuation += stats.punctuation;
        result.digits += stats.digits;
        result.englishWords += stats.englishWords;
      }
    }
  }
  
  return result;
}

/**
 * 输出统计报告
 */
function printReport(result, verbose = false) {
  if (result.error) {
    console.log(`❌ ${result.error}`);
    return;
  }
  
  if (result.draft && result.draft.length > 0) {
    console.log('\n📊 章节字数统计\n');
    console.log('章节                字数      中文    标点    数字   英文词');
    console.log('─'.repeat(60));
    
    for (const ch of result.draft) {
      const name = (ch.dir ? `[${ch.dir}] ` : '') + ch.file;
      const displayName = name.slice(0, 18).padEnd(18);
      console.log(
        `${displayName}  ${formatNumber(ch.total).padStart(7)}  ${formatNumber(ch.chinese).padStart(6)}  ${formatNumber(ch.punctuation).padStart(6)}  ${formatNumber(ch.digits).padStart(5)}  ${formatNumber(ch.englishWords).padStart(6)}`
      );
    }
    
    console.log('─'.repeat(60));
    console.log(
      `总计                 ${formatNumber(result.total).padStart(7)}  ${formatNumber(result.chinese).padStart(6)}  ${formatNumber(result.punctuation).padStart(6)}  ${formatNumber(result.digits).padStart(5)}  ${formatNumber(result.englishWords).padStart(6)}`
    );
    console.log(`\n📖 共 ${result.draft.length} 章，约 ${formatNumber(result.total)} 字`);
  } else if (result.file) {
    // 单文件统计
    console.log(`\n📄 ${result.file}`);
    console.log('─'.repeat(35));
    console.log(`总字数: ${formatNumber(result.total)}`);
    if (verbose) {
      console.log(`  中文:   ${formatNumber(result.chinese)}`);
      console.log(`  标点:   ${formatNumber(result.punctuation)}`);
      console.log(`  数字:   ${formatNumber(result.digits)}`);
      console.log(`  英文词: ${formatNumber(result.englishWords)}`);
      console.log(`  空白:   ${formatNumber(result.whitespace)} (不计入)`);
      console.log(`原始字符: ${formatNumber(result.rawChars)}`);
    }
  }
}

/**
 * 显示项目统计概览
 */
function showProjectStats(projectDir) {
  const draftDir = path.join(projectDir, 'draft');
  const publishedDir = path.join(projectDir, 'published');
  
  const draftCount = fs.existsSync(draftDir) 
    ? fs.readdirSync(draftDir).filter(f => f.endsWith('.md')).length 
    : 0;
  const publishedCount = fs.existsSync(publishedDir)
    ? fs.readdirSync(publishedDir).filter(f => f.endsWith('.md')).length
    : 0;
  
  console.log('\n📈 项目统计概览\n');
  console.log(`项目目录: ${projectDir}`);
  console.log(`草稿目录: ${draftCount} 章`);
  console.log(`已发布:   ${publishedCount} 章`);
  
  // 统计已发布总字数
  if (publishedCount > 0) {
    const pubResult = countProject(projectDir, { published: true });
    console.log(`已发布字数: ${formatNumber(pubResult.total)} 字`);
  }
  
  // 统计草稿总字数
  if (draftCount > 0) {
    const draftResult = countProject(projectDir, { draft: true });
    console.log(`草稿字数:   ${formatNumber(draftResult.total)} 字`);
  }
  
  console.log('');
}

// 主程序
function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    console.log(`
网文字数统计工具

统计规则:
  - 中文字符: 每字计 1 字
  - 标点符号: 每个计 1 字
  - 数字: 每数字计 1 字
  - 英文单词: 每个单词计 1 字（按空格分割）
  - 空白字符: 不计入

用法:
  node word-count.js <文件路径>              统计单个文件
  node word-count.js <文件路径> -v           详细统计
  node word-count.js <项目目录> <章节号>     统计指定章节
  node word-count.js <项目目录> --all        统计所有章节（草稿+已发布）
  node word-count.js <项目目录> --published  只统计已发布章节
  node word-count.js <项目目录> --draft   只统计草稿目录
  node word-count.js <项目目录> --stats      项目统计概览

示例:
  node word-count.js draft/1.md
  node word-count.js my-novel 1
  node word-count.js my-novel --all
  node word-count.js my-novel --stats
`);
    return;
  }
  
  const firstArg = args[0];
  const verbose = args.includes('-v') || args.includes('--verbose');
  
  // 判断是文件还是目录
  if (fs.existsSync(firstArg) && fs.statSync(firstArg).isFile()) {
    // 单文件统计
    const result = countFile(firstArg);
    printReport(result, verbose);
  } else if (fs.existsSync(firstArg) && fs.statSync(firstArg).isDirectory()) {
    // 项目目录
    const projectDir = firstArg;
    
    if (args.includes('--stats')) {
      showProjectStats(projectDir);
    } else if (args.includes('--all')) {
      const result = countProject(projectDir, { all: true });
      printReport(result);
    } else if (args.includes('--published')) {
      const result = countProject(projectDir, { published: true });
      printReport(result);
    } else if (args.includes('--draft')) {
      const result = countProject(projectDir, { draft: true });
      printReport(result);
    } else {
      // 检查是否指定了章节号
      const chapterNum = args.find(a => /^\d+$/.test(a));
      if (chapterNum) {
        const result = countProject(projectDir, { chapterNum: parseInt(chapterNum) });
        printReport(result, verbose);
      } else {
        // 默认显示统计概览
        showProjectStats(projectDir);
      }
    }
  } else {
    console.log(`❌ 路径不存在: ${firstArg}`);
  }
}

main();
