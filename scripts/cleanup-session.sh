#!/bin/bash
# cleanup-session.sh - 清理已完成的子任务Session
# 用法: ./cleanup-session.sh <sessionKey> [sessionKey2] ...
#
# 原理：先删除transcript文件，再调用系统cleanup工具清理缺失条目
# 这样可以正确同步内存状态，避免被系统恢复

AGENT_ID="nn-studio"
SESSIONS_DIR="/home/node/.openclaw/agents/$AGENT_ID/sessions"

cleanup_sessions() {
    local keys=("$@")
    local sids=()
    
    echo "🗑️  准备清理 ${#keys[@]} 个Session..."
    
    for key in "${keys[@]}"; do
        # 提取sessionId（支持两种格式）
        # 格式1: agent:nn-studio:subagent:xxx-xxx-xxx
        # 格式2: xxx-xxx-xxx（直接传sessionId）
        local sid=""
        if [[ "$key" == agent:* ]]; then
            sid=$(echo "$key" | sed 's/.*subagent://')
        else
            sid="$key"
        fi
        
        if [ -z "$sid" ]; then
            echo "  ⚠️  跳过无效key: $key"
            continue
        fi
        
        sids+=("$sid")
        
        # 删除transcript文件
        rm -f "$SESSIONS_DIR/${sid}.jsonl" 2>/dev/null
        rm -f "$SESSIONS_DIR/${sid}.checkpoint."*.jsonl 2>/dev/null
        echo "  📁 删除 transcript: ${sid}"
    done
    
    if [ ${#sids[@]} -eq 0 ]; then
        echo "❌ 没有有效的sessionId"
        exit 1
    fi
    
    # 直接从 sessions.json 中删除条目
    echo "🔄 更新 sessions.json..."
    
    # 构建 jq 删除参数
    local jq_del_args=""
    for sid in "${sids[@]}"; do
        jq_del_args="$jq_del_args del(.\"agent:$AGENT_ID:subagent:$sid\") |"
    done
    # 移除最后的 " |"
    jq_del_args="${jq_del_args% |}"
    
    # 应用删除
    local sessions_file="$SESSIONS_DIR/sessions.json"
    cat "$sessions_file" | jq "$jq_del_args" > "$sessions_file.tmp" && mv "$sessions_file.tmp" "$sessions_file"
    
    local remaining=$(cat "$sessions_file" | jq 'keys | length')
    echo "✅ 清理完成，剩余Session数: $remaining"
}

# 主流程
if [ $# -eq 0 ]; then
    echo "用法: $0 <sessionKey> [sessionKey2] ..."
    echo ""
    echo "示例:"
    echo "  $0 \"agent:nn-studio:subagent:xxx-xxx-xxx\""
    echo "  $0 \"xxx-xxx-xxx\"  # 直接传sessionId"
    echo "  $0 \"agent:nn-studio:subagent:aaa\" \"agent:nn-studio:subagent:bbb\"  # 批量清理"
    exit 1
fi

cleanup_sessions "$@"
