// 游戏时间数据
let gameTimeData = {
    xiaoxi: 205,  // 小溪初始时间
    boyan: 40     // 泊琰初始时间
};

// 历史记录数组
let historyRecords = [];

// 当前对话框状态
let currentDialog = {
    player: null,
    action: null,
    selectedTime: null
};

// 当前选择的角色
let currentRole = null;

// 时间选项（加时间时使用）
const timeOptions = [5, 10, 15, 20];

// 原因选项
const addReasons = ['学习奖励', '索玛立方体', '自己吃饭', '自己睡觉', '特殊奖励'];
const subtractReasons = ['使用消耗', '惩罚'];

// 与页面同源（本机打开或局域网用 http://本机IP:端口 访问均可）
const API_BASE = `${window.location.origin}/api`;

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', function() {
    loadDataFromServer();
    checkRoleSelection();
    startRealtimeSync();
});

// 从服务器加载数据
async function loadDataFromServer() {
    try {
        // 加载游戏时间
        const timeResponse = await fetch(`${API_BASE}/game-time`);
        const timeData = await timeResponse.json();
        gameTimeData = { ...gameTimeData, ...timeData };
        
        // 加载历史记录
        const historyResponse = await fetch(`${API_BASE}/history`);
        const historyData = await historyResponse.json();
        historyRecords = historyData.map(record => ({
            id: record.id,
            player: record.player,
            playerName: record.player_name,
            role: record.role,
            action: record.action,
            amount: record.amount,
            reason: record.reason,
            timestamp: new Date(record.created_at),
            oldTime: record.old_time,
            newTime: record.new_time
        }));
        
        updateTimeDisplay();
        updateHistoryDisplay();
    } catch (error) {
        console.error('加载数据失败:', error);
        showNotification('网络连接失败，使用本地数据');
    }
}

// 启动实时同步
function startRealtimeSync() {
    const eventSource = new EventSource(`${API_BASE}/sync`);
    
    eventSource.onmessage = function(event) {
        const data = JSON.parse(event.data);
        if (data.type === 'gameTime') {
            gameTimeData = { ...gameTimeData, ...data.data };
            updateTimeDisplay();
        }
    };
    
    eventSource.onerror = function(error) {
        console.error('实时同步连接失败:', error);
        // 5秒后重试
        setTimeout(() => startRealtimeSync(), 5000);
    };
}

// 检查角色选择状态
function checkRoleSelection() {
    const savedRole = localStorage.getItem('currentRole');
    if (savedRole) {
        currentRole = savedRole;
        showMainContent();
        updateRoleActivity(savedRole);
    } else {
        showRoleSelection();
    }
}

// 显示角色选择界面
function showRoleSelection() {
    document.getElementById('roleSelection').style.display = 'block';
    document.getElementById('mainContent').style.display = 'none';
}

// 选择角色
async function selectRole(role) {
    currentRole = role;
    localStorage.setItem('currentRole', role);
    showMainContent();
    await updateRoleActivity(role);
}

// 更新角色活跃时间
async function updateRoleActivity(role) {
    try {
        await fetch(`${API_BASE}/roles`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ role_name: role })
        });
    } catch (error) {
        console.error('更新角色活跃时间失败:', error);
    }
}

// 显示主要内容
function showMainContent() {
    document.getElementById('roleSelection').style.display = 'none';
    document.getElementById('mainContent').style.display = 'block';
    document.getElementById('currentRoleName').textContent = currentRole;
    updateTimeDisplay();
    updateHistoryDisplay();
}

// 更新时间显示
function updateTimeDisplay() {
    document.getElementById('xiaoxi-time').textContent = gameTimeData.xiaoxi;
    document.getElementById('boyan-time').textContent = gameTimeData.boyan;
}

// 显示时间调整对话框
function showTimeDialog(player, action) {
    if (!currentRole) {
        alert('请先选择角色！');
        return;
    }

    currentDialog.player = player;
    currentDialog.action = action;
    currentDialog.selectedTime = null;
    
    const modal = document.getElementById('timeModal');
    const modalTitle = document.getElementById('modal-title');
    const playerName = player === 'xiaoxi' ? '小溪' : '泊琰';
    const actionText = action === 'add' ? '加时间' : '扣时间';
    
    modalTitle.textContent = `${playerName} - ${actionText}`;
    
    // 生成时间选项
    generateTimeOptions(action);
    
    // 生成原因选项
    generateReasonOptions(action);
    
    modal.style.display = 'block';
}

// 生成时间选项
function generateTimeOptions(action) {
    const timeOptionsContainer = document.getElementById('timeOptions');
    
    if (action === 'add') {
        // 加时间只能选择固定选项
        timeOptionsContainer.innerHTML = timeOptions.map(time => 
            `<div class="time-option" onclick="selectTime(${time})">${time}</div>`
        ).join('');
    } else {
        // 扣时间可以输入任意数值
        timeOptionsContainer.innerHTML = `
            <input type="number" id="customTime" min="1" value="1" class="form-input" 
                   placeholder="请输入要扣减的时间（分钟）" style="width: 100%;">
        `;
    }
}

// 选择时间
function selectTime(time) {
    currentDialog.selectedTime = time;
    
    // 移除所有选中状态
    document.querySelectorAll('.time-option').forEach(option => {
        option.classList.remove('selected');
    });
    
    // 添加选中状态到当前选项
    event.target.classList.add('selected');
}

// 生成原因选项
function generateReasonOptions(action) {
    const reasonSelect = document.getElementById('timeReason');
    const reasons = action === 'add' ? addReasons : subtractReasons;
    
    reasonSelect.innerHTML = '<option value="">请选择原因</option>' + 
        reasons.map(reason => `<option value="${reason}">${reason}</option>`).join('');
    
    // 设置默认选择
    if (action === 'add') {
        reasonSelect.value = '学习奖励';
    } else {
        reasonSelect.value = '使用消耗';
    }
}

// 关闭时间调整对话框
function closeTimeDialog() {
    document.getElementById('timeModal').style.display = 'none';
    currentDialog.player = null;
    currentDialog.action = null;
    currentDialog.selectedTime = null;
}

// 确认时间调整
async function confirmTimeAdjustment() {
    const reason = document.getElementById('timeReason').value;
    const action = currentDialog.action;
    
    // 获取时间数值
    let timeAmount;
    if (action === 'add') {
        if (!currentDialog.selectedTime) {
            alert('请选择要增加的时间！');
            return;
        }
        timeAmount = currentDialog.selectedTime;
    } else {
        const customTimeInput = document.getElementById('customTime');
        timeAmount = parseInt(customTimeInput.value);
        if (!timeAmount || timeAmount <= 0) {
            alert('请输入有效的时间数值！');
            return;
        }
    }
    
    // 验证原因
    if (!reason) {
        alert('请选择调整时间的原因！');
        return;
    }
    
    // 执行时间调整
    const player = currentDialog.player;
    const oldTime = gameTimeData[player];
    
    if (action === 'add') {
        gameTimeData[player] += timeAmount;
    } else {
        // 扣时间时检查是否会导致负数
        if (gameTimeData[player] - timeAmount < 0) {
            if (!confirm('扣减后时间将为负数，是否继续？')) {
                return;
            }
        }
        gameTimeData[player] -= timeAmount;
    }
    
    try {
        // 保存到服务器
        await saveTimeToServer(player, gameTimeData[player]);
        await addHistoryRecordToServer(player, action, timeAmount, reason, oldTime, gameTimeData[player]);
        
        // 更新显示
        updateTimeDisplay();
        
        // 关闭对话框
        closeTimeDialog();
        
        // 显示成功消息
        const playerName = player === 'xiaoxi' ? '小溪' : '泊琰';
        const actionText = action === 'add' ? '增加' : '扣减';
        showNotification(`${currentRole}为${playerName}${actionText}了${timeAmount}分钟时间`);
        
    } catch (error) {
        console.error('保存数据失败:', error);
        alert('网络错误，请重试！');
        // 回滚数据
        gameTimeData[player] = oldTime;
        updateTimeDisplay();
    }
}

// 保存时间到服务器
async function saveTimeToServer(player, time) {
    const response = await fetch(`${API_BASE}/game-time`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ player, time })
    });
    
    if (!response.ok) {
        throw new Error('保存时间失败');
    }
    
    return response.json();
}

// 添加历史记录到服务器
async function addHistoryRecordToServer(player, action, amount, reason, oldTime, newTime) {
    const playerName = player === 'xiaoxi' ? '小溪' : '泊琰';
    
    const response = await fetch(`${API_BASE}/history`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            player,
            player_name: playerName,
            role: currentRole,
            action,
            amount,
            reason,
            old_time: oldTime,
            new_time: newTime
        })
    });
    
    if (!response.ok) {
        throw new Error('保存历史记录失败');
    }
    
    const result = await response.json();
    
    // 更新本地历史记录
    const record = {
        id: result.id,
        player: player,
        playerName: playerName,
        role: currentRole,
        action: action,
        amount: amount,
        reason: reason,
        timestamp: new Date(),
        oldTime: oldTime,
        newTime: newTime
    };
    
    historyRecords.unshift(record);
    
    // 限制历史记录数量（保留最近50条）
    if (historyRecords.length > 50) {
        historyRecords = historyRecords.slice(0, 50);
    }
    
    updateHistoryDisplay();
    
    return result;
}

// 更新历史记录显示
function updateHistoryDisplay() {
    const historyList = document.getElementById('history-list');
    
    if (historyRecords.length === 0) {
        historyList.innerHTML = '<div style="text-align: center; color: #95a5a6; padding: 20px;">暂无记录</div>';
        return;
    }
    
    historyList.innerHTML = historyRecords.map(record => {
        const actionText = record.action === 'add' ? '增加' : '扣减';
        const actionColor = record.action === 'add' ? '#27ae60' : '#e74c3c';
        const dateStr = formatDate(record.timestamp);
        
        return `
            <div class="history-item">
                <div class="history-main">
                    <div class="history-header">
                        <span class="history-player">${record.playerName}</span>
                        <span class="history-role">${record.role}</span>
                        <span class="history-date">${dateStr}</span>
                    </div>
                    <div class="history-details">
                        <span class="history-action" style="color: ${actionColor}; font-weight: 600;">${actionText}</span>
                        <span class="history-time">${record.amount}分钟</span>
                        <span class="history-reason">(${record.reason})</span>
                        <span class="history-change">${record.oldTime}→${record.newTime}</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// 格式化日期
function formatDate(date) {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) {
        return '刚刚';
    } else if (minutes < 60) {
        return `${minutes}分钟前`;
    } else if (hours < 24) {
        return `${hours}小时前`;
    } else if (days < 7) {
        return `${days}天前`;
    } else {
        return date.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
}

// 显示通知消息
function showNotification(message) {
    // 创建通知元素
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: linear-gradient(135deg, #4CAF50, #45a049);
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 5px 15px rgba(0, 0, 0, 0.2);
        z-index: 1001;
        font-weight: 600;
        transform: translateX(100%);
        transition: transform 0.3s ease;
        max-width: 300px;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    // 显示动画
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // 自动隐藏
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// 点击模态框外部关闭
window.addEventListener('click', function(event) {
    const modal = document.getElementById('timeModal');
    if (event.target === modal) {
        closeTimeDialog();
    }
});

// 键盘事件处理
document.addEventListener('keydown', function(event) {
    const modal = document.getElementById('timeModal');
    
    if (modal.style.display === 'block') {
        if (event.key === 'Escape') {
            closeTimeDialog();
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            confirmTimeAdjustment();
        }
    }
});

// 输入验证
document.addEventListener('input', function(event) {
    if (event.target.id === 'customTime') {
        const value = parseInt(event.target.value);
        if (value < 0) {
            event.target.value = 0;
        }
    }
});

// 防止表单提交
document.addEventListener('submit', function(event) {
    event.preventDefault();
}); 