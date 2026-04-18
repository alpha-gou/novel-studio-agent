#!/usr/bin/env python3
"""
Session Queue Manager
v0.1.1

命令:
  python session-queue.py push <taskType> <sessionId> <label>    # 入队（taskType=debug时入debug队列）
  python session-queue.py pop <taskType>                         # 弹出并删除session
  python session-queue.py list                                   # 查看队列
"""

import json
import sys
from pathlib import Path
from datetime import datetime

# 配置
MAX_COMPLETED_PER_TYPE = 2
MAX_DEBUG = 5
AGENT_ID = 'nn-studio'

# 文件路径
def get_queue_file_path():
    return Path(__file__).parent.parent / 'data' / 'session-queue.json'

def get_sessions_file_path():
    return Path(__file__).parent.parent.parent / 'agents' / AGENT_ID / 'sessions' / 'sessions.json'

# 加载/保存队列
def load_queue():
    file_path = get_queue_file_path()
    if file_path.exists():
        try:
            return json.loads(file_path.read_text(encoding='utf-8'))
        except:
            pass
    return {'completed': {}, 'debug': []}

def save_queue(queue):
    file_path = get_queue_file_path()
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_text(json.dumps(queue, ensure_ascii=False, indent=2), encoding='utf-8')


def cmd_push(queue, task_type, session_id, label):
    # 确保 completed 键存在
    if 'completed' not in queue:
        queue['completed'] = {}
    task_queue = queue['completed'].setdefault(task_type, [])
    task_queue.append({
        "sessionId": session_id,
        "label": label,
        "completedAt": datetime.now().isoformat()
    })
    max_data_num = MAX_COMPLETED_PER_TYPE if task_type != "debug" else MAX_DEBUG
    if len(task_queue) > max_data_num:
        cmd_pop(queue, task_type)
    return True


# pop - 弹出并删除
def cmd_pop(queue, task_type):
    task_queue = queue['completed'].setdefault(task_type, [])
    if not task_queue:
        print(f'⚠️ 队列为空: {task_type}')
        return False
    item = task_queue.pop(0)
    session_id = item['sessionId']
    delete_session(session_id)
    return True


# 删除session
def delete_session(session_id):
    sessions_file = get_sessions_file_path()
    
    if not sessions_file.exists():
        print(f'⚠️ sessions.json不存在')
        return False
    
    try:
        sessions = json.loads(sessions_file.read_text(encoding='utf-8'))
    except:
        return False
    
    keys_to_delete = [k for k in sessions if k == session_id or k.endswith(session_id)]
    
    if not keys_to_delete:
        print(f'⚠️ 未找到: {session_id}')
        return False
    
    for key in keys_to_delete:
        del sessions[key]
        print(f'🗑️ 删除: {key}')
    
    sessions_file.write_text(json.dumps(sessions, ensure_ascii=False, indent=2), encoding='utf-8')
    print('✅ 已更新sessions.json')
    return True

# list - 查看队列
def cmd_list(queue):
    completed_queues = queue.get('completed', {})
    debug_queue = queue.get('debug', [])
    
    print('\n📊 Session队列\n')
    
    types = list(completed_queues.keys())
    if not types:
        print('✅ 完成队列: (空)')
    else:
        print('✅ 完成队列:')
        for task_type in types:
            type_queue = completed_queues[task_type]
            print(f'\n   【{task_type}】 ({len(type_queue)}):')
            for i, item in enumerate(type_queue, 1):
                print(f'   {i}. {item["sessionId"]}')
    
    print(f'\n🐛 Debug ({len(debug_queue)}/{MAX_DEBUG}):')
    if not debug_queue:
        print('   (空)')
    else:
        for i, item in enumerate(debug_queue, 1):
            print(f'   {i}. {item["sessionId"]}')

# 主入口
def main():
    args = sys.argv[1:]
    
    if not args:
        print("""
Session Queue Manager v0.1.1

命令:
  python session-queue.py push <taskType> <sessionId> <label>    # 入队（label=debug入debug队列）
  python session-queue.py pop <taskType>             # 弹出并删除
  python session-queue.py list                       # 查看队列

示例:
  python session-queue.py push "agent:nn-studio:subagent:xxx" "角色管理员-第1批"
  python session-queue.py push "agent:nn-studio:subagent:xxx" debug
  python session-queue.py pop "角色管理员"
  python session-queue.py pop debug
  python session-queue.py list
""")
        sys.exit(0)
    
    command = args[0]
    
    if command == 'push':
        if len(args) < 4:
            print('❌ 参数不足: push <taskType> <sessionId> <label>')
            sys.exit(1)
        queue = load_queue()
        cmd_push(queue, args[1], args[2], args[3])
        save_queue(queue)
    
    elif command == 'pop':
        if len(args) < 2:
            print('❌ 参数不足: pop <taskType>')
            sys.exit(1)
        queue = load_queue()
        cmd_pop(queue, args[1])
        save_queue(queue)
    
    elif command == 'list':
        cmd_list(load_queue())
    
    else:
        print(f'❌ 未知命令: {command}')
        print('可用: push, pop, list')
        sys.exit(1)

if __name__ == '__main__':
    main()
