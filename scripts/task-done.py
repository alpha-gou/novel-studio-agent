#!/usr/bin/env python3
"""
Task Done - 子任务完成处理包装脚本
v0.2.0

功能：
1. 更新项目同步进度（status-manager.js）

注：session入队已移至任务启动时（spawn成功后立即入队）

用法:
  python task-done.py --project <项目路径> --agent <管理员名> --chapter <章节>

示例:
  python task-done.py --project project/败者荣耀 --agent 角色管理员 --chapter 3
"""

import subprocess
import sys
import json
from pathlib import Path

def run_node_status_manager(project_path, agent, chapter):
    """调用 status-manager.js 更新同步进度"""
    script_dir = Path(__file__).parent
    status_manager = script_dir / 'status-manager.js'
    
    if not status_manager.exists():
        return {'success': False, 'message': f'❌ status-manager.js 不存在: {status_manager}'}
    
    try:
        result = subprocess.run(
            ['node', str(status_manager), project_path, 'sync', agent, str(chapter)],
            capture_output=True,
            text=True,
            timeout=10
        )
        if result.returncode == 0 and result.stdout.strip():
            return json.loads(result.stdout)
        else:
            return {'success': False, 'message': f'status-manager 执行失败: {result.stderr}'}
    except subprocess.TimeoutExpired:
        return {'success': False, 'message': '❌ status-manager 执行超时'}
    except json.JSONDecodeError as e:
        return {'success': False, 'message': f'❌ status-manager 输出解析失败: {e}'}
    except Exception as e:
        return {'success': False, 'message': f'❌ status-manager 调用异常: {e}'}


def run_session_queue_push(task_type, session_id, label):
    """调用 session-queue.py 入队session"""
    script_dir = Path(__file__).parent
    session_queue = script_dir / 'session-queue.py'
    
    if not session_queue.exists():
        return {'success': False, 'message': f'❌ session-queue.py 不存在: {session_queue}'}
    
    try:
        result = subprocess.run(
            ['python', str(session_queue), 'push', task_type, session_id, label],
            capture_output=True,
            text=True,
            timeout=10
        )
        # session-queue.py push 没有返回JSON，成功时无输出
        if result.returncode == 0:
            return {'success': True}
        else:
            return {'success': False, 'message': f'session-queue 执行失败: {result.stderr or result.stdout}'}
    except subprocess.TimeoutExpired:
        return {'success': False, 'message': '❌ session-queue 执行超时'}
    except Exception as e:
        return {'success': False, 'message': f'❌ session-queue 调用异常: {e}'}


def main():
    import argparse
    
    parser = argparse.ArgumentParser(description='子任务完成处理包装脚本')
    parser.add_argument('--project', '-p', required=True, help='项目路径')
    parser.add_argument('--agent', '-a', required=True, help='管理员名')
    parser.add_argument('--chapter', '-c', required=True, type=int, help='已同步章节号')
    # 保留session和label参数以兼容旧调用，但不再使用
    parser.add_argument('--session', '-s', help='(已废弃) session key')
    parser.add_argument('--label', '-l', help='(已废弃) 任务标签')
    
    args = parser.parse_args()
    
    print(f'📋 子任务完成处理: {args.agent}')
    print(f'   项目: {args.project}')
    print(f'   章节: {args.chapter}')
    print()
    
    # 更新同步进度
    print('⏳ 更新同步进度...')
    status_result = run_node_status_manager(args.project, args.agent, args.chapter)
    if status_result.get('success'):
        print(f'   ✅ {status_result.get("message", "同步进度已更新")}')
    else:
        print(f'   ❌ {status_result.get("message", "更新失败")}')
    
    print()
    
    # 汇总结果
    result = {
        'success': status_result.get('success', False),
        'statusManager': status_result
    }
    
    if result['success']:
        print('✅ 子任务完成处理成功')
    else:
        print('⚠️ 更新失败，请检查')
    
    # 输出JSON供程序调用
    print()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    
    sys.exit(0 if result['success'] else 1)


if __name__ == '__main__':
    main()
