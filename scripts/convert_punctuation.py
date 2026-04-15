#!/usr/bin/env python3
"""
英文标点符号转中文标点符号工具
用法: python3 convert_punctuation.py 文件名
"""

import sys
import os

def convert_punctuation(text):
    """将英文标点符号转换为中文标点符号"""
    # 基本标点映射
    punctuation_map = {
        ',': '，',
        '.': '。',
        '?': '？',
        '!': '！',
        ';': '；',
        ':': '：',
        '(': '（',
        ')': '）',
        '[': '【',
        ']': '】',
        '{': '｛',
        '}': '｝',
        '<': '＜',
        '>': '＞',
        '`': '`',
        '~': '～',
        '@': '＠',
        '#': '＃',
        '$': '＄',
        '%': '％',
        '^': '＾',
        '&': '＆',
        '*': '＊',
        '-': '－',
        '_': '＿',
        '+': '＋',
        '=': '＝',
        '|': '｜',
        '\\': '＼',
        '/': '／',
    }
    
    # 先转换除引号外的所有标点
    for eng, chn in punctuation_map.items():
        text = text.replace(eng, chn)
    
    # 处理双引号
    text = convert_quotes(text, '"', '“', '”')
    
    # 处理单引号
    text = convert_quotes(text, "'", '“', '”')
    
    return text

def convert_quotes(text, quote_char, left_quote, right_quote):
    """处理引号配对，区分左右引号"""
    quote_count = text.count(quote_char)
    
    # 如果引号不成对，给出警告
    if quote_count % 2 != 0:
        print(f"警告: 检测到{quote_char}不成对，可能有{quote_count}个")
        # 不成对时不进行转换
        return text
    
    # 成对处理引号
    result = []
    quote_index = 0
    i = 0
    n = len(text)
    
    while i < n:
        if text[i] == quote_char:
            # 如果是左引号（索引为偶数）
            if quote_index % 2 == 0:
                result.append(left_quote)
            else:  # 如果是右引号
                result.append(right_quote)
            quote_index += 1
            i += 1
        else:
            result.append(text[i])
            i += 1
    
    return ''.join(result)

def process_file(file_path):
    """处理单个文件"""
    try:
        # 尝试不同的编码读取文件
        encodings = ['utf-8', 'gbk', 'gb2312', 'gb18030', 'utf-16']
        
        for encoding in encodings:
            try:
                with open(file_path, 'r', encoding=encoding) as f:
                    content = f.read()
                
                # 转换标点符号
                converted = convert_punctuation(content)
                
                # 写回原文件
                with open(file_path, 'w', encoding='utf-8') as f:
                    f.write(converted)
                
                print(f"✓ 文件处理完成: {file_path}")
                
                # 统计转换结果
                quote_count = content.count('"')
                if quote_count > 0:
                    if quote_count % 2 == 0:
                        print(f"  双引号转换: 找到{quote_count}个，已成功转换为中文引号“”")
                    else:
                        print(f"  双引号转换: 找到{quote_count}个（不成对），未转换")
                
                single_quote_count = content.count("'")
                if single_quote_count > 0:
                    if single_quote_count % 2 == 0:
                        print(f"  单引号转换: 找到{single_quote_count}个，已成功转换为中文引号“”")
                    else:
                        print(f"  单引号转换: 找到{single_quote_count}个（不成对），未转换")
                
                return True
                
            except UnicodeDecodeError:
                continue
            except Exception as e:
                print(f"✗ 读取文件失败: {e}")
                return False
        
        print(f"✗ 无法解码文件，请检查文件编码: {file_path}")
        return False
        
    except Exception as e:
        print(f"✗ 处理文件时出错: {e}")
        return False

def main():
    """主函数"""
    if len(sys.argv) != 2:
        print("用法: python3 convert_punctuation.py 文件名")
        print("示例: python3 convert_punctuation.py document.txt")
        sys.exit(1)
    
    file_path = sys.argv[1]
    
    if not os.path.exists(file_path):
        print(f"✗ 文件不存在: {file_path}")
        sys.exit(1)
    
    if not os.path.isfile(file_path):
        print(f"✗ 不是有效的文件: {file_path}")
        sys.exit(1)
    
    # 处理文件
    process_file(file_path)

if __name__ == "__main__":
    main()